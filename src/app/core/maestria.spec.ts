import { ExercicioLocal, GrupoMuscular, SessaoLocal } from './modelos';
import {
  MaestriaGrupo, diasDoFiltro, faixaVolume, formatarSeries, frequencia, gruposTreinados, maisEsquecido, textoDias, textoDiasDoGrupo,
  textoDoCartao, textoPorSemana, volumePorGrupo,
} from './maestria';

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

  it('grupos treinados: alvo e auxiliar de 0,5 com série feita, na ordem do treino', () => {
    const supino = { ...exercicio('supino', 'PEITO', [true, true]), secundarios: [{ grupo: 'TRICEPS' as const, peso: 0.5 }] };
    const rosca = { ...exercicio('rosca', 'BICEPS', [true]), secundarios: [{ grupo: 'ANTEBRACO' as const, peso: 0.25 }] };
    const panturrilha = exercicio('panturrilha', 'PANTURRILHA', [false]);
    expect(gruposTreinados(sessao([supino, rosca, panturrilha]))).toEqual(['PEITO', 'TRICEPS', 'BICEPS']);
  });

  it('volume por grupo: séries do período, o auxiliar com o peso; exercício fora do período não conta', () => {
    const no = (series: number) => ({ series, cargaMaxima: 40, ultimaCarga: 40, repsMaximas: 10, ultimasReps: 10, ultimoTreino: '2026-12-14', pesoCorporal: false });
    const ex = (exercicioId: string, g: GrupoMuscular, periodo: ReturnType<typeof no> | null, secundarios: { grupo: GrupoMuscular; peso: number }[] = []) =>
      ({ exercicioId, nome: exercicioId, grupo: g, secundarios, series: 99, selo: null, seriesProximoSelo: null, periodo });
    const v = volumePorGrupo([
      ex('supino', 'PEITO', no(8), [{ grupo: 'TRICEPS', peso: 0.5 }, { grupo: 'OMBROS', peso: 0.25 }]),
      ex('triceps', 'TRICEPS', no(3)),
      ex('crucifixo', 'PEITO', null),
    ]);
    expect(Object.fromEntries(v)).toEqual({ PEITO: 8, TRICEPS: 7, OMBROS: 2 });
  });

  it('faixa do volume por semana: menos de 5, 5 a 9, 10 a 20, mais de 20; zero é sem séries', () => {
    expect([0, 0.25, 4.9, 5, 9.9, 10, 20, 20.5].map(faixaVolume)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
  });

  it('dias do período contam as duas pontas; todo o histórico não tem tamanho', () => {
    expect(diasDoFiltro({ tipo: 'tudo' })).toBeNull();
    expect(diasDoFiltro({ tipo: 'dias', dias: 30 })).toBe(30);
    expect(diasDoFiltro({ tipo: 'intervalo', de: '2026-12-01', ate: '2026-12-14' })).toBe(14);
  });

  it('grupo só com auxiliar de 0,25 tem séries mas não conta como treinado: não é "nunca treinado"', () => {
    expect(textoDiasDoGrupo({ series: 2.5, diasSemTreino: null })).toBe('Só como auxiliar leve');
    expect(textoDiasDoGrupo({ series: 0, diasSemTreino: null })).toBe('Nunca treinado');
    expect(textoDiasDoGrupo({ series: 9, diasSemTreino: 3 })).toBe('3 dias sem treinar');
  });

  it('formata séries fracionadas com até duas casas e vírgula', () => {
    expect([36.5, 28.75, 10].map(formatarSeries)).toEqual(['36,5', '28,75', '10']);
    expect([1, 1.5, 12].map(textoPorSemana)).toEqual(['1 série por semana', '1,5 séries por semana', '12 séries por semana']);
  });
});
