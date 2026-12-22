import { Component, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { MaestriaApi, PesoApi, PlanosApi, SessoesApi, mensagemErro } from '../core/api/api';
import { EscolherDiaDialogo, DadosEscolherDia } from './escolher-dia-dialogo';
import { Maestria, maisEsquecido, textoCartao } from '../core/dominio/maestria';
import { MapaCorpo } from '../compartilhado/mapa-corpo';
import { Hoje, Peso, SessaoResumo } from '../core/api/modelos';
import { GamificacaoStore } from '../core/dominio/gamificacao-store';
import { PerfilStore } from '../core/dominio/perfil-store';
import { saudacao } from './saudacao';
import { atualizarContextoLembrete } from '../core/android/lembrete';
import { diasEntre, hojeIso, pesagemPendente } from '../core/dominio/peso';
import { TreinoStore } from '../core/dominio/treino-store';
import { falhaDe, Falha } from '../core/api/falha';
import { CuboGelo } from '../compartilhado/cubo-gelo';
import { EstadoErro } from '../compartilhado/estado-erro';
import { ehPesoCorporal, seriesFeitas, totalSeries } from '../core/dominio/series';
import { duracaoMinutos, faixaReps, formatarDataRelativa, formatarKg, kg } from '../core/formatos';
import { RegistrarPesoDialogo, DadosRegistrarPeso } from '../compartilhado/registrar-peso-dialogo';

/** Data (AAAA-MM-DD) em que o lembrete de pesagem foi adiado com "Agora não": conveniência deste aparelho. */
const CHAVE_PESAGEM_ADIADA = 'trainingapp.pesagem.adiadaEm';

function lerAdiamento(): string | null {
  try {
    return localStorage.getItem(CHAVE_PESAGEM_ADIADA);
  } catch {
    return null;
  }
}

interface ItemCartao {
  id: string | undefined;
  nome: string;
  series: number;
  repsMin: number;
  repsMax: number;
  carga: number | null;
  /** Etapas de drop-set além da primeira (0 = séries normais). */
  drops: number;
  descanso: number | null;
  feitas: number;
  total: number;
}

interface CartaoTreino {
  andamento: boolean;
  titulo: string;
  ordem: number;
  iniciadoEm: string | null;
  feitas: number;
  totalSeries: number;
  itens: ItemCartao[];
  /** Índice do exercício em que o treino está (primeiro com série pendente); no próximo treino, o primeiro. */
  atual: number;
}

@Component({
  selector: 'app-hoje-tela',
  imports: [RouterLink, EstadoErro, CuboGelo, MapaCorpo],
  templateUrl: './hoje-tela.html',
  styleUrl: './hoje-tela.scss',
})
export class HojeTela implements OnInit {
  private readonly api = inject(SessoesApi);
  private readonly planosApi = inject(PlanosApi);
  private readonly perfil = inject(PerfilStore);
  private readonly pesoApi = inject(PesoApi);
  private readonly maestriaApi = inject(MaestriaApi);
  private readonly dialogo = inject(MatDialog);
  private readonly store = inject(TreinoStore);
  protected readonly gamificacao = inject(GamificacaoStore);

  constructor() {
    // O lembrete de treino (só no app) usa o próximo dia da rotação no texto e não avisa se hoje já houve treino.
    effect(() => {
      const hoje = this.hoje();
      const dados = this.gamificacao.dados();
      if (hoje && dados) atualizarContextoLembrete(hoje.proximoDia?.nome ?? null, dados.treinouHoje);
    });
    // Treino feito sem rede chegou à API: a rotação andou e ele deixou de estar em andamento.
    const enviadosAoAbrir = this.store.pendenteEnviado();
    effect(() => {
      if (this.store.pendenteEnviado() !== enviadosAoAbrir) untracked(() => this.carregar());
    });
  }
  private readonly roteador = inject(Router);
  private readonly aviso = inject(MatSnackBar);

  /** O perfil chegou ou falhou: a saudação já pode aparecer (sem nome, se falhou). */
  protected readonly perfilRespondeu = signal(this.perfil.dados() !== null);
  protected readonly nome = computed(() => this.perfil.dados()?.nome.trim().split(/\s+/)[0] || null);
  protected readonly frase = computed(() => saudacao(this.perfil.dados()?.genero, this.gamificacao.dados()?.treinos));
  protected readonly hoje = signal<Hoje | null>(null);
  protected readonly ultimo = signal<SessaoResumo | null>(null);
  protected readonly formatarKg = formatarKg;
  /** O histórico já respondeu (com ou sem treino): até lá o cartão do último treino guarda o lugar. */
  protected readonly ultimoCarregado = signal(false);
  protected readonly carregando = signal(true);
  protected readonly ocupado = signal(false);
  protected readonly erro = signal<Falha | null>(null);
  /** Sem rede, mas com um treino em andamento guardado no aparelho. */
  protected readonly treinoLocal = signal(false);

  protected readonly duracaoMinutos = duracaoMinutos;
  protected readonly resumoAberto = signal(false);
  protected readonly kg = kg;

  /** O treino mostrado no cartão: o em andamento ou o próximo da rotação, no mesmo formato. */
  protected readonly cartao = computed<CartaoTreino | null>(() => {
    const h = this.hoje();
    if (!h?.planoId) return null;
    const s = h.sessaoEmAndamento;
    if (s) {
      const itens = s.exercicios.map(e => ({
        id: e.id, nome: e.nome, series: e.metaSeries, repsMin: e.metaRepsMin, repsMax: e.metaRepsMax,
        carga: ehPesoCorporal(e) ? null : e.metaCarga, drops: e.metaDrops ?? 0, descanso: e.metaDescansoSegundos,
        feitas: seriesFeitas(e), total: totalSeries(e),
      }));
      return {
        andamento: true, titulo: s.diaNome, ordem: s.diaOrdem, iniciadoEm: s.iniciadoEm, itens,
        atual: itens.findIndex(e => e.feitas < e.total),
        feitas: itens.reduce((n, e) => n + e.feitas, 0), totalSeries: itens.reduce((n, e) => n + e.total, 0),
      };
    }
    const dia = h.proximoDia;
    if (!dia) return null;
    return {
      andamento: false, titulo: dia.nome, ordem: dia.ordem, iniciadoEm: null, feitas: 0, totalSeries: 0, atual: 0,
      itens: dia.exercicios.map(e => ({
        id: e.id, nome: e.exercicioNome, series: e.series, repsMin: e.repsMin, repsMax: e.repsMax,
        carga: ehPesoCorporal(e) ? null : e.cargaAlvo, drops: e.drops ?? 0, descanso: e.descansoSegundos, feitas: 0, total: e.series,
      })),
    };
  });
  /** Card do corpo: some sem histórico ou se a busca falhar. */
  protected readonly maestria = signal<Maestria | null>(null);
  protected readonly modeloCorpo = computed(() => this.perfil.dados()?.modeloCorpo ?? 'MASCULINO');
  protected readonly esquecido = computed(() => maisEsquecido(this.maestria()?.grupos ?? []));
  protected readonly textoCartao = textoCartao;
  protected readonly formatarDataRelativa = formatarDataRelativa;
  protected readonly faixaReps = faixaReps;

  // Lembrete de pesagem: as pesagens só são buscadas com o lembrete ligado no perfil.
  private readonly pesos = signal<Peso[] | null>(null);
  private readonly lembretePesoDias = computed(() => this.perfil.dados()?.lembretePesoDias ?? null);
  private readonly pesagemAdiadaEm = signal(lerAdiamento());
  protected readonly lembrarPesagem = computed(() => {
    const pesos = this.pesos();
    return pesos !== null && pesagemPendente(pesos, this.lembretePesoDias(), hojeIso(), this.pesagemAdiadaEm());
  });
  protected readonly textoPesagem = computed(() => {
    const ultima = this.pesos()?.at(-1);
    return ultima
      ? `Sua última pesagem foi há ${diasEntre(ultima.data, hojeIso())} dias.`
      : 'Registre seu peso para acompanhar a evolução.';
  });

  ngOnInit(): void {
    // Na abertura a casca já busca; ao voltar de outra aba, busca de novo (a sequência pode ter mudado).
    if (this.gamificacao.dados()) this.gamificacao.atualizar();
    this.carregar();
    this.maestriaApi.obter().subscribe({ next: m => this.maestria.set(m), error: () => this.maestria.set(null) });
  }

  /** O mesmo diálogo do Perfil; registrado o peso de hoje, o lembrete some. */
  protected registrarPeso(): void {
    this.dialogo
      .open<RegistrarPesoDialogo, DadosRegistrarPeso, Peso>(RegistrarPesoDialogo, {
        panelClass: 'dialogo-folha',
        position: { bottom: '0' },
        width: '512px',
        maxWidth: '100vw',
        data: { pesos: this.pesos() ?? [] },
      })
      .afterClosed()
      .subscribe(peso => {
        if (!peso) return;
        this.pesos.update(lista => [...(lista ?? []).filter(p => p.data !== peso.data), peso].sort((a, b) => a.data.localeCompare(b.data)));
        this.aviso.open('Peso registrado.', undefined, { duration: 3000 });
      });
  }

  /** "Agora não": esconde o lembrete até amanhã, neste aparelho. */
  protected adiarPesagem(): void {
    const hoje = hojeIso();
    try {
      localStorage.setItem(CHAVE_PESAGEM_ADIADA, hoje);
    } catch {
      // sem armazenamento: o lembrete fica escondido só até recarregar
    }
    this.pesagemAdiadaEm.set(hoje);
  }

  /** Sem rede o perfil falha; ele é buscado de novo a cada carga da tela até chegar (a saudação fica sem nome até lá). */
  private perfilCarregado = false;

  private carregarPerfil(): void {
    this.perfil.carregar().subscribe({
      next: perfil => {
        this.perfilCarregado = true;
        this.perfilRespondeu.set(true);
        if (perfil.lembretePesoDias) this.pesoApi.listar().subscribe({ next: pesos => this.pesos.set(pesos), error: () => {} });
      },
      error: () => this.perfilRespondeu.set(true),
    });
  }

  protected carregar(): void {
    if (!this.perfilCarregado) this.carregarPerfil();
    this.carregando.set(true);
    this.erro.set(null);
    this.api.hoje().subscribe({
      next: hoje => {
        this.hoje.set(hoje);
        // O app reaberto não tem a sessão no store: retomá-la já aqui faz a notificação fixa do treino voltar.
        const sessao = hoje.sessaoEmAndamento;
        if (sessao && this.store.sessao()?.id !== sessao.id) this.store.retomar(sessao);
        this.carregando.set(false);
      },
      error: e => {
        this.erro.set(falhaDe(e));
        // Sem rede: o treino em andamento guardado no aparelho ainda pode continuar.
        this.treinoLocal.set(this.store.abrirLocal());
        this.carregando.set(false);
      },
    });
    // Prefere o último concluído: um abandonado logo depois de um treino bom não deve tomar o destaque.
    // Sem concluído entre os recentes, mostra o abandonado mesmo; o cartão indica qual dos dois.
    this.ultimoCarregado.set(false);
    this.api.historico(0, 10).subscribe({
      next: lista => {
        this.ultimo.set(lista.find(s => s.estado === 'CONCLUIDA') ?? lista[0] ?? null);
        this.ultimoCarregado.set(true);
      },
      error: () => {
        this.ultimo.set(null);
        this.ultimoCarregado.set(true);
      },
    });
  }

  protected async iniciar(): Promise<void> {
    const hoje = this.hoje();
    if (!hoje?.planoId || !hoje.planoNome || !hoje.proximoDia || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await this.store.iniciar(hoje.planoId, hoje.planoNome, hoje.proximoDia);
      await this.roteador.navigate(['/treino']);
    } catch (e) {
      this.aviso.open(mensagemErro(e), 'OK', { duration: 5000 });
    } finally {
      this.ocupado.set(false);
    }
  }

  protected continuar(): void {
    const sessao = this.hoje()?.sessaoEmAndamento;
    if (!sessao) return;
    if (this.store.sessao()?.id !== sessao.id) this.store.retomar(sessao); // já retomada ao carregar; aqui por garantia
    this.roteador.navigate(['/treino']);
  }

  /** Folha "Qual treino fazer?": busca os dias do plano, e o dia tocado vira o próximo da rotação. */
  protected escolherDia(): void {
    const h = this.hoje();
    if (!h?.planoId || !h.proximoDia || this.ocupado()) return;
    const atual = h.proximoDia.ordem;
    const falhou = (e: unknown) => {
      this.ocupado.set(false);
      this.aviso.open(mensagemErro(e), 'OK', { duration: 5000 });
    };
    this.ocupado.set(true);
    this.planosApi.obter(h.planoId).subscribe({
      next: plano => {
        this.ocupado.set(false);
        this.dialogo
          .open<EscolherDiaDialogo, DadosEscolherDia, number>(EscolherDiaDialogo, {
            panelClass: 'dialogo-folha',
            position: { bottom: '0' },
            width: '512px',
            maxWidth: '100vw',
            data: { atual, dias: plano.dias.map((d, ordem) => ({ nome: d.nome, ordem, exercicios: d.exercicios.length })) },
          })
          .afterClosed()
          .subscribe(ordem => {
            if (ordem === undefined) return;
            this.ocupado.set(true);
            this.api.escolherProximoDia(ordem).subscribe({
              next: hoje => {
                this.hoje.set(hoje);
                this.ocupado.set(false);
              },
              error: falhou,
            });
          });
      },
      error: falhou,
    });
  }
}
