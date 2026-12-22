import { NgTemplateOutlet } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltip } from '@angular/material/tooltip';
import { PerfilApi, mensagemErro } from '../core/api/api';
import { Falha, falhaDe } from '../core/api/falha';
import { EstadoErro } from '../compartilhado/estado-erro';
import { CuboGelo } from '../compartilhado/cubo-gelo';
import { Estrelas } from '../compartilhado/estrelas';
import { formatarKg } from '../core/formatos';
import { familias, metaComUnidade, visiveis } from './conquistas';
import { diasEntre, hojeIso } from '../core/dominio/peso';
import { GamificacaoStore } from '../core/dominio/gamificacao-store';
import { PerfilStore } from '../core/dominio/perfil-store';
import { Genero } from '../core/api/modelos';
import { GENEROS } from '../core/rotulos';
import { PesoSecao } from './peso/peso-secao';
import { ConfirmarDialogo } from '../compartilhado/confirmar-dialogo';
import { REDUZIR_FOTO } from './foto';
import { EscolhaFoto, FotoPerfilDialogo, DadosFotoPerfil } from './foto-perfil-dialogo';

/** Título padrão do card do usuário. */
const TITULO_PADRAO = 'Praticante de musculação';

@Component({
  selector: 'app-perfil-tela',
  imports: [PesoSecao, EstadoErro, NgTemplateOutlet, MatTooltip, CuboGelo, Estrelas],
  templateUrl: './perfil-tela.html',
  styleUrls: ['../compartilhado/cartoes.scss', './perfil-tela.scss'],
})
export class PerfilTela implements OnInit {
  private readonly api = inject(PerfilApi);
  protected readonly perfil = inject(PerfilStore);
  private readonly dialogo = inject(MatDialog);
  private readonly reduzirFoto = inject(REDUZIR_FOTO);
  private readonly aviso = inject(MatSnackBar);
  protected readonly gamificacao = inject(GamificacaoStore);
  protected readonly formatar = formatarKg;
  protected readonly titulo = TITULO_PADRAO;
  protected readonly regraCongelamento =
    'Congelamentos mantêm sua sequência por 2 dias quando ela ia quebrar. São usados automaticamente. Você ganha um com 7 dias de sequência, e o segundo com mais 14. Máximo de 2.';

  protected readonly carregando = signal(true);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<Falha | null>(null);

  protected readonly nome = signal('');
  protected readonly nomeSalvo = computed(() => this.perfil.dados()?.nome ?? '');
  private readonly tipoFoto = computed(() => this.perfil.dados()?.tipoFoto ?? 'PADRAO');
  protected readonly enviandoFoto = signal(false);
  protected readonly conquistasAbertas = signal(false);
  /** Conquistas por família (a próxima faixa em destaque) e a família com as faixas abertas. */
  /** As ocultas não feitas nem aparecem nem entram na contagem. */
  protected readonly conquistasVisiveis = computed(() => visiveis(this.gamificacao.dados()?.conquistas ?? []));
  protected readonly familias = computed(() => familias(this.conquistasVisiveis()));
  protected readonly familiaAberta = signal<string | null>(null);
  protected readonly metaComUnidade = metaComUnidade;
  /** "Faltam N dias" até a semana dos desafios virar (domingo é o último dia). */
  protected readonly textoUltimoDiaSemana = computed(() => {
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

  protected readonly generos = GENEROS;
  protected readonly genero = computed(() => this.perfil.dados()?.genero ?? null);

  protected readonly alterado = computed(() => this.perfil.dados()?.nome !== this.nome().trim());
  protected readonly valido = computed(() => this.nome().trim().length > 0);

  ngOnInit(): void {
    this.gamificacao.atualizar();
    this.carregar();
  }

  protected carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);
    this.perfil.carregar().subscribe({
      next: perfil => {
        this.nome.set(perfil.nome);
        this.carregando.set(false);
      },
      error: e => {
        this.erro.set(falhaDe(e));
        this.carregando.set(false);
      },
    });
  }

  /** Folha "Foto do perfil": a escolha volta para cá, que reduz e envia ou confirma a remoção. */
  protected abrirFoto(): void {
    if (this.enviandoFoto()) return;
    this.dialogo
      .open<FotoPerfilDialogo, DadosFotoPerfil, EscolhaFoto>(FotoPerfilDialogo, {
        panelClass: 'dialogo-folha',
        position: { bottom: '0' },
        width: '512px',
        maxWidth: '100vw',
        data: { url: this.perfil.fotoUrl(), iniciais: this.perfil.iniciais(), tipo: this.tipoFoto() },
      })
      .afterClosed()
      .subscribe(escolha => {
        if (escolha === 'remover') this.confirmarRemocaoFoto();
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
        this.perfil.trocarFoto(foto);
        this.perfil.aplicar(perfil);
        this.enviandoFoto.set(false);
        this.aviso.open('Foto atualizada.', undefined, { duration: 3000 });
      },
      error: e => {
        this.enviandoFoto.set(false);
        this.aviso.open(mensagemErro(e), 'OK', { duration: 6000 });
      },
    });
  }

  private confirmarRemocaoFoto(): void {
    const doGoogle = this.tipoFoto() === 'GOOGLE';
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
            this.perfil.aplicar(perfil);
            this.enviandoFoto.set(false);
            this.aviso.open('Foto removida.', undefined, { duration: 3000 });
          },
          error: e => {
            this.enviandoFoto.set(false);
            this.aviso.open(mensagemErro(e), 'OK', { duration: 6000 });
          },
        });
      });
  }

  protected salvar(): void {
    if (!this.valido() || this.salvando()) return;
    this.salvando.set(true);
    this.api.atualizar({ nome: this.nome().trim(), lembretePesoDias: this.perfil.dados()?.lembretePesoDias ?? null }).subscribe({
      next: perfil => {
        this.perfil.aplicar(perfil);
        this.nome.set(perfil.nome);
        this.salvando.set(false);
        this.aviso.open('Perfil salvo.', undefined, { duration: 3000 });
      },
      error: e => {
        this.salvando.set(false);
        this.aviso.open(mensagemErro(e), 'OK', { duration: 6000 });
      },
    });
  }

  /** Troca na hora; se a API recusar, volta ao anterior e avisa. */
  protected escolherGenero(genero: Genero): void {
    const antes = this.perfil.dados();
    if (!antes || antes.genero === genero) return;
    this.perfil.dados.set({ ...antes, genero });
    this.perfil.informarGenero(genero).subscribe({
      error: e => {
        this.perfil.dados.set(antes);
        this.aviso.open(mensagemErro(e), 'OK', { duration: 6000 });
      },
    });
  }
}
