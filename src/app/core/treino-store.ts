import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Network } from '@capacitor/network';
import { firstValueFrom } from 'rxjs';
import { SessoesApi, mensagemDeErro } from './api';
import { guardar, lerJson } from './armazenamento';
import { Anterior, DiaHoje, EstadoSessao, ExercicioLocal, ItemPlano, SerieLocal, SessaoLocal, TipoSerie } from './modelos';
import { blocos, cargaDoDrop, ehPesoCorporal, espelharDrops, proximoAlvo, repsDoDrop, seriesFeitas, totalSeries } from './series';

export type StatusSincronia = 'salvo' | 'salvando' | 'offline' | 'erro';

const ATRASO_SALVAR_MS = 400;
const ATRASO_REENVIO_MS = 5000;
// v2: o reset de 2027 mudou os nomes dos campos; um treino guardado pela versão antiga é ignorado.
const CHAVE_LOCAL = 'trainingapp.treino.v2';

export function novoId(): string {
  return crypto.randomUUID();
}

/** Cópia do treino no aparelho: o em andamento, ou um encerrado sem rede que ainda não chegou à API. */
interface TreinoLocal {
  sessao: SessaoLocal;
  enviado: boolean;
  /** Só do aparelho, nunca vai à API: onde a tela do treino estava, para voltar a ela se o app for fechado (web#62). */
  tela?: TelaTreino;
  /** Só do aparelho: quantos itens o dia do plano tinha ao começar, para "Mudanças no plano" não apagar os postos depois. */
  itensNoPlano?: number;
}

export interface TelaTreino {
  indice: number;
  /** Descanso em curso: fim (epoch ms), duração total em segundos e o texto da notificação. */
  descanso: { fim: number; total: number; texto: string } | null;
}

const lerLocal = () => lerJson<TreinoLocal>(CHAVE_LOCAL);

/** Grava o treino; o que só o aparelho sabe (tela, itens do plano) continua, se for da mesma sessão. Sem armazenamento, segue só na memória. */
function gravarLocal(local: TreinoLocal): void {
  const antes = lerLocal();
  const mesma = antes?.sessao.id === local.sessao.id;
  const tela = local.tela ?? (mesma ? antes.tela : undefined);
  const itensNoPlano = local.itensNoPlano ?? (mesma ? antes.itensNoPlano : undefined);
  guardar(CHAVE_LOCAL, JSON.stringify({ ...local, tela, itensNoPlano }));
}

/** Ao sair da conta: o treino guardado no aparelho é de quem saiu. */
export function apagarTreinoLocal(): void {
  guardar(CHAVE_LOCAL, null);
}

const semRede = (erro: unknown) => erro instanceof HttpErrorResponse && erro.status === 0;
const conflito = (erro: unknown): erro is HttpErrorResponse => erro instanceof HttpErrorResponse && erro.status === 409;
// 400 também: um envio inválido nunca vai passar, por mais que se tente de novo.
const recusado = (erro: unknown) => erro instanceof HttpErrorResponse && [400, 409, 422].includes(erro.status);

/**
 * Mantém a sessão em andamento no cliente e a reenvia inteira para a API a cada mudança (PUT idempotente com ids
 * gerados aqui). Um envio por vez; mudanças feitas durante o envio disparam outro logo em seguida. Cada mudança também
 * fica no aparelho: fechar o app ou ficar sem rede não perde nada, e o último estado vai para a API quando a rede voltar
 * (a fila é só esse estado, já que o PUT leva a sessão inteira).
 */
@Injectable({ providedIn: 'root' })
export class TreinoStore {
  private readonly api = inject(SessoesApi);

  readonly sessao = signal<SessaoLocal | null>(null);
  readonly status = signal<StatusSincronia>('salvo');
  /** Motivo da última falha de envio; só vale enquanto o status for 'erro'. */
  readonly erro = signal<string | null>(null);
  /** Outro aparelho escreveu depois (409): ficou a versão da API. A tela mostra o aviso e o limpa. */
  readonly avisoConflito = signal<string | null>(null);

  readonly seriesConcluidas = computed(() =>
    (this.sessao()?.exercicios ?? []).reduce((n, e) => n + seriesFeitas(e), 0),
  );
  readonly totalSeries = computed(() =>
    (this.sessao()?.exercicios ?? []).reduce((n, e) => n + totalSeries(e), 0),
  );

