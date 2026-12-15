import { blocos, volumeTotal, cargaDoDrop, editarSerie, espelharDrops, exercicioEmAndamento, linhasComRecorde, novoAlvo, repsDoDrop, seriesFeitas, totalSeries, xpDoTreino } from './series';
import { ExercicioLocal, SerieLocal, SessaoLocal } from './modelos';

const exercicio = (series: SerieLocal[]): ExercicioLocal => ({
  id: 'e', exercicioId: 'x', nome: 'Supino', grupoMuscular: 'PEITO', equipamento: 'BARRA',
  metaSeries: 3, metaRepsMin: 8, metaRepsMax: 12, metaCarga: 60, metaDescansoSegundos: null, series,
});

describe('séries', () => {
  it('o recorde (🏆) vale só na primeira linha em que o exercício aparece', () => {
    const linha = (id: string, exercicioId: string) => ({ ...exercicio([]), id, exercicioId });
    const s = { recordes: ['supino'], exercicios: [linha('a', 'supino'), linha('b', 'remada'), linha('c', 'supino')] } as unknown as SessaoLocal;
    expect([...linhasComRecorde(s)]).toEqual(['a']);
    expect(linhasComRecorde({ exercicios: s.exercicios } as SessaoLocal).size).toBe(0);
  });

  const s = (concluida: boolean, reps: number | null, tipo: 'NORMAL' | 'DROP' = 'NORMAL'): SerieLocal =>
    ({ id: Math.random().toString(), reps, carga: 60, concluida, tipo });

  it('agrupa cada série normal com os drops logo depois dela', () => {
    const series = [s(true, 10), s(true, 10), s(false, 8, 'DROP'), s(false, 6, 'DROP'), s(false, 10)];
    expect(blocos(series)).toEqual([{ inicio: 0, drops: [] }, { inicio: 1, drops: [2, 3] }, { inicio: 4, drops: [] }]);
    expect(totalSeries(exercicio(series))).toBe(3);
    expect(seriesFeitas(exercicio(series))).toBe(2); // o drop-set conta uma vez
    expect(blocos([s(false, 8, 'DROP')])).toEqual([]); // drop sem série antes não forma bloco
  });

  it('o drop segue o check da série normal, e drop sem repetição não conta', () => {
    const [, d1, d2, , d3] = espelharDrops([s(true, 10), s(false, 8, 'DROP'), s(false, null, 'DROP'), s(false, 10), s(true, 6, 'DROP')]);
    expect([d1.concluida, d2.concluida, d3.concluida]).toEqual([true, false, false]);
  });

  it('reps do drop: 2 a mais que a etapa anterior (6 × 30 → 8 × 25 → 10 × 20)', () => {
    expect(repsDoDrop(6)).toBe(8);
    expect(repsDoDrop(8)).toBe(10);
    expect(repsDoDrop(null)).toBeNull();
  });

  it('carga do drop: 80% da anterior no múltiplo de 5 mais próximo, sempre abaixo dela', () => {
    expect(cargaDoDrop(100)).toBe(80);
    expect(cargaDoDrop(80)).toBe(65);
    expect(cargaDoDrop(65)).toBe(50);
    expect(cargaDoDrop(22.5)).toBe(20);
    expect(cargaDoDrop(20)).toBe(15);
    expect(cargaDoDrop(10)).toBe(5);
    expect(cargaDoDrop(5)).toBeNull();
    expect(cargaDoDrop(null)).toBeNull();
  });

  it('o treino abre no exercício em andamento', () => {
    const feito = exercicio([s(true, 10)]);
    const pendente = exercicio([s(true, 10), s(false, 10)]);
    expect(exercicioEmAndamento([feito, pendente, pendente], 2)).toBe(2); // o salvo ainda tem série por fazer
    expect(exercicioEmAndamento([pendente, feito, pendente], 1)).toBe(2); // salvo completo: o próximo pendente
    expect(exercicioEmAndamento([pendente, pendente, feito], 2)).toBe(0); // dá a volta
    expect(exercicioEmAndamento([feito, pendente], null)).toBe(1); // sem posição guardada
    expect(exercicioEmAndamento([feito, feito], 1)).toBe(1); // tudo feito: fica no salvo
    expect(exercicioEmAndamento([pendente], 5)).toBe(0); // salvo fora da lista (exercício removido)
    expect(exercicioEmAndamento([], null)).toBe(0);
  });
});

