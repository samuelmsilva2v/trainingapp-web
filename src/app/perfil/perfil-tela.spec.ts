import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { GamificacaoApi, PerfilApi, PesoApi } from '../core/api/api';
import { Gamificacao, Perfil, Peso } from '../core/api/modelos';
import { REDUZIR_FOTO } from './foto';
import { PerfilTela } from './perfil-tela';

const gamificacao: Gamificacao = {
  xpTotal: 182, nivel: 1, titulo: 'Iniciante', xpInicioNivel: 0, xpProximoNivel: 283, streakAtual: 2, melhorStreak: 2,
  treinos: 2, recordes: 0, treinouHoje: true,
  conquistas: [
    { codigo: 'A', nome: 'Primeiro treino', descricao: 'Conclua seu primeiro treino.', conquistada: true, familia: 'Constância', faixa: 1, progresso: 1, meta: 1 },
    { codigo: 'B', nome: 'Constância', descricao: 'Conclua 10 treinos.', conquistada: false, familia: 'Constância', faixa: 2, progresso: 2, meta: 10 },
    { codigo: 'C', nome: 'Rotina de ferro', descricao: 'Conclua 50 treinos.', conquistada: false, familia: 'Constância', faixa: 3, progresso: 2, meta: 50 },
    { codigo: 'D', nome: 'De volta', descricao: 'Volte a treinar.', conquistada: false, familia: 'De volta', faixa: 1, progresso: 0, meta: 1 },
    { codigo: 'E', nome: 'Evolução ampla', descricao: 'Recordes em 5.', conquistada: true, familia: 'Recordes variados', faixa: 1, progresso: 5, meta: 5 },
    { codigo: 'F', nome: 'Evolução geral', descricao: 'Recordes em 10.', conquistada: true, familia: 'Recordes variados', faixa: 2, progresso: 10, meta: 10 },
    { codigo: 'MADRUGADOR', nome: 'Madrugador', descricao: 'Antes das 6h.', conquistada: false, familia: 'Madrugador', faixa: 1, progresso: 0, meta: 1, oculta: true },
    { codigo: 'CORUJA', nome: 'Coruja', descricao: 'Depois das 22h.', conquistada: true, familia: 'Coruja', faixa: 1, progresso: 1, meta: 1, oculta: true },
  ],
};

