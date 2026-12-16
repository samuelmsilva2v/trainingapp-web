import { Equipamento, ExercicioLocal, SerieLocal, SessaoLocal, TipoSerie } from './modelos';

/** Máximo de drops depois de uma série, no plano e na execução (igual à API). */
export const MAX_DROPS = 3;
/** Séries (sem contar os drops) por exercício e exercícios por treino: os mesmos limites do plano e da API. */
export const MAX_SERIES = 20;
export const MAX_EXERCICIOS = 30;

/** Metas de um exercício novo: no editor de plano e ao adicionar um no treino. */
export const META_PADRAO = { series: 3, repsMin: 8, repsMax: 12, descansoSegundos: 90 } as const;

/** Uma série normal e os drops logo depois dela, por índice em `series`: o drop-set conta como uma série só. */
export interface Bloco {
  inicio: number;
  drops: number[];
}

export function ehDrop(serie: { tipo?: TipoSerie }): boolean {
  return serie.tipo === 'DROP';
}

/** Um drop sem série normal antes dele não forma bloco (a API o rejeita). */
export function blocos(series: readonly { tipo?: TipoSerie }[]): Bloco[] {
  const lista: Bloco[] = [];
  series.forEach((s, i) => {
    if (!ehDrop(s)) lista.push({ inicio: i, drops: [] });
    else if (lista.length > 0) lista[lista.length - 1].drops.push(i);
  });
  return lista;
}

/** Os drops seguem o check da série normal do bloco; drop sem repetição não conta (a API grava igual). */
export function espelharDrops(series: SerieLocal[]): SerieLocal[] {
  let concluido = false;
  return series.map(s => {
    if (!ehDrop(s)) {
      concluido = s.concluida;
      return s;
    }
    const concluida = concluido && (s.reps ?? 0) >= 1;
    return s.concluida === concluida ? s : { ...s, concluida };
  });
}

/**
 * Carga sugerida do drop: 80% da etapa anterior no múltiplo de 5 mais próximo, sempre abaixo dela
 * (100 → 80 → 65 → 50; 20 → 15; 10 → 5). Etapa anterior vazia ou de até 5 kg: o drop começa vazio.
 */
export function cargaDoDrop(anterior: number | null): number | null {
  if (anterior === null || anterior <= 5) return null;
  let carga = Math.round((anterior * 0.8) / 5) * 5;
  if (carga >= anterior) carga -= 5;
  return carga > 0 ? carga : null;
}

/**
 * Reps sugeridas do drop: 2 a mais que a etapa anterior (6 → 8 → 10), porque a carga cai; a 1ª etapa é a mais pesada
 * e com menos reps (web#59). Anterior vazia, o drop começa vazio.
 */
export function repsDoDrop(anterior: number | null): number | null {
  return anterior === null ? null : anterior + 2;
}

const SUGESTAO = { carga: cargaDoDrop, reps: repsDoDrop };

/**
 * Troca a série `indice` por `nova`. A carga ou as reps que mudaram numa série normal descem para todas as séries
 * normais seguintes ainda não concluídas, mesmo as que já tinham valor (web#67). Em cada bloco alterado, os drops seguem
 * a série (web#63): o drop vazio ou ainda igual à sugestão do valor antigo recebe a sugestão do novo, em cadeia; drop editado fica.
 * Um drop editado desce do mesmo jeito: vai para o drop da mesma posição nos blocos seguintes não concluídos, e os drops
 * depois dele, em cada bloco, seguem em cadeia.
 */
export function editarSerie(series: SerieLocal[], indice: number, nova: SerieLocal): SerieLocal[] {
  const lista = series.map((s, i) => (i === indice ? nova : s));
  const todos = blocos(lista);
  const k = todos.findIndex(b => b.inicio === indice || b.drops.includes(indice));
  if (k === -1) return lista;
  const pos = todos[k].drops.indexOf(indice); // -1: série normal
  for (const campo of ['carga', 'reps'] as const) {
    if (series[indice][campo] === nova[campo]) continue;
    todos.forEach((bloco, j) => {
      if (j < k || (j > k && lista[bloco.inicio].concluida)) return;
      const alvo = pos === -1 ? bloco.inicio : bloco.drops[pos];
      if (alvo === undefined) return;
      lista[alvo] = { ...lista[alvo], [campo]: nova[campo] };
      seguirDrops(lista, bloco.drops.slice(pos + 1), campo, series[alvo][campo], nova[campo]);
    });
  }
  return lista;
}

/** Recalcula em cadeia os drops dados, a partir da etapa antes deles, que foi de `antigoAntes` para `novoAntes`. */
function seguirDrops(lista: SerieLocal[], drops: number[], campo: 'carga' | 'reps', antigoAntes: number | null, novoAntes: number | null): void {
  let antigo = antigoAntes;
  let novo = novoAntes;
  for (const d of drops) {
    const atual = lista[d][campo];
    const valor = atual === null || atual === SUGESTAO[campo](antigo) ? SUGESTAO[campo](novo) : atual;
    lista[d] = { ...lista[d], [campo]: valor };
    antigo = atual;
    novo = valor;
  }
}