describe('xpDoTreino', () => {
  it('desconta o bônus da sequência do XP ganho', () => {
    expect(xpDoTreino({ xpGanho: 51, xpStreak: 15 })).toBe(36);
    expect(xpDoTreino({ xpGanho: 101, xpStreak: 15, xpConquistas: 50 })).toBe(36);
    expect(xpDoTreino({ xpGanho: 121, xpStreak: 15, xpConquistas: 50, xpDesafios: 20 })).toBe(36);
    expect(xpDoTreino({ xpGanho: 36 })).toBe(36); // API antiga ou sem bônus
    expect(xpDoTreino({})).toBe(0);
  });

  const serie = (reps: number | null, carga: number | null, tipo: 'NORMAL' | 'DROP' = 'NORMAL', concluida = false): SerieLocal =>
    ({ id: Math.random().toString(), reps, carga, concluida, tipo });
  const valores = (series: SerieLocal[]) => series.map(x => [x.carga, x.reps]);

  it('os drops vazios ou ainda na sugestão seguem a carga e as reps da série (web#63)', () => {
    const vazios = [serie(8, null), serie(10, null, 'DROP'), serie(12, null, 'DROP')]; // sem carga alvo
    const com50 = editarSerie(vazios, 0, { ...vazios[0], carga: 50 });
    expect(valores(com50)).toEqual([[50, 8], [40, 10], [30, 12]]);
    const com55 = editarSerie(com50, 0, { ...com50[0], carga: 55 });
    expect(valores(com55)).toEqual([[55, 8], [45, 10], [35, 12]]); // o +/− da série arrasta os drops
    const drop1Editado = com55.map((x, i) => (i === 1 ? { ...x, carga: 42.5 } : x));
    const com60 = editarSerie(drop1Editado, 0, { ...drop1Editado[0], carga: 60 });
    expect(valores(com60)).toEqual([[60, 8], [42.5, 10], [35, 12]]); // drop editado fica, e o seguinte segue ele
    // editar o drop não mexe na série; o drop seguinte, ainda na sugestão, segue ele
    expect(valores(editarSerie(com55, 1, { ...com55[1], carga: 20 }))).toEqual([[55, 8], [20, 10], [15, 12]]);
  });

  it('o drop editado desce para o drop da mesma posição nas séries seguintes não concluídas', () => {
    const bloco = (concluida = false) => [serie(10, 30, 'NORMAL', concluida), serie(12, 25, 'DROP'), serie(14, 20, 'DROP')];
    const series = [...bloco(), ...bloco(), ...bloco(true), ...bloco()];
    const drop1 = editarSerie(series, 1, { ...series[1], carga: 20 });
    expect(valores(drop1)).toEqual([
      [30, 10], [20, 12], [15, 14],
      [30, 10], [20, 12], [15, 14],
      [30, 10], [25, 12], [20, 14], // concluída fica
      [30, 10], [20, 12], [15, 14],
    ]);
    const drop2 = editarSerie(drop1, 2, { ...drop1[2], carga: 10 });
    expect(valores(drop2).filter((_, i) => i % 3 === 2)).toEqual([[10, 14], [10, 14], [20, 14], [10, 14]]);
    // na série seguinte, editar o drop não volta para a de cima
    expect(valores(editarSerie(drop2, 4, { ...drop2[4], reps: 15 })).slice(0, 6)).toEqual([[30, 10], [20, 12], [10, 14], [30, 10], [20, 15], [10, 17]]);
  });

  it('carga e reps descem para as séries seguintes não concluídas, mesmo com valor (web#67)', () => {
    const series = [serie(8, 10, 'NORMAL', true), serie(8, null), serie(8, 12), serie(8, null, 'NORMAL', true), serie(8, null)];
    const com14 = editarSerie(series, 1, { ...series[1], carga: 14 });
    expect(valores(com14)).toEqual([[10, 8], [14, 8], [14, 8], [null, 8], [14, 8]]); // anterior e concluída ficam
    expect(valores(editarSerie(com14, 1, { ...com14[1], reps: 10 }))).toEqual([[10, 8], [14, 10], [14, 10], [null, 8], [14, 10]]);
    // drop-set: a série seguinte herda e os drops dela seguem a própria série
    const blocosDrop = [serie(6, null), serie(8, null, 'DROP'), serie(6, null), serie(8, null, 'DROP')];
    expect(valores(editarSerie(blocosDrop, 0, { ...blocosDrop[0], carga: 50 }))).toEqual([[50, 6], [40, 8], [50, 6], [40, 8]]);
  });
});