describe('PerfilTela', () => {
  const atualizar = vi.fn((p: Partial<Perfil>) => of({ nome: 'Samuel', email: 'samuel@teste.com', temSenha: false, lembretePesoDias: null, ...p }));

  function abrir(perfil: Partial<Perfil> = {}, pesos: Peso[] = []) {
    atualizar.mockClear();
    TestBed.configureTestingModule({
      providers: [
        { provide: PerfilApi, useValue: { obter: () => of({ nome: 'Samuel', email: 'samuel@teste.com', temSenha: false, ...perfil }), atualizar } },
        { provide: PesoApi, useValue: { listar: () => of(pesos) } },
        { provide: GamificacaoApi, useValue: { resumo: () => of(gamificacao) } },
      ],
    });
    const fixture = TestBed.createComponent(PerfilTela);
    fixture.detectChanges();
    return { fixture, tela: fixture.nativeElement as HTMLElement };
  }

  it('card do usuário: nome, título padrão, sequência, nível e XP; sem fuso horário', () => {
    const { tela } = abrir();
    const texto = tela.textContent ?? '';

    expect(tela.querySelector('.nome')!.textContent).toBe('Samuel');
    expect(texto).toContain('Praticante de musculação');
    expect(texto).toContain('2 dias');
    expect(texto).toContain('Nível 1 · Iniciante');
    expect(texto).toContain('182 / 283 XP');
    expect(texto).not.toContain('Fuso');
    expect(tela.querySelector('select')).toBeNull();
  });

  it('sequência: chama e 0/2 sem congelamento; gelo azul e o contador quando congelada', () => {
    let { tela } = abrir();
    let metrica = tela.querySelector('.metrica')!;
    expect(metrica.classList).not.toContain('congelada');
    expect(metrica.querySelector('.caixa')!.textContent).toContain('local_fire_department');
    expect(metrica.querySelector('app-cubo-gelo')).toBeNull();
    expect(tela.querySelector('.congelamentos')!.textContent).toContain('0/2');

    TestBed.resetTestingModule();
    Object.assign(gamificacao, { congelada: true, congelamentos: 1 });
    try {
      ({ tela } = abrir());
      metrica = tela.querySelector('.metrica')!;
      expect(metrica.classList).toContain('congelada');
      expect(metrica.querySelector('.caixa app-cubo-gelo')).not.toBeNull();
      const congelamentos = tela.querySelector('.congelamentos')!;
      expect(congelamentos.textContent).toContain('Congelamento');
      expect(congelamentos.textContent).toContain('1/2');
      expect(congelamentos.getAttribute('aria-label')).toContain('São usados automaticamente');
    } finally {
      delete gamificacao.congelada;
      delete gamificacao.congelamentos;
    }
  });

  it('desafios da semana: progresso, cumprido e quantos dias faltam', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 28, 12)); // quarta 28/10
    try {
      gamificacao.desafios = [
        { codigo: 'TRES_TREINOS', nome: '3 treinos na semana', dificuldade: 1, progresso: 3, meta: 3, xp: 20, cumprido: true },
        { codigo: 'TONELADAS_10', nome: 'Levantar 10 t na semana', dificuldade: 2, progresso: 4, meta: 10, unidade: 't', xp: 35, cumprido: false },
        { codigo: 'TREINO_1H', nome: 'Fazer um treino de no mínimo 1 h', dificuldade: 3, progresso: 0, meta: 60, unidade: 'min', xp: 60, cumprido: false },
      ];
      gamificacao.semanaTerminaEm = '2026-11-01';
      const { tela } = abrir();
      const cartao = tela.querySelector('.desafios-card')!;
      expect(cartao.textContent).toContain('Desafios da semana');
      expect(cartao.textContent).toContain('Faltam 4 dias');
      expect(cartao.textContent).toContain('3/3 · +20 XP');
      expect(cartao.textContent).toContain('4/10 t · +35 XP');
      expect(cartao.textContent).toContain('0/60 min · +60 XP');
      expect([...cartao.querySelectorAll('app-estrelas')].map((e) => e.getAttribute('aria-label')))
        .toEqual(['Dificuldade 1 de 3', 'Dificuldade 2 de 3', 'Dificuldade 3 de 3']);
      expect(cartao.querySelectorAll('li.cumprido').length).toBe(1);
    } finally {
      delete gamificacao.desafios;
      delete gamificacao.semanaTerminaEm;
      vi.useRealTimers();
    }
  });

  it('conquistas ficam recolhidas e abrem no clique, uma linha por família', () => {
    const { fixture, tela } = abrir();
    // A oculta não feita (Madrugador) não aparece; a feita (Coruja) conta à parte, sem mudar o total.
    expect(tela.querySelector('.contagem')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('3/6 · 1 secreta');
    expect(tela.querySelectorAll('.familia').length).toBe(0);

    tela.querySelector<HTMLButtonElement>('.conquistas-topo')!.click();
    fixture.detectChanges();

    expect(tela.querySelector('.conquistas-topo')!.getAttribute('aria-expanded')).toBe('true');
    const linhas = [...tela.querySelectorAll('.familia')];
    expect(linhas.length).toBe(4); // Madrugador (oculta, não feita) fica escondida; Coruja (feita) aparece
    expect(tela.textContent).not.toContain('Madrugador');
    expect(linhas[3].textContent).toContain('Coruja');
    // Constância: a próxima faixa em destaque, bolinhas e barra com a unidade.
    expect(linhas[0].textContent).toContain('Constância');
    expect(linhas[0].querySelector('.nome-conquista')!.textContent).toContain('Constância');
    expect(linhas[0].querySelectorAll('.bolinha').length).toBe(3);
    expect(linhas[0].querySelectorAll('.bolinha.cheia').length).toBe(1);
    expect(linhas[0].querySelector('.bolinha')!.getAttribute('aria-label')).toBe('Faixa 1 de 3, conquistada');
    expect(linhas[0].textContent).toContain('2/10 dias');
    expect(linhas[0].querySelector('[role=progressbar]')!.getAttribute('aria-valuemax')).toBe('10');
    // Faixa única: cadeado, sem barra. Família completa: selo.
    expect(linhas[1].querySelector('[role=progressbar]')).toBeNull();
    expect(linhas[1].querySelector('.icone.unica')!.textContent).toBe('lock');
    expect(linhas[2].querySelector('.selo-completa')!.textContent).toContain('Completa');
  });

  it('tocar na família lista as faixas com a meta e o check nas conquistadas', () => {
    const { fixture, tela } = abrir();
    tela.querySelector<HTMLButtonElement>('.conquistas-topo')!.click();
    fixture.detectChanges();
    const topo = tela.querySelector<HTMLButtonElement>('.familia button.familia-topo')!;
    topo.click();
    fixture.detectChanges();

    expect(topo.getAttribute('aria-expanded')).toBe('true');
    const faixas = [...tela.querySelectorAll('.faixas li')];
    expect(faixas.length).toBe(3);
    expect(faixas[0].textContent).toContain('Primeiro treino · 1 dia');
    expect(faixas[2].textContent).toContain('Rotina de ferro · 50 dias');
    expect(faixas[0].classList).toContain('ganha');
  });

});

