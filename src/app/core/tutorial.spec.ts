import { describe, expect, it } from 'vitest';
import { definirConta } from './auth/conta';
import { TUTORIAIS, marcarVisto, passosVisiveis, reverTutoriais, tutoriaisVistos, tutorialPendente } from './tutorial';

const na = (...alvos: string[]) => (a: string) => alvos.includes(a);

describe('tutorialPendente', () => {
  it('espera o gatilho da tela aparecer', () => {
    expect(tutorialPendente('/hoje', new Set(), na())).toBeNull();
    expect(tutorialPendente('/hoje', new Set(), na('hoje-acao'))?.id).toBe('hoje');
  });

  it('não repete o que já foi visto e ignora a query', () => {
    expect(tutorialPendente('/hoje?x=1', new Set(['hoje']), na('hoje-acao'))).toBeNull();
    expect(tutorialPendente('/historico?visao=corpo', new Set(), na('historico-visoes'))?.id).toBe('historico');
  });

  it('a dica da engrenagem aparece também a quem já viu o tutorial do Perfil', () => {
    const perfil = na('perfil-usuario', 'perfil-config');
    expect(tutorialPendente('/perfil', new Set(), perfil)?.id).toBe('perfil');
    expect(tutorialPendente('/perfil', new Set(['perfil']), perfil)?.id).toBe('configuracoes');
  });

  it('separa a lista de planos do editor e mostra o do exercício depois', () => {
    expect(tutorialPendente('/planos', new Set(), na('planos-cartao', 'editor-nome'))?.id).toBe('planos');
    const editor = na('editor-nome', 'editor-exercicio');
    expect(tutorialPendente('/planos/novo', new Set(), editor)?.id).toBe('editor');
    expect(tutorialPendente('/planos/novo', new Set(['editor']), editor)?.id).toBe('editor-exercicio');
  });
});

describe('passosVisiveis', () => {
  it('mantém os do centro e pula alvos fora da tela', () => {
    const hoje = TUTORIAIS.find(t => t.id === 'hoje')!;
    const passos = passosVisiveis(hoje, na('hoje-acao'));
    expect(passos.map(p => p.alvo)).toEqual([undefined, 'hoje-acao']);
  });
});

describe('tutoriais vistos', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => definirConta(null));

  it('cada conta tem a sua lista, e rever zera a da conta atual', () => {
    definirConta('ana');
    marcarVisto('hoje');
    marcarVisto('planos');
    expect([...tutoriaisVistos()]).toEqual(['hoje', 'planos']);
    definirConta('bia');
    expect(tutoriaisVistos().size).toBe(0);
    definirConta('ana');
    reverTutoriais();
    expect(tutoriaisVistos().size).toBe(0);
  });

  it('a lista antiga, de antes de separar por conta, fica com a primeira conta que entrar', () => {
    localStorage.setItem('trainingapp.tutoriaisVistos', JSON.stringify(['hoje']));
    expect([...tutoriaisVistos()]).toEqual(['hoje']);
    definirConta('ana');
    expect([...tutoriaisVistos()]).toEqual(['hoje']);
    expect(localStorage.getItem('trainingapp.tutoriaisVistos')).toBeNull();
    definirConta('bia');
    expect(tutoriaisVistos().size).toBe(0);
  });
});
