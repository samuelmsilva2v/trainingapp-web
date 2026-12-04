import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogState } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { IntegracaoAndroid } from '../core/android';
import { SessoesApi } from '../core/api';
import { Anterior, Gamificacao, SerieLocal, SessaoLocal } from '../core/modelos';
import { GamificacaoStore } from '../core/gamificacao-store';
import { nivelDoXp } from '../core/xp-ao-vivo';
import { xpDoNivel } from '../core/tema';
import { TreinoStore } from '../core/treino-store';
import { Treino } from './treino';

const sessao = (imagens?: string[]): SessaoLocal => ({
  id: 's1',
  planoId: null,
  planoNome: 'Plano',
  diaNome: 'A',
  diaOrdem: 0,
  estado: 'EM_ANDAMENTO',
  iniciadaEm: new Date().toISOString(),
  finalizadaEm: null,
  atualizadoEm: new Date().toISOString(),
  exercicios: [
    {
      id: 'e1',
      exercicioId: 'x1',
      nome: 'Supino',
      grupoMuscular: 'PEITO',
      equipamento: 'BARRA',
      imagens,
      metaSeries: 1,
      metaRepsMin: 8,
      metaRepsMax: 10,
      metaCarga: null,
      metaDescansoSegundos: null,
      series: [{ id: 'r1', reps: 8, carga: 60, concluida: false }],
    },
  ],
});

describe('Treino: fotos do exercício', () => {
  let fixture: ComponentFixture<Treino>;

  function abrir(imagens?: string[]): HTMLElement {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SessoesApi, useValue: { anteriores: () => of([]), salvar: (s: SessaoLocal) => of(s) } },
      ],
    });
    TestBed.inject(TreinoStore).retomar(sessao(imagens));
    fixture = TestBed.createComponent(Treino);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  /** Fechar espera a animação: basta o diálogo ter saído do estado aberto. */
  const aberto = () => TestBed.inject(MatDialog).openDialogs.some(d => d.getState() === MatDialogState.OPEN);
  const visor = () => document.querySelector('app-ver-fotos');
  const botao = (rotulo: string) => visor()?.querySelector<HTMLButtonElement>(`[aria-label="${rotulo}"]`);
  async function atualizar() {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  afterEach(() => TestBed.inject(MatDialog).closeAll());

  it('tocar numa foto abre o visualizador nela; as setas trocam e o X fecha', async () => {
    const tela = abrir(['http://img/a/0.jpg', 'http://img/a/1.jpg']);
    tela.querySelectorAll<HTMLButtonElement>('.fotos .foto')[1].click();
    await atualizar();

    expect(visor()?.textContent).toContain('Supino');
    expect(visor()?.textContent).toContain('2/2');
    botao('Foto anterior')!.click();
    await atualizar();
    expect(visor()?.textContent).toContain('1/2');

    botao('Fechar')!.click();
    await atualizar();
    expect(aberto()).toBe(false);
  });

  it('o voltar do Android fecha o visualizador sem sair do treino', async () => {
    const tela = abrir(['http://img/a/0.jpg', 'http://img/a/1.jpg']);
    tela.querySelector<HTMLButtonElement>('.fotos .foto')!.click();
    await atualizar();
    expect(aberto()).toBe(true);

    TestBed.inject(IntegracaoAndroid).voltar(true);
    await atualizar();
    expect(aberto()).toBe(false);
    expect(tela.querySelector('.fotos img')).not.toBeNull();
  });

  it('foto que falha no visualizador sai da lista, sem setas', async () => {
    const tela = abrir(['http://img/a/0.jpg', 'http://img/a/1.jpg']);
    tela.querySelector<HTMLButtonElement>('.fotos .foto')!.click();
    await atualizar();
    visor()!.querySelectorAll('img')[1].dispatchEvent(new Event('error'));
    await atualizar();

    expect(visor()?.querySelectorAll('img').length).toBe(1);
    expect(botao('Próxima foto')).toBeNull();
  });

  it('mostra a foto inicial e a final', () => {
    const tela = abrir(['http://img/a/0.jpg', 'http://img/a/1.jpg']);

    const fotos = [...tela.querySelectorAll<HTMLImageElement>('.fotos img')];
    expect(fotos.map(f => f.getAttribute('src'))).toEqual(['http://img/a/0.jpg', 'http://img/a/1.jpg']);
  });

  it('foto que não carrega some, e sem fotos não há imagem alguma', () => {
    const tela = abrir(['http://img/a/0.jpg', 'http://img/a/1.jpg']);
    tela.querySelectorAll('.fotos img').forEach(f => f.dispatchEvent(new Event('error')));
    expect(tela.querySelectorAll('.fotos img').length).toBe(0);

    TestBed.resetTestingModule();
    expect(abrir(undefined).querySelectorAll('.fotos img').length).toBe(0);
  });
});