describe('PerfilTela: peso', () => {
  const atualizar = vi.fn((p: Partial<Perfil>) => of({ nome: 'Samuel', email: 's@t.com', temSenha: true, lembretePesoDias: null, ...p }));

  function abrir(perfil: Partial<Perfil>, pesos: Peso[]) {
    atualizar.mockClear();
    TestBed.configureTestingModule({
      providers: [
        { provide: PerfilApi, useValue: { obter: () => of({ nome: 'Samuel', email: 's@t.com', temSenha: true, lembretePesoDias: null, ...perfil }), atualizar } },
        { provide: PesoApi, useValue: { listar: () => of(pesos) } },
        { provide: GamificacaoApi, useValue: { resumo: () => of(gamificacao) } },
      ],
    });
    const fixture = TestBed.createComponent(PerfilTela);
    fixture.detectChanges();
    return { fixture, tela: fixture.nativeElement as HTMLElement };
  }

  const hoje = new Date();
  const dia = (atras: number) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - atras);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  it('ordem dos cards: usuário, desafios, dados pessoais e conquistas; sem conta nem preferências', () => {
    const g = gamificacao as { desafios?: unknown };
    g.desafios = [{ codigo: 'X', nome: 'X', dificuldade: 1, progresso: 0, meta: 1, xp: 20, cumprido: false }];
    try {
      const { tela } = abrir({}, []);
      expect([...tela.querySelectorAll('section.card')].map(c => c.getAttribute('aria-label')))
        .toEqual(['Seus dados', 'Desafios da semana', 'Dados pessoais', 'Conquistas']);
      expect(tela.querySelector('[aria-label="Dados pessoais"] [aria-labelledby="titulo-peso"]')!.textContent).toContain('Nenhuma pesagem ainda');
    } finally {
      delete g.desafios;
    }
  });

  it('mostra o último peso, a variação e o gráfico', () => {
    const { tela } = abrir({}, [{ data: dia(3), pesoKg: 81 }, { data: dia(0), pesoKg: 80 }]);
    const secao = tela.querySelector('[aria-labelledby="titulo-peso"]')!;
    const texto = secao.textContent!;

    expect(texto).toContain('80 kg');
    expect(texto).toContain('−1,0 kg');
    expect(texto).not.toContain('IMC');
    expect(secao.querySelectorAll('svg circle').length).toBe(2);
    expect(secao.querySelector('svg polyline')).not.toBeNull();
  });

  it('a linha principal passa pelos pontos; com menos de 5 pesagens não há tendência', () => {
    const { tela } = abrir({}, [{ data: dia(9), pesoKg: 77.4 }, { data: dia(5), pesoKg: 78.4 }, { data: dia(0), pesoKg: 80.2 }]);
    const secao = tela.querySelector('[aria-labelledby="titulo-peso"]')!;
    const pontos = [...secao.querySelectorAll('svg circle')].map(c => `${Number(c.getAttribute('cx')).toFixed(1)},${Number(c.getAttribute('cy')).toFixed(1)}`);

    expect(secao.querySelector('.linha-pesos')!.getAttribute('points')).toBe(pontos.join(' '));
    expect(secao.querySelector('.tendencia')).toBeNull();
    expect(secao.textContent).not.toContain('Tendência');
    // Eixo em kg inteiros, de 77 a 81.
    expect([...secao.querySelectorAll('svg .rotulo-eixo.num')].map(t => t.textContent)).toEqual(['81', '79', '77']);
  });

  it('a lista mostra as 5 mais recentes e o "Mostrar mais" abre mais 5', () => {
    const pesos = Array.from({ length: 12 }, (_, i) => ({ data: dia(11 - i), pesoKg: 80 }));
    const { fixture, tela } = abrir({}, pesos);
    tela.querySelector<HTMLButtonElement>('.lista-topo')!.click();
    fixture.detectChanges();
    const mais = () => tela.querySelector<HTMLButtonElement>('.mais');

    expect(tela.querySelectorAll('.pesos li').length).toBe(5);
    expect(mais()!.textContent).toContain('7 restantes');
    mais()!.click();
    fixture.detectChanges();
    expect(tela.querySelectorAll('.pesos li').length).toBe(10);
    mais()!.click();
    fixture.detectChanges();
    expect(tela.querySelectorAll('.pesos li').length).toBe(12);
    expect(mais()).toBeNull();
  });

  it('com 5 pesagens ou mais, a tendência aparece tracejada e no resumo', () => {
    const pesos = [9, 7, 5, 3, 0].map((atras, i) => ({ data: dia(atras), pesoKg: 80 + i * 0.3 }));
    const { tela } = abrir({}, pesos);
    const secao = tela.querySelector('[aria-labelledby="titulo-peso"]')!;

    expect(secao.querySelector('.tendencia')).not.toBeNull();
    expect(secao.textContent).toContain('Tendência');
  });

  it('salvar o nome manda junto o lembrete atual', () => {
    const { fixture, tela } = abrir({ lembretePesoDias: 15 }, []);
    const campo = tela.querySelector<HTMLInputElement>('input[autocomplete="name"]')!;
    campo.value = 'Sam';
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    tela.querySelector('form')!.dispatchEvent(new Event('submit'));

    expect(atualizar).toHaveBeenCalledWith({ nome: 'Sam', lembretePesoDias: 15 });
  });

});

