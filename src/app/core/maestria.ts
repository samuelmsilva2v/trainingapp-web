import { GrupoMuscular, Secundario, SessaoLocal } from './modelos';
import { rotuloGrupo } from './rotulos';
import { seriesFeitas } from './series';
import { formatarKg } from './formatos';
import { hojeIso } from './peso';

/**
 * Dados da visão Corpo (api#53, web#84): séries por grupo e por exercício e dias sem treino. A API ainda manda nível e
 * selo da antiga maestria, que saiu do app em 2026-12-15 (o Corpo virou relatório: Frequência e Volume).
 */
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
  /** Séries e cargas no período pedido (todo o histórico sem filtro); null: não foi feito nele. */
  periodo?: NoPeriodo | null;
}

export interface NoPeriodo {
  series: number;
  /** null no peso corporal. */
  cargaMaxima: number | null;
  /** Maior carga do último treino do período; null no peso corporal. */
  ultimaCarga: number | null;
  repsMaximas: number | null;
  ultimasReps: number | null;
  /** yyyy-mm-dd */
  ultimoTreino: string;
  pesoCorporal: boolean;
}

export interface Maestria {
  grupos: MaestriaGrupo[];
  exercicios: MaestriaExercicio[];
}

const SERIES = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
/** Séries fracionadas (peso 0,25 dá 28,75): até duas casas, com vírgula. */
export const formatarSeries = (series: number) => SERIES.format(series);
/** "1 série por semana", "12,5 séries por semana". */
export const textoPorSemana = (series: number) => `${SERIES.format(series)} ${series === 1 ? 'série' : 'séries'} por semana`;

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

/**
 * Modo Volume: séries por semana do grupo no período (alvo vale 1, auxiliar o peso), nas faixas de dose-resposta da
 * hipertrofia (Schoenfeld 2017: menos de 5, 5 a 9, 10 ou mais; 10 a 20 é a recomendação usual). 0 = sem séries.
 */
export type FaixaVolume = 0 | 1 | 2 | 3 | 4;

export function faixaVolume(porSemana: number): FaixaVolume {
  if (porSemana <= 0) return 0;
  if (porSemana < 5) return 1;
  if (porSemana < 10) return 2;
  return porSemana <= 20 ? 3 : 4;
}

/** Séries do grupo no período, pesadas: 1 por série como alvo, o peso (0,5 ou 0,25) como auxiliar. */
export function volumePorGrupo(exercicios: MaestriaExercicio[]): Map<GrupoMuscular, number> {
  const volume = new Map<GrupoMuscular, number>();
  for (const e of exercicios) {
    const n = e.periodo?.series ?? 0;
    if (!n) continue;
    for (const p of [{ grupo: e.grupo, peso: 1 }, ...(e.secundarios ?? [])]) volume.set(p.grupo, (volume.get(p.grupo) ?? 0) + n * p.peso);
  }
  return volume;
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

/** Grupos com série concluída neste treino (alvo ou auxiliar de 0,5), na ordem do treino: os chips do resultado. */
export function gruposTreinados(sessao: SessaoLocal): GrupoMuscular[] {
  const treinados = new Set<GrupoMuscular>();
  for (const e of sessao.exercicios) {
    if (!seriesFeitas(e)) continue;
    for (const p of [{ grupo: e.grupoMuscular, peso: 1 }, ...(e.secundarios ?? [])]) if (p.peso >= PESO_FREQUENCIA) treinados.add(p.grupo);
  }
  return [...treinados];
}

/** Filtro da visão Corpo: todo o histórico, os últimos N dias contando hoje, ou um intervalo de dias (yyyy-mm-dd). */
export type FiltroPeriodo = { tipo: 'tudo' } | { tipo: 'dias'; dias: number } | { tipo: 'intervalo'; de: string; ate: string };

/** Limites para a API; null = sem limite. */
export function limitesDoFiltro(f: FiltroPeriodo, hoje: Date): { de: string | null; ate: string | null } {
  if (f.tipo === 'tudo') return { de: null, ate: null };
  if (f.tipo === 'intervalo') return { de: f.de, ate: f.ate };
  const inicio = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - (f.dias - 1));
  return { de: hojeIso(inicio), ate: hojeIso(hoje) };
}

const DIA_MES = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
/** "2026-11-28" → "28/11". */
export const diaMes = (iso: string) => DIA_MES.format(new Date(`${iso}T00:00`));

/** Dias do período contando as duas pontas; null em "todo o histórico", que não tem começo conhecido. */
export function diasDoFiltro(f: FiltroPeriodo): number | null {
  if (f.tipo === 'tudo') return null;
  if (f.tipo === 'dias') return f.dias;
  return Math.round((new Date(`${f.ate}T00:00`).getTime() - new Date(`${f.de}T00:00`).getTime()) / 86_400_000) + 1;
}

export function rotuloDoFiltro(f: FiltroPeriodo): string {
  if (f.tipo === 'tudo') return 'Todo o histórico';
  if (f.tipo === 'dias') return `Últimos ${f.dias} dias`;
  return f.de === f.ate ? `Em ${diaMes(f.de)}` : `De ${diaMes(f.de)} a ${diaMes(f.ate)}`;
}

/** Séries inteiras do grupo como alvo no período (auxiliar não entra). */
export function seriesComoAlvo(exercicios: MaestriaExercicio[], grupo: GrupoMuscular): number {
  return exercicios.reduce((soma, e) => soma + (e.grupo === grupo ? (e.periodo?.series ?? 0) : 0), 0);
}

/** "26 séries · máx. 32 kg · última 28 kg em 28/11"; no peso corporal, em reps. */
export function textoDoPeriodo(p: NoPeriodo): string {
  const series = `${p.series} ${p.series === 1 ? 'série' : 'séries'}`;
  const quando = `em ${diaMes(p.ultimoTreino)}`;
  if (p.pesoCorporal || p.cargaMaxima === null || p.ultimaCarga === null) {
    return p.repsMaximas === null ? `${series} · último ${quando}` : `${series} · máx. ${p.repsMaximas} reps · última ${p.ultimasReps} reps ${quando}`;
  }
  return `${series} · máx. ${formatarKg(p.cargaMaxima)} kg · última ${formatarKg(p.ultimaCarga)} kg ${quando}`;
}
