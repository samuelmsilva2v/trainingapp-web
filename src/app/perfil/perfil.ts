import { NgTemplateOutlet } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, linkedSignal, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltip } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { AuthApi, PerfilApi, ProvaDeIdentidade, mensagemDeErro } from '../core/api';
import { Falha, falhaDe } from '../core/falha';
import { TelaErro } from '../compartilhado/tela-erro';
import { CuboGelo } from '../compartilhado/cubo-gelo';
import { Estrelas } from '../compartilhado/estrelas';
import { ForcaSenha } from '../compartilhado/forca-senha';
import { AuthStore } from '../core/auth';
import { formatarKg } from '../core/formatos';
import { familias, metaComUnidade, visiveis } from '../core/conquistas';
import { diasEntre, hojeIso } from '../core/peso';
import { NO_APP } from '../core/cofre';
import { IntegracaoAndroid } from '../core/android';
import { App } from '@capacitor/app';
import { ORDEM_DOS_TEMAS, TEMAS_DESBLOQUEAVEIS, Tema, aplicarTemaDaConta, gravandoTema, lerTema, nomeDoTema, proximoTema, salvarTema, temasLiberados } from '../core/tema';
import { AmostraTema } from '../compartilhado/amostra-tema';
import { GoogleCodigo, criarClienteGoogle, idTokenDoGoogle } from '../core/google';
import { GamificacaoStore } from '../core/gamificacao-store';
import { ModeloCorpo, Perfil } from '../core/modelos';
import { senhaForte } from '../core/senha';
import { PesoSecao } from './peso/peso-secao';
import { ConfirmarDialogo } from '../compartilhado/confirmar-dialogo';
import { iniciais } from '../core/iniciais';
import { REDUZIR_FOTO } from '../core/foto';
import { reverTutoriais } from '../core/tutorial';
import { EscolhaFoto, FotoPerfil, FotoPerfilDados } from './foto-perfil';

/** Título padrão do card do usuário; vai virar um sistema de títulos por nível. */
const TITULO_PADRAO = 'Praticante de musculação';

@Component({
  selector: 'app-perfil',
  imports: [ForcaSenha, PesoSecao, TelaErro, NgTemplateOutlet, MatTooltip, CuboGelo, AmostraTema, Estrelas],
  templateUrl: './perfil.html',
  styleUrl: './perfil.scss',
})
export class PerfilTela implements OnInit, OnDestroy {
  private readonly api = inject(PerfilApi);
  private readonly dialogo = inject(MatDialog);
  private readonly reduzirFoto = inject(REDUZIR_FOTO);
  private readonly aviso = inject(MatSnackBar);
  private readonly auth = inject(AuthStore);
  private readonly authApi = inject(AuthApi);
  private readonly roteador = inject(Router);
  private readonly android = inject(IntegracaoAndroid);
  protected readonly gamificacao = inject(GamificacaoStore);
  protected readonly formatar = formatarKg;
  protected readonly titulo = TITULO_PADRAO;
  protected readonly regraCongelamento =
    'Congelamentos mantêm sua sequência por 2 dias quando ela ia quebrar. São usados automaticamente. Você ganha um com 7 dias de sequência, e o segundo com mais 14. Máximo de 2.';

  protected readonly carregando = signal(true);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<Falha | null>(null);

  protected readonly nome = signal('');
  private readonly salvo = signal<Perfil | null>(null);
  protected readonly nomeSalvo = computed(() => this.salvo()?.nome ?? '');
  protected readonly email = computed(() => this.salvo()?.email ?? '');
  protected readonly temSenha = computed(() => this.salvo()?.temSenha ?? false);
  protected readonly feedbackAtivo = computed(() => this.salvo()?.feedbackAtivo ?? false);
  /** Só no app: o APK atualiza pelo GitHub Release; a web já é sempre a última. */
  protected readonly versaoApp = signal<string | null>(null);

