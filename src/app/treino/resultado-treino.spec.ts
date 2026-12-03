import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { PlanosApi } from '../core/api';
import { MudancasDoPlano } from '../core/plano-da-sessao';
import { Gamificacao, SessaoLocal } from '../core/modelos';
import { ResultadoDados, ResultadoTreino } from './resultado-treino';

const gamificacao = (over: Partial<Gamificacao>): Gamificacao => ({
  xpTotal: 250, nivel: 1, xpInicioDoNivel: 0, xpProximoNivel: 283, streakAtual: 2, melhorStreak: 2,
  treinos: 2, recordes: 0, treinouHoje: true,
  conquistas: [{ codigo: 'PRIMEIRO_TREINO', nome: 'Primeiro treino', descricao: '', conquistada: true, familia: 'Constância', faixa: 1, progresso: 1, meta: 1 }],
  ...over,
});

const sessao = (over: Partial<SessaoLocal>): SessaoLocal => ({
  id: 's', planoId: null, planoNome: 'ABC', diaNome: 'Push', diaOrdem: 0, estado: 'CONCLUIDA',
  iniciadaEm: '', finalizadaEm: '', atualizadoEm: '',
  exercicios: [{
    id: 'e', exercicioId: 'x1', nome: 'Supino reto', grupoMuscular: 'PEITO', equipamento: 'BARRA',
    metaSeries: 3, metaRepsMin: 8, metaRepsMax: 12, metaCarga: 60, metaDescansoSegundos: null,
    series: [8, 8, 8].map((reps, i) => ({ id: `r${i}`, reps, carga: 70, concluida: true })),
  }],
  ...over,
});

const comXpPorExercicio = (s: SessaoLocal, xp: number): SessaoLocal => {
  s.exercicios[0].xp = xp;
  return s;
};

let respostaPlano: () => Observable<unknown> = () => of({});
const atualizarPlano = vi.fn(() => respostaPlano());
let fixtureAtual: { detectChanges(): void } | null = null;

function abrir(dados: ResultadoDados): HTMLElement {
  atualizarPlano.mockClear();
  TestBed.configureTestingModule({
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: dados },
      { provide: MatDialogRef, useValue: { close: () => {} } },
      { provide: PlanosApi, useValue: { atualizar: atualizarPlano } },
    ],
  });
  const fixture = TestBed.createComponent(ResultadoTreino);
  fixture.detectChanges();
  fixtureAtual = fixture;
  return fixture.nativeElement as HTMLElement;
}

