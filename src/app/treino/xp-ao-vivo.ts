import { Anterior, ExercicioLocal } from '../core/api/modelos';
import { blocos, ehPesoCorporal } from '../core/dominio/series';

// Espelho de `RegrasGamificacao` e `Blocos.xpSessao` da API, só para mostrar o XP durante o treino; o que vale é o da API.
const XP_BASE_POR_TIER = [6, 9, 12];
/** Exercício próprio (e o que a API não preencheu) vale 2 estrelas, como na API. */
const TIER_PADRAO = 2;
const BONUS_POR_DROP = 0.25;
const BONUS_PROGRESSO = 0.5;
const SERIES_CHEIAS_POR_EXERCICIO = 6;
const SERIES_CHEIAS_POR_TREINO = 35;

const xpBase = (tier = TIER_PADRAO): number => XP_BASE_POR_TIER[Math.min(3, Math.max(1, tier)) - 1];
const fatorTetos = (noExercicio: number, noTreino: number): number =>
  noExercicio <= SERIES_CHEIAS_POR_EXERCICIO && noTreino <= SERIES_CHEIAS_POR_TREINO ? 1 : 0.5;
const reps = (s: { reps: number | null }): number => s.reps ?? 0;

/** Mais carga com reps iguais ou mais, ou mesma carga com mais reps; peso corporal só olha as reps. */
export function progrediu(carga: number | null, r: number, cargaAntes: number | null, repsAntes: number, pesoCorporal: boolean): boolean {
  if (pesoCorporal) return r > repsAntes;
  const c = Math.round(((carga ?? 0) - (cargaAntes ?? 0)) * 100);
  return (c > 0 && r >= repsAntes) || (c === 0 && r > repsAntes);
}

export interface Xp {
  series: number;
  progresso: number;
}

/** XP que uma série renderia: o que ganha agora, o bônus de progresso possível e a série do último treino a superar. */
export interface XpSerie extends Xp {
  possivel: number;
  alvo: { reps: number; carga: number | null } | null;
}

/**
 * XP das séries concluídas do treino, na ordem dos exercícios (os tetos contam o treino todo, como na API).
 * `simular` conta aquele bloco como concluído e devolve, à parte, quanto ele renderia.
 */
export function xpSessao(
  exercicios: readonly ExercicioLocal[],
  anteriores: ReadonlyMap<string, Anterior>,
  simular?: { exercicio: number; inicio: number },
): Xp & { simulada?: XpSerie } {
  const total: Xp & { simulada?: XpSerie } = { series: 0, progresso: 0 };
  let noTreino = 0;
  exercicios.forEach((ex, e) => {
    const base = xpBase(ex.tier);
    const pesoCorporal = ehPesoCorporal(ex);
    const anterior = anteriores.get(ex.exercicioId)?.series ?? [];
    const antes = blocos(anterior).map(b => anterior[b.inicio]);
    let noExercicio = 0;
    for (const [i, b] of blocos(ex.series).entries()) {
      const principal = ex.series[b.inicio];
      const simulado = simular?.exercicio === e && simular.inicio === b.inicio;
      if (!(principal.concluida || simulado) || reps(principal) < 1) continue;
      const drops = b.drops.filter(d => ex.series[d].concluida || simulado).filter(d => reps(ex.series[d]) >= 1).length;
      const fator = fatorTetos(++noExercicio, ++noTreino);
      const series = Math.round(base * (1 + BONUS_POR_DROP * drops) * fator);
      const possivel = Math.round(base * BONUS_PROGRESSO * fator);
      const a = antes[i];
      const progresso = a && progrediu(principal.carga, reps(principal), a.carga, reps(a), pesoCorporal) ? possivel : 0;
      total.series += series;
      total.progresso += progresso;
      if (simulado) {
        total.simulada = { series, progresso, possivel, alvo: a ? { reps: reps(a), carga: pesoCorporal ? null : a.carga } : null };
      }
    }
  });
  return total;
}

/** XP total para chegar ao nível (espelha `RegrasGamificacao.xpParaNivel` da API: 100 × n^1,5, arredondado para cima). */
export const xpNivel = (nivel: number): number => Math.ceil(100 * nivel ** 1.5);

/** Nível pelo XP total (espelha `RegrasGamificacao.nivel`: o maior n com 100 × n^1,5 ≤ XP, mínimo 1). */
export function nivelPorXp(xp: number): number {
  let n = 1;
  while (xpNivel(n + 1) <= xp) n++;
  return n;
}