  // Foto do perfil (web#60): só aparece neste card.
  protected readonly fotoTipo = computed(() => this.salvo()?.fotoTipo ?? 'PADRAO');
  /** URL local (blob) da foto própria, buscada com o token. */
  private readonly fotoPropria = signal<string | null>(null);
  protected readonly fotoUrl = computed(() => {
    const tipo = this.fotoTipo();
    return tipo === 'PROPRIA' ? this.fotoPropria() : tipo === 'GOOGLE' ? this.salvo()?.fotoGoogleUrl || null : null;
  });
  /** A URL não carregou (Google fora do ar, link vencido): ficam as iniciais. */
  protected readonly fotoQuebrada = signal(false);
  protected readonly iniciais = computed(() => iniciais(this.nomeSalvo(), this.email()));
  protected readonly enviandoFoto = signal(false);
  protected readonly trocandoSenha = signal(false);
  protected readonly senhaAtual = signal('');
  protected readonly novaSenha = signal('');
  protected readonly confirmacaoSenha = signal('');
  protected readonly mostrarSenhas = signal(false);
  protected readonly senhaValida = computed(
    () => this.senhaAtual().length > 0 && senhaForte(this.novaSenha()) && this.confirmacaoSenha() === this.novaSenha(),
  );
  protected readonly excluindo = signal(false);
  protected readonly senhaDaExclusao = signal('');
  /** Conta só do Google: o botão de confirmar só habilita quando o popup do Google está pronto para abrir. */
  protected readonly googlePronto = signal(false);
  private clienteGoogle: GoogleCodigo | null = null;
  /** Só no app: o client id web que o Credential Manager usa. */
  private webClientId: string | null = null;
  protected readonly conquistasAbertas = signal(false);
  /** Conquistas por família (a próxima faixa em destaque) e a família com as faixas abertas. */
  /** As ocultas não feitas nem aparecem nem entram na contagem. */
  protected readonly conquistasVisiveis = computed(() => visiveis(this.gamificacao.dados()?.conquistas ?? []));
  protected readonly familias = computed(() => familias(this.conquistasVisiveis()));
  protected readonly familiaAberta = signal<string | null>(null);
  protected readonly metaComUnidade = metaComUnidade;
  /** "Faltam N dias" até a semana dos desafios virar (domingo é o último dia). */
  protected readonly textoFimDaSemana = computed(() => {
    const fim = this.gamificacao.dados()?.semanaTerminaEm;
    if (!fim) return '';
    const dias = diasEntre(hojeIso(), fim);
    return dias <= 0 ? 'Termina hoje' : dias === 1 ? 'Falta 1 dia' : `Faltam ${dias} dias`;
  });

  // A meta não muda quando uma secreta sai: "8/45 · 1 secreta" em vez de o total pular de 45 para 46.
  protected readonly conquistadas = computed(() => this.conquistasVisiveis().filter(c => c.conquistada && !c.oculta).length);
  protected readonly totalConquistas = computed(() => this.conquistasVisiveis().filter(c => !c.oculta).length);
  /** Secretas visíveis são só as já feitas. */
  protected readonly secretas = computed(() => this.conquistasVisiveis().filter(c => c.oculta).length);