describe('Treino: peso corporal', () => {
  it('o card só tem reps: sem stepper nem coluna de carga, com o chip "Peso corporal"', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SessoesApi, useValue: { anteriores: () => of([]), salvar: (s: SessaoLocal) => of(s) } },
      ],
    });
    const s = sessao();
    s.exercicios[0] = { ...s.exercicios[0], nome: 'Barra fixa', equipamento: 'PESO_CORPORAL', series: [{ id: 'r1', reps: 8, carga: null, concluida: false }] };
    TestBed.inject(TreinoStore).retomar(s);
    const fixture = TestBed.createComponent(Treino);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('[aria-label="Repetições"]')).not.toBeNull();
    expect(el.querySelector('[aria-label="Carga em quilos"]')).toBeNull();
    expect(el.querySelector('.cabecalho-tabela')?.textContent).not.toContain('Carga');
    expect(el.querySelector('.chip.peso')?.textContent).toContain('Peso corporal');
  });
});

describe('Treino: reabrir no meio do treino (web#62)', () => {
  function abrirCom(fimDescanso: number) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SessoesApi, useValue: { anteriores: () => of([]), salvar: (s: SessaoLocal) => of(s) } },
      ],
    });
    const s = sessao();
    s.exercicios.push({ ...s.exercicios[0], id: 'e2', exercicioId: 'x2', nome: 'Remada' });
    const store = TestBed.inject(TreinoStore);
    store.retomar(s);
    store.gravarTela({ indice: 1, descanso: { fim: fimDescanso, total: 90, texto: 'Supino, série 1' } });
    const fixture = TestBed.createComponent(Treino);
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, store, fixture };
  }

  afterEach(() => localStorage.clear());

  it('volta ao exercício e ao descanso em que estava', () => {
    const { el } = abrirCom(Date.now() + 60_000);
    expect(el.querySelector('.ex-nome h2')?.textContent).toContain('Remada');
    expect(el.querySelector('[role="timer"][aria-label="Descanso"]')).not.toBeNull();
  });

  it('descanso que venceu com o app fechado não volta; sair da tela encerra o descanso gravado', () => {
    const { el, store, fixture } = abrirCom(Date.now() - 1000);
    expect(el.querySelector('.ex-nome h2')?.textContent).toContain('Remada');
    expect(el.querySelector('[role="timer"]')).toBeNull();

    store.gravarTela({ indice: 1, descanso: { fim: Date.now() + 60_000, total: 90, texto: 'x' } });
    fixture.destroy();
    expect(store.lerTela()).toEqual({ indice: 1, descanso: null });
  });
});

