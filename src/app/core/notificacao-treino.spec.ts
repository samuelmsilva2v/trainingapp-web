import { ExercicioLocal, SessaoLocal } from './modelos';
import { conteudoDaNotificacao } from './notificacao-treino';

const exercicio = (nome: string, feitas: boolean[]): ExercicioLocal => ({
  id: nome, exercicioId: nome, nome, grupoMuscular: 'PEITO', equipamento: 'BARRA',
  metaSeries: feitas.length, metaRepsMin: 8, metaRepsMax: 12, metaCarga: null, metaDescansoSegundos: 60,
  series: feitas.map((concluida, i) => ({ id: `${nome}${i}`, reps: 10, carga: 40, concluida })),
});

const sessao = (exercicios: ExercicioLocal[], estado: SessaoLocal['estado'] = 'EM_ANDAMENTO'): SessaoLocal => ({
  id: 's', planoId: null, planoNome: 'Plano', diaNome: 'A - Peito', diaOrdem: 0, estado,
  iniciadaEm: '2026-11-28T18:00:00.000Z', finalizadaEm: null, atualizadoEm: '2026-11-28T18:00:00.000Z', exercicios,
});

describe('conteudoDaNotificacao', () => {
  const agora = Date.parse('2026-11-28T18:30:00.000Z');

  it('"Treino em andamento" com o cronômetro desde o início da sessão e o nome do treino embaixo', () => {
    const s = sessao([exercicio('Supino', [true]), exercicio('Crucifixo', [true, false])]);
    expect(conteudoDaNotificacao(s, { indice: 0, descanso: null }, agora)).toEqual({
      titulo: 'Treino em andamento',
      texto: 'A - Peito',
      inicio: Date.parse('2026-11-28T18:00:00.000Z'),
    });
  });

  it('no descanso conta para trás; descanso vencido não', () => {
    const s = sessao([exercicio('Supino', [true, false])]);
    const descanso = { fim: agora + 60_000, total: 90, texto: 'Supino, série 1' };
    expect(conteudoDaNotificacao(s, { indice: 0, descanso }, agora)).toMatchObject({
      fimDescanso: agora + 60_000,
      tituloDescanso: 'Descanso',
    });
    expect(conteudoDaNotificacao(s, { indice: 0, descanso: { ...descanso, fim: agora - 1 } }, agora)?.fimDescanso).toBeUndefined();
  });

  it('treino completo pede para finalizar; encerrado ou sem sessão não tem notificação', () => {
    const feito = sessao([exercicio('Supino', [true])]);
    expect(conteudoDaNotificacao(feito, null, agora)?.titulo).toBe('Treino completo · toque para finalizar');
    expect(conteudoDaNotificacao(sessao([exercicio('Supino', [true])], 'CONCLUIDA'), null, agora)).toBeNull();
    expect(conteudoDaNotificacao(null, null, agora)).toBeNull();
  });
});