describe('ResultadoTreino', () => {
  it('mostra o XP com o detalhe, o nível novo, o recorde e a conquista nova', () => {
    const el = abrir({
      sessao: comXpPorExercicio(sessao({
        xpGanho: 115, xpSeries: 65, xpRecordes: 25, xpConquistas: 25, recordes: ['x1'],
        conquistas: [{ codigo: 'PRIMEIRO_RECORDE', nome: 'Primeiro recorde', xp: 25 }],
      }), 65),
      antes: gamificacao({ xpTotal: 250, nivel: 1 }),
      depois: gamificacao({
        xpTotal: 340, nivel: 2, xpInicioDoNivel: 283, xpProximoNivel: 520,
        conquistas: [
          { codigo: 'PRIMEIRO_TREINO', nome: 'Primeiro treino', descricao: '', conquistada: true, familia: 'Constância', faixa: 1, progresso: 1, meta: 1 },
          { codigo: 'PRIMEIRO_RECORDE', nome: 'Primeiro recorde', descricao: '', conquistada: true, familia: 'Constância', faixa: 1, progresso: 1, meta: 1 },
        ],
      }),
    });
    const texto = el.textContent ?? '';

    expect(el.querySelector('.grande')?.textContent).toContain('+115 XP'); // o total, com as conquistas
    expect(texto).toContain('Conquistas');
    expect(texto).toContain('+65');
    expect(texto).toContain('+25');
    expect(texto).toContain('Subiu para o nível 2!');
    expect(texto).toContain('faltam 180 XP para o nível 3');
    expect(texto).toContain('Supino reto');
    expect(texto).toContain('Primeiro recorde');
    expect(texto).not.toContain('Nova conquista Primeiro treino');
    expect(texto).toContain('3/3 · 65 XP'); // XP do exercício, em vez da melhor carga
    expect(texto).toContain('🏆');
    expect(texto).not.toContain('melhor');
  });

  it('sem o nível de antes não anuncia que subiu', () => {
    const el = abrir({ sessao: sessao({ xpGanho: 0 }), antes: null, depois: gamificacao({ nivel: 3 }) });
    expect(el.textContent).not.toContain('Subiu');
  });

  it('sem recorde não mostra o troféu', () => {
    const el = abrir({ sessao: comXpPorExercicio(sessao({ xpGanho: 36, xpSeries: 36, recordes: [] }), 36), antes: null, depois: gamificacao({}) });
    expect(el.textContent).toContain('3/3 · 36 XP');
    expect(el.textContent).not.toContain('🏆');
  });

  it('o total em destaque e, no detalhe, as séries e a sequência que somam esse total', () => {
    const el = abrir({
      sessao: comXpPorExercicio(sessao({ xpGanho: 51, xpSeries: 36, xpStreak: 15, recordes: [] }), 36),
      antes: null,
      depois: gamificacao({ streakAtual: 4 }),
    });
    const texto = el.textContent ?? '';

    expect(el.querySelector('.grande')?.textContent).toContain('+51 XP');
    expect(el.querySelector('.detalhe')?.textContent).toContain('Séries (3)+36');
    expect(el.querySelector('.detalhe')?.textContent).toContain('Sequência (4 dias)+15');
    expect(texto).not.toContain('Total');
    expect(el.querySelector('.metricas dd')?.textContent).toBe('36');
  });

  it('lista as conquistas que a API creditou, com o XP de cada uma, e a linha de conquistas no detalhe', () => {
    const el = abrir({
      sessao: comXpPorExercicio(sessao({
        xpGanho: 100, xpSeries: 0, xpConquistas: 100, recordes: [],
        conquistas: [
          { codigo: 'PRIMEIRO_TREINO', nome: 'Primeiro treino', xp: 25 },
          { codigo: 'TREINOS_10', nome: 'Constância', xp: 50 },
          { codigo: 'STREAK_7', nome: 'Uma semana de fogo', xp: 25 },
        ],
      }), 0),
      antes: null, // sem o "antes" a lista ainda aparece: ela vem da API
      depois: gamificacao({}),
    });
    const texto = el.textContent ?? '';
    expect(texto).toContain('Novas conquistas');
    expect(texto).toContain('Constância');
    expect(texto).toContain('+50 XP');
    expect(texto).toContain('Uma semana de fogo');
    expect(texto).toContain('Conquistas');
    expect(el.querySelector('.grande')?.textContent).toContain('+100 XP');
    expect(el.querySelector('.sem-xp')).not.toBeNull(); // sem XP das séries: explica o motivo
  });

  it('mostra os desafios cumpridos com o XP e a linha de desafios, à parte do XP do treino', () => {
    const el = abrir({
      sessao: comXpPorExercicio(sessao({
        xpGanho: 106, xpSeries: 36, xpDesafios: 70, recordes: [],
        desafios: [
          { codigo: 'TRES_TREINOS', nome: '3 treinos na semana', xp: 50 },
          { codigo: 'DOIS_DIAS_SEGUIDOS', nome: 'Treinar 2 dias seguidos', xp: 20 },
        ],
      }), 36),
      antes: null,
      depois: gamificacao({}),
    });
    const texto = el.textContent ?? '';
    expect(el.querySelector('.grande')?.textContent).toContain('+106 XP');
    expect(el.querySelector('.detalhe')?.textContent).toContain('Desafios+70');
    expect(texto).toContain('Desafios cumpridos');
    expect(texto).toContain('3 treinos na semana');
    expect(texto).toContain('+50 XP');
  });

  it('avisa o título novo quando o treino muda a faixa de nível, e só nesse caso', () => {
    const comXp = () => comXpPorExercicio(sessao({ xpGanho: 36, xpSeries: 36, recordes: [] }), 36);
    const mudou = abrir({ sessao: comXp(), antes: gamificacao({ nivel: 4, titulo: 'Iniciante' }), depois: gamificacao({ nivel: 5, titulo: 'Dedicado' }) });
    expect(mudou.textContent).toContain('Novo título: Dedicado');

    TestBed.resetTestingModule();
    const igual = abrir({ sessao: comXp(), antes: gamificacao({ nivel: 6, titulo: 'Dedicado' }), depois: gamificacao({ nivel: 7, titulo: 'Dedicado' }) });
    expect(igual.textContent).not.toContain('Novo título');
  });

  it('sem bônus não mostra sequência nem total à parte', () => {
    const el = abrir({ sessao: comXpPorExercicio(sessao({ xpGanho: 36, xpSeries: 36, recordes: [] }), 36), antes: null, depois: gamificacao({}) });
    expect(el.querySelector('.grande')?.textContent).toContain('+36 XP');
    expect(el.textContent).not.toContain('bônus');
    expect(el.textContent).not.toContain('Total');
  });

  it('explica por que não rendeu XP: poucas séries ou já treinou no dia', () => {
    const poucas = sessao({ xpGanho: 0 });
    poucas.exercicios[0].series = poucas.exercicios[0].series.slice(0, 2);
    expect(abrir({ sessao: poucas, antes: null, depois: gamificacao({}) }).textContent)
      .toContain('menos de 3 séries');

    TestBed.resetTestingModule();
    expect(abrir({ sessao: sessao({ xpGanho: 0 }), antes: null, depois: gamificacao({}) }).textContent)
      .toContain('Só o primeiro treino do dia rende XP.');
  });

  describe('mudanças no plano', () => {
    const mudancas: MudancasDoPlano = {
      mudancas: [
        { icone: 'sync_alt', texto: 'Supino reto → Supino inclinado' },
        { icone: 'add', texto: 'Remada: 3 → 4 séries' },
      ],
      plano: { nome: 'ABC', objetivo: 'HIPERTROFIA', dias: [] },
    };
    const comMudancas = (): ResultadoDados => ({ sessao: sessao({ planoId: 'p1' }), antes: null, depois: null, mudancas });
    const botao = (el: HTMLElement, texto: string) =>
      [...el.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent!.includes(texto))!;
    const clicar = (el: HTMLElement, texto: string) => {
      botao(el, texto).click();
      fixtureAtual!.detectChanges();
    };

    beforeEach(() => {
      localStorage.clear();
      respostaPlano = () => of({});
    });

    it('sem mudanças, não mostra o card', () => {
      const el = abrir({ sessao: sessao({ planoId: 'p1' }), antes: null, depois: null, mudancas: null });
      expect(el.textContent).not.toContain('Mudanças no plano');
    });

    it('desligado: pergunta com a lista; "Salvar no plano" grava e mostra a linha', () => {
      const el = abrir(comMudancas());
      expect(el.textContent).toContain('Levar para o dia Push do plano?');
      expect(el.textContent).toContain('Supino reto → Supino inclinado');
      expect(atualizarPlano).not.toHaveBeenCalled();
      clicar(el, 'Salvar no plano');
      expect(atualizarPlano).toHaveBeenCalledWith('p1', mudancas.plano);
      expect(el.textContent).toContain('Plano atualizado: Supino reto → Supino inclinado; Remada: 3 → 4 séries.');
      expect(el.textContent).not.toContain('Agora não');
    });

    it('"Agora não" esconde o card sem gravar', () => {
      const el = abrir(comMudancas());
      clicar(el, 'Agora não');
      expect(el.textContent).not.toContain('Mudanças no plano');
      expect(atualizarPlano).not.toHaveBeenCalled();
    });

    it('ligado: aplica ao abrir e só mostra a linha', () => {
      localStorage.setItem('trainingapp.salvarNoPlano', 'ligado');
      const el = abrir(comMudancas());
      expect(atualizarPlano).toHaveBeenCalledWith('p1', mudancas.plano);
      expect(el.textContent).toContain('Plano atualizado:');
      expect(el.querySelector('.mudancas')).toBeNull();
    });

    it('se a gravação falha, mostra o erro e deixa tentar de novo', () => {
      respostaPlano = () => throwError(() => new Error('sem rede'));
      localStorage.setItem('trainingapp.salvarNoPlano', 'ligado');
      const el = abrir(comMudancas());
      expect(el.textContent).toContain('Não foi possível atualizar o plano');
      respostaPlano = () => of({});
      clicar(el, 'Tentar de novo');
      expect(atualizarPlano).toHaveBeenCalledTimes(2);
      expect(el.textContent).toContain('Plano atualizado:');
    });
  });
});