  protected readonly lembretePeso = computed(() => this.salvo()?.lembretePesoDias ?? null);
  protected readonly modeloCorpo = computed<ModeloCorpo>(() => this.salvo()?.modeloCorpo ?? 'MASCULINO');
  protected readonly modelosCorpo: readonly { valor: ModeloCorpo; rotulo: string }[] = [
    { valor: 'MASCULINO', rotulo: 'Masculino' },
    { valor: 'FEMININO', rotulo: 'Feminino' },
  ];
  protected readonly frequenciasPeso = [7, 15, 30];
  // Relê quando o nível chega: a GamificacaoStore pode ter voltado um tema travado ao padrão (conferirTema).
  protected readonly tema = linkedSignal<Tema>(() => (this.gamificacao.dados(), lerTema()));
  protected readonly nomeDoTema = nomeDoTema;
  protected readonly temasDesbloqueaveis = TEMAS_DESBLOQUEAVEIS;
  protected readonly temasBasicos: readonly { valor: Tema; rotulo: string; icone: string }[] = [
    { valor: 'escuro', rotulo: 'Escuro', icone: 'dark_mode' },
    { valor: 'claro', rotulo: 'Claro', icone: 'light_mode' },
  ];
  protected readonly totalTemas = ORDEM_DOS_TEMAS.length;
  protected readonly temasLiberados = computed(() => temasLiberados(this.gamificacao.dados()?.nivel ?? 0));
  /** Próximo tema a liberar, com a barra do XP desde o último liberado (some quando todos estão livres). */
  protected readonly proximoTema = computed(() => {
    const g = this.gamificacao.dados();
    const p = g ? proximoTema(g.nivel, g.xpTotal) : null;
    return p ? { ...p, pct: Math.round(p.fracao * 100) } : null;
  });

  protected readonly alterado = computed(() => this.salvo()?.nome !== this.nome().trim());
  protected readonly valido = computed(() => this.nome().trim().length > 0);

  ngOnInit(): void {
    this.gamificacao.atualizar();
    this.carregar();
    if (NO_APP) void App.getInfo().then(info => this.versaoApp.set(info.version));
  }

