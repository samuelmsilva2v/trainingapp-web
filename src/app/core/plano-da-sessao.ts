import { ExercicioLocal, ItemPlano, Plano, PlanoRequest, SessaoLocal } from './modelos';
import { blocos, seriesFeitas } from './series';

/** Uma linha da lista "Mudanças no plano". */
export interface Mudanca {
  icone: 'sync_alt' | 'add' | 'remove' | 'trending_down' | 'delete' | 'swap_vert';
  texto: string;
}

export interface MudancasDoPlano {
  mudancas: Mudanca[];
  /** O plano inteiro para o PUT, com o dia do treino atualizado. */
  plano: PlanoRequest;
}

const CHAVE_AUTOMATICO = 'trainingapp.salvarNoPlano';

/** "Salvar mudanças do treino no plano" (Configurações): guardado só no aparelho, desligado por padrão. */
export function salvarNoPlanoLigado(): boolean {
  try {
    return localStorage.getItem(CHAVE_AUTOMATICO) === 'ligado';
  } catch {
    return false;
  }
}

export function salvarSalvarNoPlano(ligado: boolean): void {
  try {
    if (ligado) localStorage.setItem(CHAVE_AUTOMATICO, 'ligado');
    else localStorage.removeItem(CHAVE_AUTOMATICO);
  } catch {
    // sem armazenamento: vale só até fechar o app
  }
}

/**
 * O que mudou na estrutura do dia (troca, número de séries, drop-set, exercício adicionado ou removido, ordem) entre o
 * plano e a sessão concluída, e o plano novo com essas mudanças. Cada exercício da sessão aponta o item do plano de onde
 * veio (`posicaoPlano`; nulo = adicionado no treino). Reps, carga alvo e descanso ficam os do plano (a carga alvo do
 * exercício trocado some: não serve para outro aparelho); o adicionado leva as metas da sessão, sem carga alvo, e só se
 * teve série concluída. Null quando não há o que oferecer: sessão não concluída, sem mudança, ou o plano mudou desde o
 * início do treino (a sessão guarda as metas do plano daquele momento; a troca reescreve as do exercício trocado, por
 * isso um exercício diferente no mesmo item conta como troca). `itensNoInicio`: quantos itens o dia tinha ao começar o
 * treino (guardado no aparelho); os de depois foram postos no plano durante o treino e ficam, no fim do dia.
 */