describe('PerfilTela: foto do perfil', () => {
  const reduzida = new Blob(['jpeg'], { type: 'image/jpeg' });
  const reduzirFoto = vi.fn(async (_arquivo: Blob) => reduzida);

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:foto');
    URL.revokeObjectURL = vi.fn();
  });

  /** respostas: o que cada diálogo aberto devolve, na ordem (folha da foto, depois a confirmação). */
  function abrir(perfil: Partial<Perfil>, respostas: unknown[] = []) {
    const base = { nome: 'Samuel Maciel da Silva', email: 'samuel@teste.com', temSenha: true, lembretePesoDias: null };
    const api = {
      obter: () => of({ ...base, ...perfil }),
      atualizar: vi.fn(),
      foto: vi.fn(() => of(new Blob(['png'], { type: 'image/png' }))),
      enviarFoto: vi.fn(() => of({ ...base, tipoFoto: 'PROPRIA' })),
      removerFoto: vi.fn(() => of({ ...base, tipoFoto: 'PADRAO' })),
    };
    const open = vi.fn((_tela: unknown, _config: unknown) => ({ afterClosed: () => of(respostas.shift()) }));
    TestBed.configureTestingModule({
      providers: [
        { provide: PerfilApi, useValue: api },
        { provide: PesoApi, useValue: { listar: () => of([]) } },
        { provide: GamificacaoApi, useValue: { resumo: () => of(gamificacao) } },
        { provide: MatDialog, useValue: { open } },
        { provide: REDUZIR_FOTO, useValue: reduzirFoto },
      ],
    });
    const fixture = TestBed.createComponent(PerfilTela);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    const camera = () => tela.querySelector<HTMLButtonElement>('button.camera')!;
    return { fixture, tela, api, open, camera };
  }

  it('sem foto mostra as iniciais; a do Google aparece e, se quebrar, voltam as iniciais', () => {
    let { tela, fixture } = abrir({ tipoFoto: 'PADRAO' });
    expect(tela.querySelector('.avatar .iniciais')!.textContent).toBe('SM');
    expect(tela.querySelector('.avatar img')).toBeNull();
    TestBed.resetTestingModule();

    ({ tela, fixture } = abrir({ tipoFoto: 'GOOGLE', fotoGoogleUrl: 'https://lh3/foto' }));
    const img = tela.querySelector<HTMLImageElement>('.avatar img')!;
    expect(img.src).toBe('https://lh3/foto');
    img.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(tela.querySelector('.avatar img')).toBeNull();
    expect(tela.querySelector('.avatar .iniciais')!.textContent).toBe('SM');
  });

  it('a foto própria vem da API como blob', () => {
    const { tela, api } = abrir({ tipoFoto: 'PROPRIA' });
    expect(api.foto).toHaveBeenCalledTimes(1);
    expect(tela.querySelector<HTMLImageElement>('.avatar img')!.src).toBe('blob:foto');
  });

  it('enviar: reduz a foto escolhida, envia e mostra sem buscar de novo', async () => {
    const arquivo = new File(['x'], 'foto.heic', { type: 'image/jpeg' });
    const { tela, fixture, api, open, camera } = abrir({ tipoFoto: 'PADRAO' }, [arquivo]);

    camera().click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(open.mock.calls[0][1]).toEqual(expect.objectContaining({ data: { url: null, iniciais: 'SM', tipo: 'PADRAO' } }));
    expect(reduzirFoto).toHaveBeenCalledWith(arquivo);
    expect(api.enviarFoto).toHaveBeenCalledWith(reduzida);
    expect(api.foto).not.toHaveBeenCalled();
    expect(tela.querySelector<HTMLImageElement>('.avatar img')!.src).toBe('blob:foto');
  });

  it('remover a foto do Google pede confirmação avisando que ela não volta', () => {
    const { tela, fixture, api, open, camera } = abrir({ tipoFoto: 'GOOGLE', fotoGoogleUrl: 'https://lh3/foto' }, ['remover', true]);

    camera().click();
    fixture.detectChanges();

    expect(open).toHaveBeenCalledTimes(2);
    expect(open.mock.calls[1][1]).toEqual(expect.objectContaining({
      data: expect.objectContaining({ titulo: 'Remover a foto do perfil?', mensagem: 'A foto da sua conta Google não volta depois.' }),
    }));
    expect(api.removerFoto).toHaveBeenCalled();
    expect(tela.querySelector('.avatar .iniciais')!.textContent).toBe('SM');
  });

  it('cancelar a confirmação não remove', () => {
    const { fixture, api, camera } = abrir({ tipoFoto: 'PROPRIA' }, ['remover', false]);
    camera().click();
    fixture.detectChanges();
    expect(api.removerFoto).not.toHaveBeenCalled();
  });
});