describe('Treino: lista de exercícios e barra de finalizar', () => {
  let fixture: ComponentFixture<Treino>;
  const doisExercicios = (): SessaoLocal => {
    const s = sessao();
    const [a] = s.exercicios;
    return { ...s, exercicios: [{ ...a, posicaoPlano: 0 }, { ...a, id: 'e2', exercicioId: 'x2', nome: 'Remada', posicaoPlano: 1, series: [{ id: 'r2', reps: 8, carga: 40, concluida: false }] }] };
  };

  function abrir(s: SessaoLocal, previa: SessaoLocal | null = null): HTMLElement {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SessoesApi, useValue: { anteriores: () => of([]), salvar: (x: SessaoLocal) => of(x), obter: () => of(previa) } },
      ],
    });
    TestBed.inject(TreinoStore).retomar(s);
    fixture = TestBed.createComponent(Treino);
    fixture.detectChanges();
    return fixture.nativeElement;
  }
  /** O afterClosed do diálogo só sai depois da animação de fechar. */
  async function atualizar() {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise(r => setTimeout(r, 200));
    fixture.detectChanges();
  }
  afterEach(() => TestBed.inject(MatDialog).closeAll());

  it('barra secundária com série pendente; concluir a última abre o resumo sozinho e a barra fica em destaque', async () => {
    const tela = abrir(sessao());
    expect(tela.querySelector('.barra-fim .btn')?.classList).toContain('btn-secundario');
    expect(tela.querySelector('.finalizar')?.classList).toContain('btn-secundario');

    tela.querySelector<HTMLButtonElement>('.check[data-serie="0"]')!.click();
    await atualizar();
    expect(tela.querySelector('[aria-label="Resumo da sessão"]')).not.toBeNull();
    expect(tela.querySelector('.barra-fim .btn')?.classList).toContain('btn-primario');
    expect(tela.querySelector('.finalizar')?.classList).toContain('btn-secundario');
  });

  it('o badge abre a lista; remover pede confirmação e tira o exercício do treino', async () => {
    const tela = abrir(doisExercicios());
    tela.querySelector<HTMLButtonElement>('.badge-ex')!.click();
    await atualizar();
    const folha = document.querySelector('app-exercicios-treino')!;
    expect([...folha.querySelectorAll('.nome')].map(n => n.textContent?.trim())).toEqual(['1. Supino', '2. Remada']);

    folha.querySelector<HTMLButtonElement>('[aria-label="Remover Remada"]')!.click();
    await atualizar();
    const confirmar = [...document.querySelectorAll<HTMLButtonElement>('app-confirmar-dialogo button')].find(b => b.textContent?.trim() === 'Remover')!;
    confirmar.click();
    await atualizar();
    expect(TestBed.inject(TreinoStore).sessao()!.exercicios.map(e => e.nome)).toEqual(['Supino']);
  });

  it('folha de finalizar: rótulo antes do valor, composição do XP abaixo, não feitos recolhidos e fundo inerte', async () => {
    const s = doisExercicios();
    const tela = abrir(s, { ...s, xpGanho: 61, xpStreak: 5, xpDesafios: 20 });
    tela.querySelector<HTMLButtonElement>('.check[data-serie="0"]')!.click();
    await atualizar();
    tela.querySelector<HTMLButtonElement>('.barra-fim .btn')!.click();
    await atualizar();

    const folha = tela.querySelector('[aria-label="Resumo da sessão"]')!;
    expect([...folha.querySelectorAll('.totais > div')].map(d => d.firstElementChild?.tagName)).toEqual(['DT', 'DT', 'DT', 'DT']);
    expect(folha.querySelector('.xp-composicao')?.textContent?.replace(/\s+/g, ' ')).toContain('+36 séries');
    expect(folha.querySelector('.xp-composicao')?.textContent).toContain('+5 bônus de sequência');
    expect([...folha.querySelectorAll('.resumo-lista > .resumo-exercicios .nome')].map(n => n.textContent)).toEqual(['Supino']);
    expect(folha.querySelector('.pendentes summary')?.textContent?.trim()).toBe('1 exercício não feito');
    expect((tela.querySelector('.pagina') as HTMLElement).inert).toBe(true);
  });

  it('tocar num exercício da lista vai até ele', async () => {
    const tela = abrir(doisExercicios());
    tela.querySelector<HTMLButtonElement>('.badge-ex')!.click();
    await atualizar();
    document.querySelectorAll<HTMLButtonElement>('app-exercicios-treino .ir')[1].click();
    await atualizar();
    expect(tela.querySelector('.ex-nome h2')?.textContent).toContain('Remada');
    expect(tela.querySelector('.badge-ex')?.textContent).toContain('Exercício 2 de 2');
  });
});

