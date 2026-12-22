import { Anterior, ExercicioLocal, SerieLocal } from '../core/api/modelos';
import { nivelPorXp, progrediu, xpNivel, xpSessao } from './xp-ao-vivo';

const serie = (reps: number | null, carga: number | null, concluida = true, tipo: 'NORMAL' | 'DROP' = 'NORMAL'): SerieLocal =>
  ({ id: Math.random().toString(), reps, carga, concluida, tipo });
const exercicio = (series: SerieLocal[], extra: Partial<ExercicioLocal> = {}): ExercicioLocal => ({
  id: 'e', exercicioId: 'supino', nome: 'Supino', grupoMuscular: 'PEITO', equipamento: 'BARRA', tier: 3,
  metaSeries: 3, metaRepsMin: 8, metaRepsMax: 12, metaCarga: 60, metaDescansoSegundos: null, series, ...extra,
});
const anteriores = (series: { reps: number; carga: number | null }[], exercicioId = 'supino'): Map<string, Anterior> =>
  new Map([[exercicioId, { exercicioId, sessaoId: 's', iniciadoEm: '', series: series.map((s, ordem) => ({ ordem, ...s })) }]]);

describe('xp ao vivo (espelho de Regras/Blocos da API)', () => {
  it('progresso: mais carga com reps iguais ou mais, ou mesma carga com mais reps; peso corporal só reps', () => {
    expect(progrediu(62.5, 8, 60, 8, false)).toBe(true);
    expect(progrediu(60, 9, 60, 8, false)).toBe(true);
    expect(progrediu(60, 8, 60, 8, false)).toBe(false);
    expect(progrediu(62.5, 7, 60, 8, false)).toBe(false);
    expect(progrediu(null, 13, 20, 12, true)).toBe(true);
  });

  it('base pelo tier, +25% por drop concluído e +50% pelo progresso contra a mesma série', () => {
    const ex = exercicio([serie(9, 60), serie(8, 60), serie(8, 50), serie(6, 40, true, 'DROP')]);
    const xp = xpSessao([ex], anteriores([{ reps: 8, carga: 60 }, { reps: 8, carga: 60 }, { reps: 8, carga: 50 }]));
    expect(xp).toEqual({ series: 12 + 12 + 15, progresso: 6 });
    expect(xpSessao([exercicio([serie(10, 60)], { tier: undefined })], new Map())).toEqual({ series: 9, progresso: 0 });
  });

  it('a partir da 7ª série do exercício, metade', () => {
    const ex = exercicio(Array.from({ length: 8 }, () => serie(8, 60)));
    expect(xpSessao([ex], new Map()).series).toBe(6 * 12 + 2 * 6);
  });

  it('simula a série atual: quanto renderia e a série a superar', () => {
    const ex = exercicio([serie(8, 60), serie(8, 60, false)]);
    const ant = anteriores([{ reps: 8, carga: 60 }, { reps: 8, carga: 57.5 }]);
    expect(xpSessao([ex], ant, { exercicio: 0, inicio: 1 }).simulada).toEqual({ series: 12, progresso: 6, possivel: 6, alvo: { reps: 8, carga: 57.5 } });
    expect(xpSessao([ex], ant).series).toBe(12); // sem simular, a não concluída não conta
  });

  it('nível: o maior n com 100 × n^1,5 ≤ XP, mínimo 1', () => {
    expect([1, 5, 20].map(xpNivel)).toEqual([100, 1119, 8945]);
    expect(nivelPorXp(0)).toBe(1);
    expect(nivelPorXp(282)).toBe(1);
    expect(nivelPorXp(283)).toBe(2);
    expect(nivelPorXp(4157)).toBe(12);
  });
});