  private temporizador: ReturnType<typeof setTimeout> | null = null;
  private temporizadorReenvio: ReturnType<typeof setTimeout> | null = null;
  private reenviou = false;
  private enviando = false;
  private pendente = false;
  /** Treino encerrado sem rede, à espera de ser enviado. */
  private encerradoPendente: SessaoLocal | null = null;
  private enviandoPendente = false;
  /** Conta os treinos encerrados sem rede que chegaram à API: a Hoje recarrega a cada um (web#61). */
  readonly pendenteEnviado = signal(0);
  /** Treino encerrado sem rede que a API recusou (400/422) e saiu do aparelho: o motivo, para a casca avisar. */
  readonly treinoRecusado = signal<string | null>(null);

  constructor() {
    const local = lerLocal();
    if (local && !local.enviado) {
      if (local.sessao.estado === 'EM_ANDAMENTO') {
        this.sessao.set(local.sessao);
        this.status.set('salvando');
      } else {
        this.encerradoPendente = local.sessao;
      }
      void this.enviarPendente();
    }
    // O evento 'online' do navegador não dispara no WebView do Android; o plugin ouve a conectividade do aparelho.
    void Network.addListener('networkStatusChange', ({ connected }) => {
      if (connected) void this.enviarPendente();
    });
  }

  /**
   * Retoma uma sessão que a API tem em andamento (ex.: o app foi reaberto). Se o aparelho tem uma versão mais nova
   * dela que não chegou à API (mudanças feitas sem rede), fica a do aparelho e ela é enviada.
   */
  retomar(sessao: SessaoLocal): void {
    const local = lerLocal();
    // Como data, não como texto: a API devolve "…:00Z" quando os milissegundos são zero e o aparelho grava "…:00.500Z".
    if (local && !local.enviado && local.sessao.id === sessao.id && Date.parse(local.sessao.atualizadoEm) > Date.parse(sessao.atualizadoEm)) {
      this.sessao.set(local.sessao);
      this.status.set('salvando');
      void this.enviar();
      return;
    }
    this.sessao.set(sessao);
    this.status.set('salvo');
    gravarLocal({ sessao, enviado: true });
  }

  /**
   * Sem rede para perguntar à API: abre o treino em andamento guardado no aparelho, se houver. Devolve se abriu.
   * (Com rede, a API manda: o treino pode ter sido encerrado em outro aparelho.)
   */
  abrirDoAparelho(): boolean {
    if (this.sessao()) return true;
    const local = lerLocal();
    if (!local || local.sessao.estado !== 'EM_ANDAMENTO') return false;
    this.sessao.set(local.sessao);
    this.status.set(local.enviado ? 'salvo' : 'offline');
    return true;
  }

  /** Onde a tela do treino estava na sessão atual (gravado por `gravarTela`), ou null. */
  lerTela(): TelaTreino | null {
    const local = lerLocal();
    return local && local.sessao.id === this.sessao()?.id ? local.tela ?? null : null;
  }

  /** Há treino no aparelho que ainda não chegou à API (sair da conta o apagaria). */
  temTreinoNaoEnviado(): boolean {
    const local = lerLocal();
    return !!local && !local.enviado;
  }

  /** Quantos itens o dia do plano tinha quando a sessão atual começou neste aparelho, ou null. */
  lerItensNoPlano(): number | null {
    const local = lerLocal();
    return local && local.sessao.id === this.sessao()?.id ? local.itensNoPlano ?? null : null;
  }

  /** Guarda no aparelho onde a tela do treino está; não muda a sessão nem dispara envio. */
  gravarTela(tela: TelaTreino): void {
    const local = lerLocal();
    if (local && local.sessao.id === this.sessao()?.id) gravarLocal({ ...local, tela });
    const sessaoId = this.sessao()?.id;
    if (sessaoId) this.telaAtual.set({ sessaoId, tela });
  }

  /** O mesmo que `gravarTela` guarda, como signal: a notificação fixa do treino acompanha o exercício e o descanso. */
  readonly telaAtual = signal<{ sessaoId: string; tela: TelaTreino } | null>(null);