export function mudancasDoPlano(sessao: SessaoLocal, plano: Plano, itensNoInicio: number | null = null): MudancasDoPlano | null {
  if (sessao.estado !== 'CONCLUIDA' || sessao.planoId !== plano.id) return null;
  const dia = plano.dias[sessao.diaOrdem];
  if (!dia) return null;
  // Sessão de antes da `posicaoPlano` (começou antes do deploy): casa pela posição, como antes, e só com o mesmo tamanho.
  const antiga = sessao.exercicios.every(ex => ex.posicaoPlano === undefined);
  if (antiga && dia.exercicios.length !== sessao.exercicios.length) return null;
  const origem = (ex: ExercicioLocal, i: number) => (antiga ? i : ex.posicaoPlano ?? null);
  if (!sessao.exercicios.every((ex, i) => { const p = origem(ex, i); return p === null || (!!dia.exercicios[p] && mesmoPonto(dia.exercicios[p], ex)); })) return null;

  const mudancas: Mudanca[] = [];
  const doPlano = sessao.exercicios.map(origem).filter((p): p is number => p !== null);
  const itens: ItemPlano[] = [];
  sessao.exercicios.forEach((ex, i) => {
    const p = origem(ex, i);
    if (p === null) {
      if (seriesFeitas(ex) === 0) return;
      const series = blocos(ex.series).length;
      mudancas.push({ icone: 'add', texto: `${ex.nome} adicionado (${series} ${series === 1 ? 'série' : 'séries'})` });
      itens.push({
        exercicioId: ex.exercicioId, exercicioNome: ex.nome, grupoMuscular: ex.grupoMuscular, secundarios: ex.secundarios, equipamento: ex.equipamento, series,
        repsMin: ex.metaRepsMin, repsMax: ex.metaRepsMax, cargaAlvo: null, descansoSegundos: ex.metaDescansoSegundos, drops: dropsDaSessao(ex),
      });
      return;
    }
    const item = dia.exercicios[p];
    const novo = { ...item, drops: item.drops ?? 0 };
    if (ex.exercicioId !== item.exercicioId) {
      mudancas.push({ icone: 'sync_alt', texto: `${item.exercicioNome} → ${ex.nome}` });
      Object.assign(novo, { exercicioId: ex.exercicioId, exercicioNome: ex.nome, cargaAlvo: null });
    }
    const series = blocos(ex.series).length;
    if (series > 0 && series !== item.series) {
      mudancas.push({ icone: series > item.series ? 'add' : 'remove', texto: `${ex.nome}: ${item.series} → ${series} ${series === 1 ? 'série' : 'séries'}` });
      novo.series = series;
    }
    const drops = dropsDaSessao(ex);
    if (drops !== novo.drops) {
      mudancas.push({ icone: 'trending_down', texto: `${ex.nome}: ${textoDrops(novo.drops, drops)}` });
      novo.drops = drops;
      // Drop-set tem reps únicas (as da primeira etapa), como no editor.
      if (drops > 0) novo.repsMax = novo.repsMin;
    }
    itens.push(novo);
  });
  // shortcut: sem `itensNoInicio` (treino retomado em outro aparelho), um item posto no plano durante o treino aparece como removido.
  const novosNoPlano = itensNoInicio ?? dia.exercicios.length;
  dia.exercicios.forEach((item, p) => {
    if (p >= novosNoPlano) itens.push(item);
    else if (!doPlano.includes(p)) mudancas.push({ icone: 'delete', texto: `${item.exercicioNome} removido` });
  });
  if (doPlano.some((p, k) => k > 0 && p < doPlano[k - 1])) {
    // Num dia longo a lista inteira ocupa a tela: os 3 primeiros dão a ideia.
    const nomes = itens.map(it => it.exercicioNome);
    const resto = nomes.length - 3;
    mudancas.push({ icone: 'swap_vert', texto: `Nova ordem: ${nomes.slice(0, 3).join(', ')}${resto > 0 ? ` e mais ${resto}` : ''}` });
  }
  if (mudancas.length === 0) return null;

  return {
    mudancas,
    plano: {
      nome: plano.nome,
      objetivo: plano.objetivo,
      dias: plano.dias.map((d, i) => ({
        nome: d.nome,
        exercicios: (i === sessao.diaOrdem ? itens : d.exercicios).map(it => ({
          exercicioId: it.exercicioId,
          series: it.series,
          repsMin: it.repsMin,
          repsMax: it.repsMax,
          cargaAlvo: it.cargaAlvo,
          descansoSegundos: it.descansoSegundos,
          drops: it.drops ?? 0,
        })),
      })),
    },
  };
}

/** O item do plano ainda é o que a sessão copiou ao começar. Séries e descanso a troca mantém; o resto, só sem troca. */
function mesmoPonto(item: ItemPlano, ex: ExercicioLocal): boolean {
  if (item.series !== ex.metaSeries || item.descansoSegundos !== ex.metaDescansoSegundos) return false;
  if (item.exercicioId !== ex.exercicioId) return true;
  return item.repsMin === ex.metaRepsMin && item.repsMax === ex.metaRepsMax && (item.drops ?? 0) === (ex.metaDrops ?? 0);
}

/** Drops por série: muda só se todas as séries ficaram com o mesmo número; um drop a menos numa série é cansaço. */
function dropsDaSessao(ex: ExercicioLocal): number {
  const porSerie = blocos(ex.series).map(b => b.drops.length);
  const planejado = ex.metaDrops ?? 0;
  return porSerie.length > 0 && porSerie.every(d => d === porSerie[0]) ? porSerie[0] : planejado;
}

function textoDrops(antes: number, depois: number): string {
  if (depois === 0) return 'drop-set desligado';
  if (antes === 0) return `drop-set ligado (${depois + 1} etapas)`;
  return `drop-set de ${antes + 1} → ${depois + 1} etapas`;
}