describe('volumeTotal', () => {
  const serie = (carga: number, reps: number, concluida = true, tipo: 'NORMAL' | 'DROP' = 'NORMAL') =>
    ({ id: crypto.randomUUID(), carga, reps, concluida, tipo }) as SerieLocal;
  const sessao = (exercicios: Partial<ExercicioLocal>[]) =>
    ({ id: 's', diaNome: 'A', planoNome: 'P', exercicios: exercicios.map(e => ({ equipamento: 'BARRA', metaSeries: 2, metaRepsMin: 10, metaCarga: 50, series: [], ...e })) }) as unknown as SessaoLocal;

  it('soma kg × reps das séries concluídas, drops inclusos e peso corporal fora', () => {
    const s = sessao([
      { series: [serie(50, 10), serie(40, 12, true, 'DROP'), serie(60, 10, false)] },
      { equipamento: 'PESO_CORPORAL', series: [serie(80, 10)] },
    ]);
    expect(volumeTotal(s)).toBe(980);
  });
});

describe('novoAlvo', () => {
  const s = (carga: number, reps: number, concluida = true, tipo: 'NORMAL' | 'DROP' = 'NORMAL') =>
    ({ id: crypto.randomUUID(), carga, reps, concluida, tipo }) as SerieLocal;
  const ex = (alvo: number | null, ...series: SerieLocal[]) => ({ ...exercicio(series), metaSeries: 2, metaCarga: alvo });

  it('máximo da faixa em todas: próximo múltiplo de 5 acima', () => {
    expect(novoAlvo(ex(20, s(20, 12), s(20, 12)))).toBe(25);
    expect(novoAlvo(ex(22.5, s(22.5, 12), s(22.5, 13)))).toBe(25);
    expect(novoAlvo(ex(1.5, s(1.5, 12), s(1.5, 12)))).toBe(5);
  });

  it('carga acima do alvo com o mínimo: arredonda para cima ao múltiplo de 5', () => {
    expect(novoAlvo(ex(20, s(22.5, 8), s(22.5, 9)))).toBe(25);
    expect(novoAlvo(ex(20, s(22.5, 8), s(22.5, 7)))).toBeNull();
  });

  it('não muda sem todas as séries, sem alvo, com peso corporal; drops não contam', () => {
    expect(novoAlvo(ex(20, s(20, 12), s(20, 11)))).toBeNull();
    expect(novoAlvo(ex(20, s(20, 12), s(20, 12, false)))).toBeNull();
    expect(novoAlvo(ex(null, s(20, 12), s(20, 12)))).toBeNull();
    expect(novoAlvo({ ...ex(20, s(20, 12), s(20, 12)), equipamento: 'PESO_CORPORAL' })).toBeNull();
    expect(novoAlvo(ex(20, s(20, 12), s(15, 6, true, 'DROP'), s(20, 12)))).toBe(25);
  });
});