describe('PerfilTela: gênero', () => {
  function abrir(perfil: Partial<Perfil>, informarGenero: (g: string) => Observable<Perfil>) {
    const base = { nome: 'Ana', email: 'a@t.com', temSenha: true, lembretePesoDias: null };
    const informar = vi.fn(informarGenero);
    TestBed.configureTestingModule({
      providers: [
        { provide: PerfilApi, useValue: { obter: () => of({ ...base, ...perfil }), informarGenero: informar } },
        { provide: PesoApi, useValue: { listar: () => of([]) } },
        { provide: GamificacaoApi, useValue: { resumo: () => of(gamificacao) } },
      ],
    });
    const fixture = TestBed.createComponent(PerfilTela);
    fixture.detectChanges();
    const opcoes = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.generos .opcao')];
    const marcado = () => opcoes().filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent!.trim());
    return { fixture, informar, opcoes, marcado };
  }

  it('sem resposta nada vem marcado; tocar grava na conta', () => {
    const { fixture, informar, opcoes, marcado } = abrir({ genero: null }, g => of({ nome: 'Ana', email: 'a@t.com', temSenha: true, lembretePesoDias: null, genero: g } as Perfil));
    expect(opcoes().map(b => b.textContent!.trim())).toEqual(['Masculino', 'Feminino', 'Outro']);
    expect(marcado()).toEqual([]);
    opcoes()[1].click();
    fixture.detectChanges();
    expect(informar).toHaveBeenCalledWith('FEMININO');
    expect(marcado()).toEqual(['Feminino']);
  });

  it('se a API recusar, volta ao anterior', () => {
    const { fixture, opcoes, marcado } = abrir({ genero: 'OUTRO' }, () => throwError(() => new Error()));
    opcoes()[0].click();
    fixture.detectChanges();
    expect(marcado()).toEqual(['Outro']);
  });
});