  /** Cria a sessão a partir do próximo dia da rotação, com as reps e cargas do último treino de cada exercício, e a grava na API. */
  async iniciar(planoId: string, planoNome: string, dia: DiaHoje): Promise<void> {
    const ids = [...new Set(dia.exercicios.map(e => e.exercicioId))];
    // Sem o último treino, valem as metas do plano: não impede de começar.
    const anteriores = ids.length === 0 ? [] : await firstValueFrom(this.api.anteriores(ids, planoId)).catch(() => [] as Anterior[]);
    const anterior = new Map(anteriores.map(a => [a.exercicioId, a]));
    const agora = new Date().toISOString();
    const sessao: SessaoLocal = {
      id: novoId(),
      planoId,
      planoNome,
      diaNome: dia.nome,
      diaOrdem: dia.ordem,
      estado: 'EM_ANDAMENTO',
      iniciadoEm: agora,
      finalizadoEm: null,
      atualizadoEm: agora,
      exercicios: dia.exercicios.map((item, posicao) => ({
        id: novoId(),
        posicaoPlano: posicao,
        exercicioId: item.exercicioId,
        nome: item.exercicioNome,
        grupoMuscular: item.grupoMuscular,
        secundarios: item.secundarios,
        equipamento: item.equipamento,
        imagens: item.imagens,
        tier: item.tier,
        metaSeries: item.series,
        metaRepsMin: item.repsMin,
        metaRepsMax: item.repsMax,
        metaCarga: ehPesoCorporal(item) ? null : item.cargaAlvo,
        metaDescansoSegundos: item.descansoSegundos,
        metaDrops: ehPesoCorporal(item) ? 0 : item.drops ?? 0,
        series: this.seriesDoPlano(item, anterior.get(item.exercicioId)),
      })),
    };
    await firstValueFrom(this.api.salvar(sessao));
    this.sessao.set(sessao);
    this.status.set('salvo');
    gravarLocal({ sessao, enviado: true, itensNoPlano: dia.exercicios.length });
  }

  serieNova(reps: number | null, carga: number | null, tipo: TipoSerie = 'NORMAL'): SerieLocal {
    return { id: novoId(), reps, carga, concluida: false, tipo };
  }

  /**
   * As séries da meta, cada uma seguida dos drops planejados. Cada série começa com as reps e a carga da mesma posição no
   * último treino do exercício (um aquecimento na 1ª série volta na 1ª; as que sobram repetem a última) e cada drop com o
   * drop correspondente; sem histórico, ou quando o último treino subiu o alvo, valem as reps mínimas e a carga alvo do plano,
   * e os drops em cadeia (80% e 2 reps a mais).
   */
  private seriesDoPlano(item: ItemPlano, anterior?: Anterior): SerieLocal[] {
    // Peso corporal: só reps (um plano antigo pode ter carga alvo ou drop-set).
    const pesoCorporal = ehPesoCorporal(item);
    const passadas = anterior?.series ?? [];
    const blocosPassados = blocos(passadas);
    // O alvo subiu por causa do último treino (dupla progressão): recomeça no alvo novo com o mínimo de reps.
    const normais = blocosPassados.map(b => passadas[b.inicio]);
    const subiu = !pesoCorporal && item.cargaAlvo !== null && normais.length > 0
      && Math.min(...normais.map(n => n.carga ?? Infinity)) < item.cargaAlvo
      && proximoAlvo(0, item.repsMin, item.repsMax, normais) === item.cargaAlvo;
    const series: SerieLocal[] = [];
    for (let s = 0; s < item.series; s++) {
      const passado = subiu ? undefined : blocosPassados[Math.min(s, blocosPassados.length - 1)];
      const normal = passado ? passadas[passado.inicio] : undefined;
      let reps: number | null = normal?.reps ?? item.repsMin;
      let carga = pesoCorporal ? null : normal ? normal.carga : item.cargaAlvo;
      series.push(this.serieNova(reps, carga));
      for (let d = 0; d < (pesoCorporal ? 0 : item.drops ?? 0); d++) {
        const i = passado?.drops[d];
        const drop = i === undefined ? undefined : passadas[i];
        reps = drop?.reps ?? repsDoDrop(reps);
        carga = drop ? drop.carga : cargaDoDrop(carga);
        series.push(this.serieNova(reps, carga, 'DROP'));
      }
    }
    return series;
  }