describe('Treino: XP ao vivo', () => {
  /** 3★ (12 XP por série, +6 de progresso), contra um último treino de 8 × 60 kg. */
  function abrir(opcoes: { xpTotal?: number; series?: SerieLocal[]; metaDrops?: number; anterior?: boolean } = {}) {
    const anteriores: Anterior[] = opcoes.anterior === false ? [] : [
      { exercicioId: 'x1', sessaoId: 'antiga', iniciadaEm: '', series: [{ ordem: 0, reps: 8, carga: 60 }, { ordem: 1, reps: 8, carga: 60 }] },
    ];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SessoesApi, useValue: { anteriores: () => of(anteriores), salvar: (s: SessaoLocal) => of(s) } },
      ],
    });
    const xpTotal = opcoes.xpTotal ?? 1000;
    TestBed.inject(GamificacaoStore).dados.set({ xpTotal, nivel: nivelDoXp(xpTotal) } as Gamificacao);
    const s = sessao();
    s.exercicios[0] = {
      ...s.exercicios[0], tier: 3, metaSeries: 2, metaDrops: opcoes.metaDrops,
      series: opcoes.series ?? [{ id: 'r1', reps: 8, carga: 60, concluida: false }, { id: 'r2', reps: 8, carga: 60, concluida: false }],
    };
    TestBed.inject(TreinoStore).retomar(s);
    const fixture = TestBed.createComponent(Treino);
    fixture.detectChanges();
    const tela: HTMLElement = fixture.nativeElement;
    const clicar = (rotulo: string) => {
      tela.querySelector<HTMLButtonElement>(`[aria-label="${rotulo}"]`)!.click();
      fixture.detectChanges();
    };
    const texto = (seletor: string) => tela.querySelector(seletor)?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
    return { fixture, tela, clicar, texto };
  }

  beforeEach(() => document.querySelectorAll('.xp-subindo').forEach(e => e.remove()));

  it('marcar soma o XP na barra, desmarcar devolve e marcar de novo não dobra', () => {
    const { clicar, texto } = abrir();
    expect(texto('.nivel-texto')).not.toContain('+');

    clicar('Concluir série 1');
    expect(texto('.nivel-texto')).toContain('+12 XP');
    clicar('Desfazer série 1');
    expect(texto('.nivel-texto')).not.toContain('+');
    clicar('Concluir série 1');
    expect(texto('.nivel-texto')).toContain('+12 XP');
  });

  it('o número sobe só ao marcar, com o progresso à parte', async () => {
    const { fixture, clicar } = abrir();
    clicar('Mais uma repetição');
    clicar('Concluir série 1');
    await fixture.whenStable();
    const subindo = () => [...document.querySelectorAll('.xp-subindo')].map(e => e.textContent);
    expect(subindo()).toContain('+12 XP');
    await new Promise(r => setTimeout(r, 400)); // o do progresso vem 350 ms depois
    expect(subindo()).toContain('+6 progresso');

    document.querySelectorAll('.xp-subindo').forEach(e => e.remove());
    clicar('Desfazer série 1');
    await fixture.whenStable();
    expect(subindo()).toEqual([]);
  });

  it('alvo da série atual: "Supere" até superar, e aí "Progresso!"', () => {
    const { clicar, texto } = abrir();
    expect(texto('.atual-xp')).toContain('Supere 60 kg × 8 para +6 XP');
    clicar('Mais uma repetição');
    expect(texto('.atual-xp')).toContain('Progresso! +18 XP nesta série');
    clicar('Menos uma repetição');
    clicar('Menos 2,5 kg');
    expect(texto('.atual-xp')).toContain('Supere'); // menos carga não é progresso, mas o XP da série continua
  });

  it('editar uma série já feita refaz a conta: tirar a rep a mais tira o progresso', () => {
    const { fixture, clicar, texto, tela } = abrir();
    clicar('Mais uma repetição');
    clicar('Concluir série 1');
    expect(texto('.nivel-texto')).toContain('+18 XP');

    tela.querySelector<HTMLElement>('.linha')!.click(); // reabre a série 1, já concluída
    fixture.detectChanges();
    expect(tela.querySelector('.atual-xp')).toBeNull(); // série feita não mostra alvo
    clicar('Menos uma repetição');
    expect(texto('.nivel-texto')).toContain('+12 XP');
  });

  it('sem último treino, mostra só o XP da série', () => {
    const { texto } = abrir({ anterior: false });
    expect(texto('.atual-xp')).toContain('+12 XP nesta série');
  });

  it('subir de nível mostra o aviso; desmarcar e voltar ao nível anterior tira o aviso', () => {
    const { clicar, texto, tela } = abrir({ xpTotal: xpDoNivel(2) - 5 });
    expect(texto('.nivel-chip')).toBe('Nv 1');
    clicar('Concluir série 1');
    expect(texto('.nivel-chip')).toBe('Nv 2');
    expect(texto('.nivel-novo')).toContain('Nível 2!');

    clicar('Desfazer série 1');
    expect(texto('.nivel-chip')).toBe('Nv 1');
    expect(tela.querySelector('.nivel-novo')).toBeNull();
  });

  it('drop-set: o bloco vale +25% por drop concluído, e desmarcar tira tudo', () => {
    const { clicar, texto } = abrir({
      metaDrops: 1,
      series: [{ id: 'r1', reps: 8, carga: 60, concluida: false }, { id: 'd1', reps: 10, carga: 50, concluida: false, tipo: 'DROP' }],
    });
    clicar('Concluir série 1');
    expect(texto('.nivel-texto')).toContain('+15 XP');
    clicar('Desfazer série 1');
    expect(texto('.nivel-texto')).not.toContain('+');
  });

  it('sem os dados da conta (sem rede ao abrir), a barra não aparece e o check segue funcionando', () => {
    const { fixture, clicar, tela } = abrir();
    TestBed.inject(GamificacaoStore).dados.set(null);
    fixture.detectChanges();
    expect(tela.querySelector('.hud-nivel')).toBeNull();
    clicar('Concluir série 1');
    expect(tela.querySelector('.nivel-novo')).toBeNull();
  });
});
