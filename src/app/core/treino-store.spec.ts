import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subject, of, throwError } from 'rxjs';
import { Network } from '@capacitor/network';
import { vi } from 'vitest';
import { SessoesApi } from './api';
import { DiaHoje, SessaoLocal } from './modelos';
import { TreinoStore } from './treino-store';

/**
 * O store ouve a rede pelo plugin do Capacitor, que carrega a implementação web por import() e registra o ouvinte
 * depois. Espera a mesma carga antes de simular a volta da rede: sem isso, num CI lento o evento chegava antes do
 * ouvinte e o teste falhava às vezes.
 */
async function redeVolta(): Promise<void> {
  await Network.getStatus();
  dispatchEvent(new Event('online'));
}

const sessao: SessaoLocal = {
  id: 's1',
  planoId: null,
  planoNome: 'Plano',
  diaNome: 'A',
  diaOrdem: 0,
  estado: 'EM_ANDAMENTO',
  iniciadoEm: '2026-01-01T10:00:00Z',
  finalizadoEm: null,
  atualizadoEm: '2026-01-01T10:00:00Z',
  exercicios: [
    {
      id: 'e1',
      exercicioId: 'x1',
      nome: 'Supino',
      grupoMuscular: 'PEITO',
      equipamento: 'BARRA',
      metaSeries: 1,
      metaRepsMin: 8,
      metaRepsMax: 10,
      metaCarga: null,
      metaDescansoSegundos: null,
      series: [{ id: 'r1', reps: 8, carga: 60, concluida: false }],
    },
  ],
};