  /** Aplica a mudança localmente (e no aparelho) e agenda o envio. */
  atualizar(mudanca: (sessao: SessaoLocal) => SessaoLocal): void {
    const atual = this.sessao();
    if (!atual) return;
    const nova = { ...mudanca(atual), atualizadoEm: new Date().toISOString() };
    this.sessao.set(nova);
    gravarLocal({ sessao: nova, enviado: false });
    if (this.status() !== 'offline') this.status.set('salvando');
    this.reenviou = false;
    if (this.temporizadorReenvio) clearTimeout(this.temporizadorReenvio);
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => void this.enviar(), ATRASO_SALVAR_MS);
  }

  atualizarExercicio(indice: number, mudanca: (e: ExercicioLocal) => ExercicioLocal): void {
    this.atualizar(s => ({
      ...s,
      exercicios: s.exercicios.map((e, i) => {
        if (i !== indice) return e;
        const novo = mudanca(e);
        return { ...novo, series: espelharDrops(novo.series) };
      }),
    }));
  }

  /** Põe o exercício na posição dada (adicionado no treino). */
  inserirExercicio(indice: number, ex: ExercicioLocal): void {
    this.atualizar(s => ({ ...s, exercicios: [...s.exercicios.slice(0, indice), ex, ...s.exercicios.slice(indice)] }));
  }

  removerExercicio(indice: number): void {
    this.atualizar(s => ({ ...s, exercicios: s.exercicios.filter((_, i) => i !== indice) }));
  }

  moverExercicio(de: number, para: number): void {
    if (de === para) return;
    this.atualizar(s => {
      const exercicios = [...s.exercicios];
      exercicios.splice(para, 0, ...exercicios.splice(de, 1));
      return { ...s, exercicios };
    });
  }

  atualizarSerie(exercicio: number, serie: number, mudanca: (s: SerieLocal) => SerieLocal): void {
    this.atualizarExercicio(exercicio, e => ({
      ...e,
      series: e.series.map((s, i) => (i === serie ? mudanca(s) : s)),
    }));
  }

  /** Tenta de novo o envio que falhou. */
  reenviar(): void {
    void this.enviar();
  }

  /** Garante que o estado atual já está na API, sem esperar o agrupamento de mudanças (ex.: antes de pedir a prévia de XP). */
  async sincronizar(): Promise<void> {
    if (this.temporizador) clearTimeout(this.temporizador);
    if (this.temporizadorReenvio) clearTimeout(this.temporizadorReenvio);
    while (this.enviando) await new Promise(r => setTimeout(r, 50));
    if (this.status() !== 'salvo' && this.sessao()) await this.enviar();
  }

  /**
   * Conclui ou abandona: envia o estado final e, se a API aceitar, larga a sessão local e devolve a resposta (com o XP
   * ganho). Sem rede, guarda o treino encerrado no aparelho, larga a sessão e devolve 'offline': ele vai para a API
   * quando a rede voltar. Se outro aparelho escreveu depois (409), fica a versão da API e o encerramento falha.
   */
  async encerrar(estado: Exclude<EstadoSessao, 'EM_ANDAMENTO'>): Promise<SessaoLocal | 'offline' | null> {
    const agora = new Date().toISOString();
    if (this.temporizador) clearTimeout(this.temporizador);
    if (this.temporizadorReenvio) clearTimeout(this.temporizadorReenvio);
    // Espera um envio em curso terminar para não competir com o estado final.
    while (this.enviando) await new Promise(r => setTimeout(r, 50));
    const atual = this.sessao();
    if (!atual) return null;
    const final: SessaoLocal = { ...atual, estado, finalizadoEm: agora, atualizadoEm: agora };
    this.status.set('salvando');
    let resposta: SessaoLocal;
    try {
      resposta = await firstValueFrom(this.api.salvar(final));
    } catch (erro) {
      if (semRede(erro)) {
        this.encerradoPendente = final;
        gravarLocal({ sessao: final, enviado: false });
        this.sessao.set(null);
        this.status.set('offline');
        return 'offline';
      }
      if (conflito(erro)) {
        this.adotarDoServidor(erro);
        throw new Error('O treino mudou em outro aparelho e ficou a versão mais recente. Confira e encerre de novo.');
      }
      this.status.set('erro');
      this.erro.set(mensagemDeErro(erro));
      throw erro;
    }
    await this.apagarSeVazio(final);
    apagarTreinoLocal();
    this.sessao.set(null);
    this.status.set('salvo');
    return resposta;
  }

  /**
   * Abandonado sem nenhuma série concluída não fica no histórico nem vira o "Último treino" da Hoje (web#69). A API só
   * apaga treino encerrado, por isso o PUT de abandono vai antes. shortcut: se o DELETE falhar (rede caiu entre os dois),
   * o abandono vazio fica gravado; tratar se aparecer com frequência.
   */
  private async apagarSeVazio(sessao: SessaoLocal): Promise<void> {
    if (sessao.estado !== 'ABANDONADA' || sessao.exercicios.some(e => seriesFeitas(e) > 0)) return;
    await firstValueFrom(this.api.excluir(sessao.id)).catch(() => undefined);
  }

  /** Envia o que ficou no aparelho sem chegar à API: o treino encerrado sem rede, ou as últimas mudanças do em andamento. */
  private async enviarPendente(): Promise<void> {
    const encerrado = this.encerradoPendente;
    if (!encerrado) {
      if (this.sessao() && this.status() !== 'salvo') await this.enviar();
      return;
    }
    // Abrir o app e a rede voltar disparam juntos: dois envios do encerramento disputariam o XP do dia (500).
    if (this.enviandoPendente) return;
    this.enviandoPendente = true;
    try {
      await firstValueFrom(this.api.salvar(encerrado));
      await this.apagarSeVazio(encerrado);
    } catch (erro) {
      // Só a recusa da API (outro aparelho mexeu depois, regra violada) descarta; sem rede ou API fora do ar (502 num
      // deploy), o treino fica no aparelho e vai na próxima vez que a rede voltar ou o app abrir.
      if (!recusado(erro)) return;
      // 409: outro aparelho já encerrou, o treino está na API. 400/422 o tiram de vez: quem treinou precisa saber.
      if (!conflito(erro)) this.treinoRecusado.set(`Um treino feito sem internet não foi salvo: ${mensagemDeErro(erro)}`);
    } finally {
      this.enviandoPendente = false;
    }
    this.encerradoPendente = null;
    apagarTreinoLocal();
    this.status.set('salvo');
    this.pendenteEnviado.update(n => n + 1);
  }

  private adotarDoServidor(erro: HttpErrorResponse): void {
    const servidor = erro.error as SessaoLocal;
    if (servidor.estado !== 'EM_ANDAMENTO') {
      // Encerrado em outro aparelho: não há mais o que editar aqui.
      apagarTreinoLocal();
      this.sessao.set(null);
      this.status.set('salvo');
      this.avisoConflito.set('Este treino foi encerrado em outro aparelho.');
      return;
    }
    this.sessao.set(servidor);
    gravarLocal({ sessao: servidor, enviado: true });
    this.status.set('salvo');
    this.avisoConflito.set('O treino mudou em outro aparelho: ficou a versão mais recente.');
  }

  /** Uma única nova tentativa automática, para falhas passageiras da API (sem rede, espera a rede voltar). */
  private reenviarDepois(): void {
    if (this.reenviou) return;
    this.reenviou = true;
    this.temporizadorReenvio = setTimeout(() => {
      if (this.status() === 'erro') void this.enviar();
    }, ATRASO_REENVIO_MS);
  }

  private async enviar(): Promise<void> {
    if (this.enviando) {
      this.pendente = true;
      return;
    }
    const atual = this.sessao();
    if (!atual) return;
    this.enviando = true;
    try {
      await firstValueFrom(this.api.salvar(atual));
      // Só "salvo" se o que foi enviado ainda é o estado atual; senão há uma mudança esperando o próximo envio.
      if (this.sessao() === atual) {
        this.status.set('salvo');
        gravarLocal({ sessao: atual, enviado: true });
      } else {
        this.status.set('salvando');
      }
    } catch (erro) {
      this.pendente = false;
      if (semRede(erro)) {
        this.status.set('offline');
      } else if (conflito(erro)) {
        this.adotarDoServidor(erro);
      } else {
        this.status.set('erro');
        this.erro.set(mensagemDeErro(erro));
        this.reenviarDepois();
      }
    } finally {
      this.enviando = false;
    }
    if (this.pendente) {
      this.pendente = false;
      void this.enviar();
    }
  }
}