describe('ResultadoTreino: peso corporal', () => {
  it('mostra o total de reps de peso corporal só quando o treino teve algum', () => {
    const barra = {
      id: 'b', exercicioId: 'x2', nome: 'Barra fixa', grupoMuscular: 'COSTAS' as const, equipamento: 'PESO_CORPORAL' as const,
      metaSeries: 2, metaRepsMin: 8, metaRepsMax: 12, metaCarga: null, metaDescansoSegundos: null,
      series: [
        { id: 'b1', reps: 10, carga: null, concluida: true },
        { id: 'b2', reps: 7, carga: null, concluida: true },
        { id: 'b3', reps: 9, carga: null, concluida: false },
      ],
    };
    const com = abrir({ sessao: sessao({ exercicios: [...sessao({}).exercicios, barra] }), antes: null, depois: null });
    expect(com.querySelector('.metricas')?.textContent).toContain('17reps (peso corporal)');
    TestBed.resetTestingModule();
    const sem = abrir({ sessao: sessao({}), antes: null, depois: null });
    expect(sem.textContent).not.toContain('peso corporal');
  });

  it('acende os grupos treinados e anuncia o nível do grupo e o selo novos', () => {
    const el = abrir({
      sessao: sessao({}), antes: null, depois: null,
      maestria: {
        grupos: [{ grupo: 'PEITO', series: 30, nivel: 2, seriesInicioNivel: 29, seriesProximoNivel: 52, diasSemTreino: 0 }],
        exercicios: [{ exercicioId: 'x1', nome: 'Supino reto', grupo: 'PEITO', series: 12, selo: 'BRONZE', seriesProximoSelo: 50 }],
      },
    });
    expect(el.querySelector('.chip.grupo')!.textContent).toContain('Peito');
    expect(el.textContent).toContain('Peito subiu para o nível 2');
    expect(el.textContent).toContain('Supino reto: selo Bronze');
  });

  it('sem a maestria, não mostra os grupos', () => {
    expect(abrir({ sessao: sessao({}), antes: null, depois: null, maestria: null }).textContent).not.toContain('Grupos treinados');
  });
});
