import { GrupoMuscular, Secundario, SessaoLocal } from './modelos';
import { rotuloGrupo } from './rotulos';
import { seriesFeitas } from './series';

/** Maestria (api#53, web#84): nível por grupo e selo por exercício, contados em séries concluídas. */
export type Selo = 'BRONZE' | 'PRATA' | 'OURO' | 'PLATINA';

export interface MaestriaGrupo {
  grupo: GrupoMuscular;
  /** Fracionado: 1 por série como alvo, o peso (0,5 ou 0,25) como auxiliar. */
  series: number;
  nivel: number;
  seriesInicioNivel: number;
  seriesProximoNivel: number;
  /** null: nunca treinado. */
  diasSemTreino: number | null;
}

export interface MaestriaExercicio {
  exercicioId: string;
  nome: string;
  grupo: GrupoMuscular;
  secundarios?: Secundario[];
  series: number;
  selo: Selo | null;
  seriesProximoSelo: number | null;
}

export interface Maestria {
  grupos: MaestriaGrupo[];
  exercicios: MaestriaExercicio[];
}

/** Espelho dos limites da API (domain/Maestria). */
export const SELOS: Record<Selo, { series: number; rotulo: string }> = {
  BRONZE: { series: 10, rotulo: 'Bronze' },
  PRATA: { series: 50, rotulo: 'Prata' },
  OURO: { series: 150, rotulo: 'Ouro' },
  PLATINA: { series: 400, rotulo: 'Platina' },
};

const SERIES = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
/** Séries fracionadas (peso 0,25 dá 28,75): até duas casas, com vírgula. */
export const formatarSeries = (series: number) => SERIES.format(series);

/** Auxiliar com esse peso ou mais conta como treinado na frequência (espelho de Maestria.PESO_FREQUENCIA). */
export const PESO_FREQUENCIA = 0.5;

/** Grupos que não existem no desenho do corpo: ficam numa linha embaixo do mapa. */
export const FORA_DO_MAPA: GrupoMuscular[] = ['ABDUTORES', 'CORPO_INTEIRO', 'CARDIO'];

/**
 * Modo Frequência: 0 a 4 dias = ritmo de 2× por semana; 5 a 7 = 1× por semana, o mínimo; 8+ = mais de uma semana
 * (Schoenfeld 2016, ACSM).
 */
export type Frequencia = 'em-dia' | 'minimo' | 'parado' | 'nunca';

export function frequencia(dias: number | null): Frequencia {
  if (dias === null) return 'nunca';
  if (dias <= 4) return 'em-dia';
  return dias <= 7 ? 'minimo' : 'parado';
}

/** Modo Maestria: 0 = nunca treinado; 1 a 4 = tons de lima por faixa fixa de nível (1, 2–3, 4–6, 7+). */
export function intensidade(g: Pick<MaestriaGrupo, 'series' | 'nivel'>): 0 | 1 | 2 | 3 | 4 {
  if (g.series === 0) return 0;
  if (g.nivel >= 7) return 4;
  if (g.nivel >= 4) return 3;
  return g.nivel >= 2 ? 2 : 1;
}

/** Treinado hoje ou ontem: menos de 48 h (ACSM). */
export const emRecuperacao = (dias: number | null) => dias !== null && dias <= 1;
/** Com 4 semanas parado a perda de força já é mensurável (destreino). */
export const DIAS_PERDA_FORCA = 28;
/** O card da Hoje só cobra grupos treinados nesse período: Pescoço e Abdutores não ficam cobrados para sempre. */
export const JANELA_ESQUECIDO = 90;

export function textoDias(dias: number | null): string {
  if (dias === null) return 'Nunca treinado';
  if (dias === 0) return 'Treinado hoje';
  return dias === 1 ? 'Treinado ontem' : `${dias} dias sem treinar`;
}

/**
 * Dias sem treino do grupo; com séries só de auxiliar de 0,25 ele soma no nível, mas ainda não conta como treinado
 * (diasSemTreino nulo): não é "nunca treinado".
 */
export function textoDiasDoGrupo(g: Pick<MaestriaGrupo, 'series' | 'diasSemTreino'>): string {
  return g.diasSemTreino === null && g.series > 0 ? 'Só como auxiliar leve' : textoDias(g.diasSemTreino);
}

/** O grupo parado há mais tempo entre os treinados nos últimos 90 dias (empate: o mais treinado); null sem histórico. */
export function maisEsquecido(grupos: MaestriaGrupo[]): MaestriaGrupo | null {
  return grupos
    .filter(g => g.diasSemTreino !== null && g.diasSemTreino <= JANELA_ESQUECIDO)
    .reduce<MaestriaGrupo | null>(
      (pior, g) => (!pior || g.diasSemTreino! > pior.diasSemTreino! || (g.diasSemTreino === pior.diasSemTreino && g.series > pior.series) ? g : pior),
      null,
    );
}

/**
 * Texto do card da Hoje, nas mesmas faixas do mapa: só chama de esquecido a partir de 8 dias; de 5 a 7 (1× por semana,
 * o mínimo) apenas sugere; até 4, tudo em dia.
 */
export function textoDoCartao(g: MaestriaGrupo): { destaque: string; texto: string } {
  const dias = g.diasSemTreino ?? 0;
  switch (frequencia(dias)) {
    case 'parado':
      return { destaque: `${rotuloGrupo(g.grupo)}: ${dias} dias sem treinar`, texto: 'O grupo mais esquecido.' };
    case 'minimo':
      return { destaque: `${rotuloGrupo(g.grupo)}: ${dias} dias sem treinar`, texto: 'Bom treinar esta semana.' };
    default:
      return { destaque: 'Tudo em dia', texto: 'Nenhum grupo parado há mais de 4 dias.' };
  }
}

export interface Subidas {
  /** Grupos com série concluída neste treino (alvo ou auxiliar de 0,5), na ordem do treino. */
  treinados: GrupoMuscular[];
  niveis: { grupo: GrupoMuscular; nivel: number }[];
  selos: { nome: string; selo: Selo }[];
}

/**
 * O que este treino mudou na maestria. {@code depois} já inclui o treino (a API respondeu ao concluir), então o
 * "antes" é ele menos as séries do treino: subiu se esse antes fica abaixo do início do nível (ou do selo) atual.
 */
export function subidas(sessao: SessaoLocal, depois: Maestria): Subidas {
  const porGrupo = new Map<GrupoMuscular, number>();
  const porExercicio = new Map<string, number>();
  const treinados = new Set<GrupoMuscular>();
  for (const e of sessao.exercicios) {
    const n = seriesFeitas(e);
    if (!n) continue;
    for (const p of [{ grupo: e.grupoMuscular, peso: 1 }, ...(e.secundarios ?? [])]) {
      porGrupo.set(p.grupo, (porGrupo.get(p.grupo) ?? 0) + n * p.peso);
      if (p.peso >= PESO_FREQUENCIA) treinados.add(p.grupo);
    }
    porExercicio.set(e.exercicioId, (porExercicio.get(e.exercicioId) ?? 0) + n);
  }
  return {
    treinados: [...treinados],
    niveis: depois.grupos
      .filter(g => g.nivel > 1 && porGrupo.has(g.grupo) && g.series - porGrupo.get(g.grupo)! < g.seriesInicioNivel)
      .map(g => ({ grupo: g.grupo, nivel: g.nivel })),
    selos: depois.exercicios
      .filter(e => e.selo && porExercicio.has(e.exercicioId) && e.series - porExercicio.get(e.exercicioId)! < SELOS[e.selo].series)
      .map(e => ({ nome: e.nome, selo: e.selo! })),
  };
}
