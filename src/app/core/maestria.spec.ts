import { ExercicioLocal, GrupoMuscular, SessaoLocal } from './modelos';
import { Maestria, MaestriaGrupo, formatarSeries, frequencia, intensidade, maisEsquecido, subidas, textoDias, textoDiasDoGrupo, textoDoCartao } from './maestria';

const grupo = (g: GrupoMuscular, series: number, dias: number | null, nivel = 1, inicio = 0): MaestriaGrupo => ({
  grupo: g, series, nivel, seriesInicioNivel: inicio, seriesProximoNivel: 0, diasSemTreino: dias,
});

const exercicio = (exercicioId: string, g: GrupoMuscular, feitas: boolean[]): ExercicioLocal => ({
  id: exercicioId + feitas.length, exercicioId, nome: exercicioId, grupoMuscular: g, equipamento: 'BARRA',
  metaSeries: feitas.length, metaRepsMin: 8, metaRepsMax: 12, metaCarga: null, metaDescansoSegundos: 60,
  series: feitas.map((concluida, i) => ({ id: `${exercicioId}${i}`, reps: 10, carga: 40, concluida })),
});

const sessao = (exercicios: ExercicioLocal[]): SessaoLocal => ({
  id: 's', planoId: null, planoNome: 'Plano', diaNome: 'A', diaOrdem: 0, estado: 'CONCLUIDA',
  iniciadaEm: '', finalizadaEm: '', atualizadoEm: '', exercicios,
});

describe('maestria', () => {
  it('frequência: 0 a 4 dias em dia, 5 a 7 no mínimo, 8+ parado, nulo nunca', () => {
    expect([0, 4, 5, 7, 8, null].map(frequencia)).toEqual(['em-dia', 'em-dia', 'minimo', 'minimo', 'parado', 'nunca']);
  });

  it('intensidade por faixa fixa de nível; sem séries é zero', () => {
    expect(intensidade({ series: 0, nivel: 1 })).toBe(0);
    expect([1, 2, 3, 4, 6, 7, 20].map(nivel => intensidade({ series: 1, nivel }))).toEqual([1, 2, 2, 3, 3, 4, 4]);
  });

  it('texto dos dias', () => {
    expect([null, 0, 1, 23].map(textoDias)).toEqual(['Nunca treinado', 'Treinado hoje', 'Treinado ontem', '23 dias sem treinar']);
  });

  it('mais esquecido só entre os treinados nos últimos 90 dias; empate vai para o mais treinado', () => {
    expect(maisEsquecido([grupo('PESCOCO', 3, 200), grupo('PANTURRILHA', 9, null)])).toBeNull();
    expect(maisEsquecido([grupo('PEITO', 40, 2), grupo('PESCOCO', 3, 200), grupo('PANTURRILHA', 9, 23)])?.grupo).toBe('PANTURRILHA');
    expect(maisEsquecido([grupo('BICEPS', 5, 10), grupo('COSTAS', 50, 10)])?.grupo).toBe('COSTAS');
  });

  it('card da Hoje: esquecido só com 8+ dias; de 5 a 7 sugere; até 4, tudo em dia', () => {
    expect(textoDoCartao(grupo('PANTURRILHA', 9, 23))).toEqual({ destaque: 'Panturrilha: 23 dias sem treinar', texto: 'O grupo mais esquecido.' });
    expect(textoDoCartao(grupo('OMBROS', 9, 5))).toEqual({ destaque: 'Ombros: 5 dias sem treinar', texto: 'Bom treinar esta semana.' });
    expect(textoDoCartao(grupo('PEITO', 9, 4)).destaque).toBe('Tudo em dia');
  });

  it('subidas: compara o depois menos as séries do treino com o início do nível e do selo', () => {
    const s = sessao([
      exercicio('supino', 'PEITO', [true, true, true]),
      exercicio('rosca', 'BICEPS', [true, true]),
      exercicio('panturrilha', 'PANTURRILHA', [false]),
    ]);
    const depois: Maestria = {
      grupos: [grupo('PEITO', 30, 0, 2, 29), grupo('BICEPS', 60, 0, 3, 52), grupo('PANTURRILHA', 40, 9, 2, 29)],
      exercicios: [
        { exercicioId: 'supino', nome: 'Supino', grupo: 'PEITO', series: 11, selo: 'BRONZE', seriesProximoSelo: 50 },
        { exercicioId: 'rosca', nome: 'Rosca', grupo: 'BICEPS', series: 60, selo: 'PRATA', seriesProximoSelo: 150 },
      ],
    };
    expect(subidas(s, depois)).toEqual({
      treinados: ['PEITO', 'BICEPS'],
      niveis: [{ grupo: 'PEITO', nivel: 2 }],
      selos: [{ nome: 'Supino', selo: 'BRONZE' }],
    });
  });

  it('subidas: o auxiliar soma as séries com o peso e só conta como treinado com 0,5', () => {
    const supino = { ...exercicio('supino', 'PEITO', [true, true, true, true]), secundarios: [{ grupo: 'TRICEPS' as const, peso: 0.5 }] };
    const rosca = { ...exercicio('rosca', 'BICEPS', [true, true]), secundarios: [{ grupo: 'ANTEBRACO' as const, peso: 0.25 }] };
    // Tríceps: 30 depois, 2 deste treino (4 × 0,5); antes 28 < 29 = subiu para o 2. Antebraço: 0,5 deste treino.
    const depois: Maestria = {
      grupos: [grupo('PEITO', 10, 0), grupo('TRICEPS', 30, 0, 2, 29), grupo('BICEPS', 5, 0), grupo('ANTEBRACO', 29.25, null, 2, 29)],
      exercicios: [],
    };
    expect(subidas(sessao([supino, rosca]), depois)).toEqual({
      treinados: ['PEITO', 'TRICEPS', 'BICEPS'],
      niveis: [{ grupo: 'TRICEPS', nivel: 2 }, { grupo: 'ANTEBRACO', nivel: 2 }],
      selos: [],
    });
  });

  it('grupo só com auxiliar de 0,25 tem séries mas não conta como treinado: não é "nunca treinado"', () => {
    expect(textoDiasDoGrupo({ series: 2.5, diasSemTreino: null })).toBe('Só como auxiliar leve');
    expect(textoDiasDoGrupo({ series: 0, diasSemTreino: null })).toBe('Nunca treinado');
    expect(textoDiasDoGrupo({ series: 9, diasSemTreino: 3 })).toBe('3 dias sem treinar');
  });

  it('formata séries fracionadas com até duas casas e vírgula', () => {
    expect([36.5, 28.75, 10].map(formatarSeries)).toEqual(['36,5', '28,75', '10']);
  });
});