describe('TreinoStore', () => {
  let salvar: ReturnType<typeof vi.fn<(s: SessaoLocal) => Observable<SessaoLocal>>>;
  let store: TreinoStore;
  let excluir: ReturnType<typeof vi.fn<(id: string) => Observable<void>>>;

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    salvar = vi.fn((s: SessaoLocal) => of(s));
    excluir = vi.fn(() => of(undefined));
    TestBed.configureTestingModule({ providers: [{ provide: SessoesApi, useValue: { salvar, excluir, anteriores: () => of([]) } }] });
    store = TestBed.inject(TreinoStore);
    store.retomar(sessao);
  });

  afterEach(() => vi.useRealTimers());

  const marcarReps = (reps: number) => store.atualizarSerie(0, 0, s => ({ ...s, reps }));

  it('iniciar monta os drops do plano depois de cada série, com a carga em cadeia', async () => {
    await store.iniciar('p1', 'Plano', {
      id: 'd1', nome: 'A', ordem: 0,
      exercicios: [{ exercicioId: 'x1', exercicioNome: 'Supino', grupoMuscular: 'PEITO', equipamento: 'BARRA',
        series: 2, repsMin: 8, repsMax: 12, cargaAlvo: 100, descansoSegundos: 90, drops: 2 }],
    });
    const ex = store.sessao()!.exercicios[0];
    expect(ex.metaDrops).toBe(2);
    expect(ex.series.map(x => [x.tipo, x.carga, x.reps])).toEqual([
      ['NORMAL', 100, 8], ['DROP', 80, 10], ['DROP', 65, 12],
      ['NORMAL', 100, 8], ['DROP', 80, 10], ['DROP', 65, 12],
    ]);
    expect(store.totalSeries()).toBe(2);
  });

  it('iniciar começa cada série com as reps e a carga da mesma posição no último treino', async () => {
    const serie = (reps: number, carga: number, tipo: 'NORMAL' | 'DROP' = 'NORMAL') => ({ ordem: 0, reps, carga, tipo });
    const anteriores = vi.fn((_ids: string[], _planoId?: string | null) => of([
      // aquecimento na 1ª série e uma série a menos que o plano
      { exercicioId: 'x1', sessaoId: 's0', iniciadoEm: '', series: [serie(12, 10), serie(8, 40), serie(9, 42.5)] },
      { exercicioId: 'x2', sessaoId: 's0', iniciadoEm: '', series: [serie(10, 30), serie(12, 20, 'DROP'), serie(10, 30)] },
    ]));
    TestBed.inject(SessoesApi).anteriores = anteriores;
    const item = { grupoMuscular: 'PEITO', equipamento: 'BARRA', repsMin: 8, repsMax: 10, cargaAlvo: 40, descansoSegundos: 90 };
    await store.iniciar('p1', 'Plano', {
      id: 'd1', nome: 'A', ordem: 0,
      exercicios: [
        { ...item, exercicioId: 'x1', exercicioNome: 'Supino', series: 4, drops: 0 },
        { ...item, exercicioId: 'x2', exercicioNome: 'Crucifixo', series: 2, drops: 2, cargaAlvo: 30 },
        { ...item, exercicioId: 'x3', exercicioNome: 'Remada', series: 2, drops: 0 },
      ],
    } as DiaHoje);
    expect(anteriores).toHaveBeenCalledWith(['x1', 'x2', 'x3'], 'p1'); // o último treino de preferência no mesmo plano
    const [supino, crucifixo, remada] = store.sessao()!.exercicios.map(e => e.series.map(x => [x.reps, x.carga]));
    expect(supino).toEqual([[12, 10], [8, 40], [9, 42.5], [9, 42.5]]); // as que sobram repetem a última
    // drop do último treino quando houve; o que faltou segue em cadeia
    expect(crucifixo).toEqual([[10, 30], [12, 20], [14, 15], [10, 30], [12, 25], [14, 20]]);
    expect(remada).toEqual([[8, 40], [8, 40]]); // sem histórico: o plano
    expect(store.sessao()!.exercicios[0].metaCarga).toBe(40); // a meta continua a do plano
  });

  it('iniciar recomeça no alvo novo com o mínimo de reps quando o último treino subiu o alvo', async () => {
    const serie = (reps: number, carga: number) => ({ ordem: 0, reps, carga, tipo: 'NORMAL' as const });
    TestBed.inject(SessoesApi).anteriores = () => of([
      { exercicioId: 'x1', sessaoId: 's0', iniciadoEm: '', series: [serie(12, 20), serie(12, 20)] }, // 20 → 25
      { exercicioId: 'x2', sessaoId: 's0', iniciadoEm: '', series: [serie(11, 20), serie(12, 20)] }, // não subiu
    ]);
    const item = { grupoMuscular: 'PEITO', equipamento: 'BARRA', series: 2, repsMin: 8, repsMax: 12, descansoSegundos: 90, drops: 0 };
    await store.iniciar('p1', 'Plano', { id: 'd1', nome: 'A', ordem: 0, exercicios: [
      { ...item, exercicioId: 'x1', exercicioNome: 'Supino', cargaAlvo: 25 },
      { ...item, exercicioId: 'x2', exercicioNome: 'Remada', cargaAlvo: 20 },
    ] } as DiaHoje);
    const [supino, remada] = store.sessao()!.exercicios.map(e => e.series.map(x => [x.reps, x.carga]));
    expect(supino).toEqual([[8, 25], [8, 25]]);
    expect(remada).toEqual([[11, 20], [12, 20]]);
  });

  it('iniciar guarda no aparelho quantos itens o dia tinha, e retomar da API não apaga', async () => {
    const item = { grupoMuscular: 'PEITO', equipamento: 'BARRA', series: 1, repsMin: 8, repsMax: 10, cargaAlvo: 40, descansoSegundos: 90, drops: 0 };
    await store.iniciar('p1', 'Plano', { id: 'd1', nome: 'A', ordem: 0, exercicios: [
      { ...item, exercicioId: 'x1', exercicioNome: 'Supino' }, { ...item, exercicioId: 'x2', exercicioNome: 'Remada' },
    ] } as DiaHoje);
    expect(store.lerItensNoPlano()).toBe(2);
    store.retomar(store.sessao()!);
    store.gravarTela({ indice: 1, descanso: null });
    expect(store.lerItensNoPlano()).toBe(2);
  });

  it('iniciar segue com o plano quando o último treino não carrega', async () => {
    TestBed.inject(SessoesApi).anteriores = () => throwError(() => new HttpErrorResponse({ status: 500 }));
    await store.iniciar('p1', 'Plano', { id: 'd1', nome: 'A', ordem: 0, exercicios: [{ exercicioId: 'x1', exercicioNome: 'Supino',
      grupoMuscular: 'PEITO', equipamento: 'BARRA', series: 1, repsMin: 8, repsMax: 10, cargaAlvo: 40, descansoSegundos: 90, drops: 0 }] } as DiaHoje);
    expect(store.sessao()!.exercicios[0].series.map(x => [x.reps, x.carga])).toEqual([[8, 40]]);
  });

  it('concluir a série conclui os drops dela (o drop-set é uma série só)', () => {
    store.atualizarExercicio(0, e => ({ ...e, series: [...e.series, { id: 'r2', reps: 6, carga: 45, concluida: false, tipo: 'DROP' }] }));
    store.atualizarSerie(0, 0, x => ({ ...x, concluida: true }));
    expect(store.sessao()!.exercicios[0].series[1].concluida).toBe(true);
    expect(store.seriesConcluidas()).toBe(1);
  });

    it('várias mudanças rápidas geram um envio com o último estado', async () => {
    marcarReps(9);
    marcarReps(10);
    marcarReps(11);
    expect(store.status()).toBe('salvando');

    await vi.advanceTimersByTimeAsync(500);

    expect(salvar).toHaveBeenCalledTimes(1);
    expect(salvar.mock.calls[0][0].exercicios[0].series[0].reps).toBe(11);
    expect(store.status()).toBe('salvo');
  });

  it('sincronizar envia já o estado atual, sem esperar o agrupamento', async () => {
    marcarReps(9);
    expect(salvar).not.toHaveBeenCalled();

    await store.sincronizar();

    expect(salvar).toHaveBeenCalledTimes(1);
    expect(salvar.mock.calls[0][0].exercicios[0].series[0].reps).toBe(9);
    expect(store.status()).toBe('salvo');
    await vi.advanceTimersByTimeAsync(1000);
    expect(salvar).toHaveBeenCalledTimes(1); // o envio agendado foi cancelado
  });

  it('encerrar espera o envio em andamento terminar e envia o estado final', async () => {
    const resposta = new Subject<SessaoLocal>();
    salvar.mockReturnValueOnce(resposta);
    marcarReps(9);
    await vi.advanceTimersByTimeAsync(500);
    expect(salvar).toHaveBeenCalledTimes(1);

    const encerrando = store.encerrar('CONCLUIDA');
    await vi.advanceTimersByTimeAsync(200);
    expect(salvar).toHaveBeenCalledTimes(1); // ainda esperando o envio em curso

    resposta.next(sessao);
    resposta.complete();
    await vi.advanceTimersByTimeAsync(100);
    await encerrando;

    expect(salvar).toHaveBeenCalledTimes(2);
    expect(salvar.mock.calls[1][0].estado).toBe('CONCLUIDA');
    expect(store.sessao()).toBeNull();
  });

  it('guarda o motivo da falha e tenta de novo uma vez depois de 5 s', async () => {
    const falha = () => throwError(() => new HttpErrorResponse({ status: 422, error: { detail: 'Regra violada' } }));
    salvar.mockImplementationOnce(falha);
    marcarReps(9);
    await vi.advanceTimersByTimeAsync(500);

    expect(store.status()).toBe('erro');
    expect(store.erro()).toBe('Regra violada');

    await vi.advanceTimersByTimeAsync(5000);

    expect(salvar).toHaveBeenCalledTimes(2);
    expect(store.status()).toBe('salvo');
  });

  it('não insiste além de uma nova tentativa automática quando a API falha', async () => {
    salvar.mockImplementation(() => throwError(() => new HttpErrorResponse({ status: 500 })));
    marcarReps(9);
    await vi.advanceTimersByTimeAsync(500);
    await vi.advanceTimersByTimeAsync(5000);
    await vi.advanceTimersByTimeAsync(30000);

    expect(salvar).toHaveBeenCalledTimes(2);
    expect(store.status()).toBe('erro');
  });

  const semRede = () => throwError(() => new HttpErrorResponse({ status: 0 }));
  const guardado = () => JSON.parse(localStorage.getItem('trainingapp.treino.v2')!) as { sessao: SessaoLocal; enviado: boolean };

  it('sem rede fica offline com a mudança no aparelho e a envia quando a rede volta', async () => {
    salvar.mockImplementationOnce(semRede);
    marcarReps(9);
    await vi.advanceTimersByTimeAsync(500);

    expect(store.status()).toBe('offline');
    expect(guardado().enviado).toBe(false);
    expect(guardado().sessao.exercicios[0].series[0].reps).toBe(9);

    await redeVolta();
    await vi.advanceTimersByTimeAsync(10);

    expect(salvar).toHaveBeenCalledTimes(2);
    expect(store.status()).toBe('salvo');
    expect(guardado().enviado).toBe(true);
  });

  it('só marca "salvo" se o que foi enviado ainda é o estado atual', async () => {
    const resposta = new Subject<SessaoLocal>();
    salvar.mockReturnValueOnce(resposta);
    marcarReps(9);
    await vi.advanceTimersByTimeAsync(500); // envio em curso
    marcarReps(10); // mudança durante o envio, antes do agrupamento disparar

    resposta.next(sessao);
    resposta.complete();
    await vi.advanceTimersByTimeAsync(10);
    expect(store.status()).toBe('salvando');

    await store.sincronizar(); // a prévia de XP não pode pular a mudança pendente
    expect(salvar.mock.calls.at(-1)![0].exercicios[0].series[0].reps).toBe(10);
    expect(store.status()).toBe('salvo');
  });

  it('409: fica a versão da API e avisa', async () => {
    const doServidor = { ...sessao, atualizadoEm: '2026-01-01T11:00:00Z' };
    salvar.mockImplementationOnce(() => throwError(() => new HttpErrorResponse({ status: 409, error: doServidor })));
    marcarReps(9);
    await vi.advanceTimersByTimeAsync(500);

    expect(store.sessao()).toEqual(doServidor);
    expect(store.status()).toBe('salvo');
    expect(store.avisoConflito()).toContain('outro aparelho');
  });

  it('409 com o treino já encerrado em outro aparelho: larga o treino e avisa', async () => {
    const encerrado = { ...sessao, estado: 'CONCLUIDA' as const, finalizadoEm: '2026-01-01T11:00:00Z' };
    salvar.mockImplementationOnce(() => throwError(() => new HttpErrorResponse({ status: 409, error: encerrado })));
    marcarReps(9);
    await vi.advanceTimersByTimeAsync(500);

    expect(store.sessao()).toBeNull();
    expect(localStorage.getItem('trainingapp.treino.v2')).toBeNull();
    expect(store.avisoConflito()).toContain('encerrado em outro aparelho');
  });

  it('não envia duas vezes ao mesmo tempo o treino encerrado sem rede', async () => {
    salvar.mockImplementationOnce(semRede);
    await store.encerrar('CONCLUIDA');

    const resposta = new Subject<SessaoLocal>();
    salvar.mockImplementationOnce(() => resposta);
    await redeVolta();
    await redeVolta();
    await vi.advanceTimersByTimeAsync(10);
    expect(salvar).toHaveBeenCalledTimes(2); // o encerramento sem rede e um só reenvio

    resposta.next(guardado().sessao);
    resposta.complete();
    await vi.advanceTimersByTimeAsync(10);
    expect(localStorage.getItem('trainingapp.treino.v2')).toBeNull();
  });

  it('encerrar sem rede guarda o treino no aparelho e o envia quando a rede volta', async () => {
    salvar.mockImplementationOnce(semRede);
    expect(await store.encerrar('CONCLUIDA')).toBe('offline');
    expect(store.sessao()).toBeNull();
    expect(guardado().sessao.estado).toBe('CONCLUIDA');

    await redeVolta();
    await vi.advanceTimersByTimeAsync(10);

    expect(salvar.mock.calls.at(-1)![0].estado).toBe('CONCLUIDA');
    expect(localStorage.getItem('trainingapp.treino.v2')).toBeNull();
    expect(store.pendenteEnviado()).toBe(1); // a Hoje recarrega (web#61)
  });

  it('abandonar sem série concluída apaga o treino; com uma concluída, ele fica (web#69)', async () => {
    await store.encerrar('ABANDONADA');
    expect(salvar.mock.calls.at(-1)![0].estado).toBe('ABANDONADA'); // a API só apaga treino encerrado
    expect(excluir).toHaveBeenCalledWith('s1');

    excluir.mockClear();
    store.retomar(sessao);
    store.atualizarSerie(0, 0, s => ({ ...s, concluida: true }));
    await store.encerrar('ABANDONADA');
    expect(excluir).not.toHaveBeenCalled();
  });

  it('treino encerrado sem rede não se perde se a API estiver fora do ar quando a rede volta', async () => {
    salvar.mockImplementationOnce(semRede);
    await store.encerrar('CONCLUIDA');

    salvar.mockImplementationOnce(() => throwError(() => new HttpErrorResponse({ status: 502 })));
    await redeVolta();
    await vi.advanceTimersByTimeAsync(10);
    expect(guardado().sessao.estado).toBe('CONCLUIDA'); // continua no aparelho

    await redeVolta();
    await vi.advanceTimersByTimeAsync(10);
    expect(salvar.mock.calls.at(-1)![0].estado).toBe('CONCLUIDA');
    expect(localStorage.getItem('trainingapp.treino.v2')).toBeNull();
  });

  it('treino encerrado sem rede e recusado pela API (422) sai do aparelho e avisa o motivo', async () => {
    salvar.mockImplementationOnce(semRede);
    await store.encerrar('CONCLUIDA');
    expect(store.temTreinoNaoEnviado()).toBe(true);

    const detail = 'O fim do treino não pode estar no futuro.';
    salvar.mockImplementationOnce(() => throwError(() => new HttpErrorResponse({ status: 422, error: { detail } })));
    await redeVolta();
    await vi.advanceTimersByTimeAsync(10);
    expect(localStorage.getItem('trainingapp.treino.v2')).toBeNull();
    expect(store.temTreinoNaoEnviado()).toBe(false);
    expect(store.treinoRecusado()).toBe(`Um treino feito sem internet não foi salvo: ${detail}`);
  });

  it('ao reabrir o app, retoma do aparelho as mudanças que não chegaram à API e as envia', async () => {
    salvar.mockImplementationOnce(semRede);
    marcarReps(11);
    await vi.advanceTimersByTimeAsync(500);

    // App reaberto: um store novo lê o aparelho.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: SessoesApi, useValue: { salvar, anteriores: () => of([]) } }] });
    const reaberto = TestBed.inject(TreinoStore);
    await vi.advanceTimersByTimeAsync(10);

    expect(reaberto.sessao()!.exercicios[0].series[0].reps).toBe(11);
    expect(salvar.mock.calls.at(-1)![0].exercicios[0].series[0].reps).toBe(11);
    expect(reaberto.status()).toBe('salvo');
  });

  it('a versão mais antiga da API não desfaz mudanças do aparelho que ainda não chegaram a ela', async () => {
    salvar.mockImplementation(semRede);
    marcarReps(11);
    await vi.advanceTimersByTimeAsync(500);

    store.retomar(sessao); // a API ainda tem a versão de antes
    expect(store.sessao()!.exercicios[0].series[0].reps).toBe(11);
    expect(guardado().enviado).toBe(false);
  });

  it('compara atualizadoEm como data: "…:00Z" da API é mais antigo que "…:00.500Z" do aparelho', () => {
    const local = { ...sessao, atualizadoEm: '2026-01-01T12:00:00.500Z', exercicios: [{ ...sessao.exercicios[0], metaSeries: 9 }] };
    localStorage.setItem('trainingapp.treino.v2', JSON.stringify({ sessao: local, enviado: false }));

    store.retomar({ ...sessao, atualizadoEm: '2026-01-01T12:00:00Z' });

    expect(store.sessao()!.exercicios[0].metaSeries).toBe(9); // ficou a do aparelho, meio segundo mais nova
  });
});