  protected carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);
    this.api.obter().subscribe({
      next: perfil => {
        this.aplicar(perfil);
        this.carregando.set(false);
      },
      error: e => {
        this.erro.set(falhaDe(e));
        this.carregando.set(false);
      },
    });
  }

  private aplicar(perfil: Perfil): void {
    this.salvo.set(perfil);
    this.nome.set(perfil.nome);
    this.tema.set(aplicarTemaDaConta(perfil.tema));
    if (perfil.fotoTipo === 'PROPRIA' && !this.fotoPropria()) this.carregarFotoPropria();
    if (perfil.fotoTipo !== 'PROPRIA') this.trocarFotoPropria(null);
  }

  ngOnDestroy(): void {
    this.trocarFotoPropria(null);
  }

  private carregarFotoPropria(): void {
    this.api.foto().subscribe({
      next: blob => this.trocarFotoPropria(blob),
      // Sem a foto (apagada em outro aparelho, rede): ficam as iniciais.
      error: () => this.trocarFotoPropria(null),
    });
  }

  private trocarFotoPropria(blob: Blob | null): void {
    const antiga = this.fotoPropria();
    if (antiga) URL.revokeObjectURL(antiga);
    this.fotoPropria.set(blob ? URL.createObjectURL(blob) : null);
    this.fotoQuebrada.set(false);
  }

  /** Folha "Foto do perfil": a escolha volta para cá, que reduz e envia ou confirma a remoção. */
  protected abrirFoto(): void {
    if (this.enviandoFoto()) return;
    this.dialogo
      .open<FotoPerfil, FotoPerfilDados, EscolhaFoto>(FotoPerfil, {
        panelClass: 'dialogo-folha',
        position: { bottom: '0' },
        width: '512px',
        maxWidth: '100vw',
        data: { url: this.fotoQuebrada() ? null : this.fotoUrl(), iniciais: this.iniciais(), tipo: this.fotoTipo() },
      })
      .afterClosed()
      .subscribe(escolha => {
        if (escolha === 'remover') this.confirmarRemocaoDaFoto();
        else if (escolha) void this.enviarFoto(escolha);
      });
  }

  private async enviarFoto(arquivo: File): Promise<void> {
    this.enviandoFoto.set(true);
    let foto: Blob;
    try {
      foto = await this.reduzirFoto(arquivo);
    } catch (e) {
      console.warn('Foto do perfil: falha ao ler a imagem', e);
      this.enviandoFoto.set(false);
      this.aviso.open('Não foi possível ler essa imagem. Tente outra.', 'OK', { duration: 5000 });
      return;
    }
    this.api.enviarFoto(foto).subscribe({
      next: perfil => {
        // A foto enviada já está aqui: mostra sem buscar de novo.
        this.trocarFotoPropria(foto);
        this.aplicar(perfil);
        this.enviandoFoto.set(false);
        this.aviso.open('Foto atualizada.', undefined, { duration: 3000 });
      },
      error: e => {
        this.enviandoFoto.set(false);
        this.aviso.open(mensagemDeErro(e), 'OK', { duration: 6000 });
      },
    });
  }

  private confirmarRemocaoDaFoto(): void {
    const doGoogle = this.fotoTipo() === 'GOOGLE';
    this.dialogo
      .open(ConfirmarDialogo, {
        panelClass: 'dialogo-confirmar',
        data: {
          titulo: 'Remover a foto do perfil?',
          mensagem: doGoogle ? 'A foto da sua conta Google não volta depois.' : 'O perfil volta a mostrar suas iniciais.',
          confirmar: 'Remover',
        },
      })
      .afterClosed()
      .subscribe(ok => {
        if (!ok) return;
        this.enviandoFoto.set(true);
        this.api.removerFoto().subscribe({
          next: perfil => {
            this.aplicar(perfil);
            this.enviandoFoto.set(false);
            this.aviso.open('Foto removida.', undefined, { duration: 3000 });
          },
          error: e => {
            this.enviandoFoto.set(false);
            this.aviso.open(mensagemDeErro(e), 'OK', { duration: 6000 });
          },
        });
      });
  }

  protected salvar(): void {
    if (!this.valido() || this.salvando()) return;
    this.salvando.set(true);
    this.api.atualizar({ nome: this.nome().trim(), lembretePesoDias: this.lembretePeso() }).subscribe({
      next: perfil => {
        this.aplicar(perfil);
        this.salvando.set(false);
        this.aviso.open('Perfil salvo.', undefined, { duration: 3000 });
      },
      error: e => {
        this.salvando.set(false);
        this.aviso.open(mensagemDeErro(e), 'OK', { duration: 6000 });
      },
    });
  }

  protected mudarLembretePeso(dias: number | null): void {
    const salvo = this.salvo();
    if (!salvo || salvo.lembretePesoDias === dias) return;
    this.salvo.set({ ...salvo, lembretePesoDias: dias });
    this.api.atualizar({ nome: salvo.nome, lembretePesoDias: dias }).subscribe({
      next: perfil => this.salvo.set(perfil),
      error: e => {
        this.salvo.set(salvo);
        this.aviso.open(mensagemDeErro(e), 'OK', { duration: 6000 });
      },
    });
  }

  protected trocarSenha(): void {
    if (!this.senhaValida() || this.salvando()) return;
    this.salvando.set(true);
    this.authApi.trocarSenha(this.senhaAtual(), this.novaSenha()).subscribe({
      next: () => {
        this.salvando.set(false);
        this.trocandoSenha.set(false);
        this.senhaAtual.set('');
        this.novaSenha.set('');
        this.confirmacaoSenha.set('');
        this.aviso.open('Senha alterada. Os outros aparelhos foram desconectados.', undefined, { duration: 4000 });
      },
      error: e => {
        this.salvando.set(false);
        this.aviso.open(mensagemDeErro(e), 'OK', { duration: 6000 });
      },
    });
  }

  /** Abre a confirmação. Na conta só do Google já prepara o popup, que o navegador só deixa abrir direto de um clique. */
  protected abrirExclusao(): void {
    this.excluindo.set(true);
    if (this.temSenha() || this.clienteGoogle || this.webClientId) return;
    this.authApi.config().subscribe({
      next: ({ googleClientId }) => {
        if (!googleClientId) return;
        if (NO_APP) {
          // No app o popup do Google não abre: a prova é o ID token do Credential Manager.
          this.webClientId = googleClientId;
          this.googlePronto.set(true);
          return;
        }
        criarClienteGoogle(googleClientId, codigo => this.excluirComCodigo(codigo), tipo => {
          if (tipo === 'popup_failed_to_open') {
            this.aviso.open('Não foi possível abrir a janela do Google. Libere os pop-ups e tente de novo.', 'OK', { duration: 6000 });
          }
        })
          .then(cliente => {
            this.clienteGoogle = cliente;
            this.googlePronto.set(true);
          })
          .catch(() => undefined);
      },
      error: () => undefined,
    });
  }

  protected cancelarExclusao(): void {
    this.excluindo.set(false);
    this.senhaDaExclusao.set('');
  }

  protected excluirComSenha(): void {
    if (!this.senhaDaExclusao() || this.salvando()) return;
    this.excluir({ senha: this.senhaDaExclusao() });
  }

  protected confirmarComGoogle(): void {
    if (this.webClientId) {
      void this.confirmarComGoogleNoApp(this.webClientId);
      return;
    }
    this.clienteGoogle?.requestCode();
  }

  private async confirmarComGoogleNoApp(webClientId: string): Promise<void> {
    const idToken = await idTokenDoGoogle(webClientId).catch(() => null);
    if (!idToken) {
      this.aviso.open('O Google não autorizou a confirmação. Tente de novo.', 'OK', { duration: 6000 });
      return;
    }
    this.excluir({ idToken });
  }

  private excluirComCodigo(codigo?: string): void {
    if (!codigo) {
      this.aviso.open('O Google não autorizou a confirmação. Tente de novo.', 'OK', { duration: 6000 });
      return;
    }
    this.excluir({ codigo });
  }

  private excluir(prova: ProvaDeIdentidade): void {
    this.salvando.set(true);
    // Deu certo: o app recarrega na tela de login e nada da conta fica na memória.
    this.auth.excluirConta(prova).subscribe({
      error: e => {
        this.salvando.set(false);
        this.aviso.open(mensagemDeErro(e), 'OK', { duration: 6000 });
      },
    });
  }

  protected abrirConfiguracoes(): void {
    void this.roteador.navigate(['/configuracoes']);
  }

  protected reverTutorial(): void {
    reverTutoriais();
    void this.roteador.navigate(['/hoje']);
  }

  protected abrirTemas(): void {
    void this.roteador.navigate(['/temas']);
  }

  /** Troca na hora; se a API recusar, volta ao anterior e avisa. */
  protected escolherModeloCorpo(modelo: ModeloCorpo): void {
    const antes = this.salvo();
    if (!antes || antes.modeloCorpo === modelo) return;
    this.salvo.set({ ...antes, modeloCorpo: modelo });
    this.api.escolherModeloCorpo(modelo).subscribe({
      next: perfil => this.salvo.set(perfil),
      error: () => {
        this.salvo.set(antes);
        this.aviso.open('Não deu para salvar o modelo do corpo. Tente de novo.', 'OK', { duration: 5000 });
      },
    });
  }

  /** Escolha nos dois botões (temas desbloqueáveis desligados); grava no aparelho e na conta, como a tela de temas. */
  protected escolherTema(tema: Tema): void {
    if (tema === this.tema()) return;
    salvarTema(tema);
    this.tema.set(tema);
    gravandoTema(true);
    this.api.escolherTema(tema).subscribe({
      next: () => gravandoTema(false),
      error: () => {
        gravandoTema(false);
        this.aviso.open('Não deu para salvar o tema na conta: ele ficou só neste aparelho.', 'OK', { duration: 5000 });
      },
    });
  }

  /** Leva junto a tela de onde a pessoa veio para o Perfil, que vai no contexto do relato. */
  protected abrirFeedback(): void {
    const tela = this.roteador.lastSuccessfulNavigation()?.previousNavigation?.finalUrl?.toString() ?? null;
    void this.roteador.navigate(['/feedback'], { state: { tela } });
  }

  protected buscarAtualizacao(): void {
    void this.android.avisarAtualizacao(true);
  }

  protected sair(): void {
    this.auth.sair().subscribe();
  }
}