/** Ids (da linha do exercício) que levam o 🏆: o recorde vale uma vez por exercício, na primeira linha em que ele aparece. */
export function linhasComRecorde(sessao: SessaoLocal): Set<string> {
  const recordes = sessao.recordes ?? [];
  return new Set(
    sessao.exercicios
      .filter((e, i) => recordes.includes(e.exercicioId) && sessao.exercicios.findIndex(x => x.exercicioId === e.exercicioId) === i)
      .map(e => e.id),
  );
}

/** XP do treino em si (séries e recordes): sequência, conquistas e desafios aparecem à parte em todas as telas. */
export function xpDoTreino(s: { xpGanho?: number; xpStreak?: number; xpConquistas?: number; xpDesafios?: number }): number {
  return (s.xpGanho ?? 0) - (s.xpStreak ?? 0) - (s.xpConquistas ?? 0) - (s.xpDesafios ?? 0);
}

/** Séries (blocos) concluídas: o drop-set conta uma vez. */
export function seriesFeitas(exercicio: ExercicioLocal): number {
  return blocos(exercicio.series).filter(b => exercicio.series[b.inicio].concluida).length;
}

/** Peso corporal (api#43): só reps; sem carga, sem drop-set. */
export function ehPesoCorporal(exercicio: { equipamento: Equipamento }): boolean {
  return exercicio.equipamento === 'PESO_CORPORAL';
}

/** Reps concluídas nos exercícios de peso corporal, que ficam fora do volume (como `repsPesoCorporal` da API). */
export function repsPesoCorporal(sessao: SessaoLocal): number {
  return sessao.exercicios
    .filter(ehPesoCorporal)
    .flatMap(e => e.series)
    .reduce((n, s) => n + (s.concluida ? s.reps ?? 0 : 0), 0);
}

/** Séries (blocos) do exercício: o drop-set conta uma vez. */
export function totalSeries(exercicio: ExercicioLocal): number {
  return blocos(exercicio.series).length;
}

/**
 * Onde o treino deve abrir: o exercício `salvo` (a última posição da tela) se ainda tem série por fazer; senão o próximo
 * com série por fazer, contando do salvo (e dando a volta); sem nada pendente, o salvo; sem salvo, o primeiro pendente.
 */
export function exercicioEmAndamento(exercicios: readonly ExercicioLocal[], salvo: number | null): number {
  const n = exercicios.length;
  if (n === 0) return 0;
  const inicio = salvo !== null && salvo >= 0 && salvo < n ? salvo : 0;
  const pendente = (e: ExercicioLocal) => seriesFeitas(e) < totalSeries(e);
  for (let k = 0; k < n; k++) {
    const i = (inicio + k) % n;
    if (pendente(exercicios[i])) return i;
  }
  return inicio;
}

/** Volume (kg × reps) das séries concluídas, drops inclusos; peso corporal fica fora, como na API. */
export function volumeTotal(sessao: SessaoLocal): number {
  return sessao.exercicios
    .filter(e => !ehPesoCorporal(e))
    .flatMap(e => e.series)
    .reduce((v, s) => v + (s.concluida ? (s.carga ?? 0) * (s.reps ?? 0) : 0), 0);
}

/**
 * Novo alvo pela dupla progressão, igual a `domain/Alvos` da API, que o grava no plano ao concluir: todas as séries no
 * máximo da faixa com o alvo ou mais sobem ao próximo múltiplo de 5 acima da menor carga; todas acima do alvo com o
 * mínimo viram a menor carga arredondada para cima ao múltiplo de 5. Null quando não muda (ou sem alvo, ou peso corporal).
 */
export function novoAlvo(ex: ExercicioLocal): number | null {
  if (ex.metaCarga === null || ehPesoCorporal(ex)) return null;
  const feitas = ex.series.filter(s => !ehDrop(s) && s.concluida);
  if (feitas.length < ex.metaSeries) return null;
  return proximoAlvo(ex.metaCarga, ex.metaRepsMin, ex.metaRepsMax, feitas);
}

/** O passo da dupla progressão sobre as séries normais concluídas; null quando o alvo não muda. */
export function proximoAlvo(alvo: number, repsMin: number, repsMax: number, feitas: readonly { reps: number | null; carga: number | null }[]): number | null {
  if (feitas.length === 0 || feitas.some(s => s.carga === null || s.reps === null)) return null;
  const menor = Math.min(...feitas.map(s => s.carga!));
  const reps = Math.min(...feitas.map(s => s.reps!));
  let novo: number | null = null;
  if (menor >= alvo && reps >= repsMax) novo = (Math.floor(menor / 5) + 1) * 5;
  else if (menor > alvo && reps >= repsMin) novo = Math.ceil(menor / 5) * 5;
  return novo !== null && novo > alvo ? novo : null;
}
