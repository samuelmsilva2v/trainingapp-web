import { aplicarTemaConta, gravandoTema, iniciarTema, lerTema, salvarTema } from './tema';

describe('tema', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset['tema'];
    document.head.innerHTML = '<meta name="theme-color" content="#121416">';
  });

  const corDaBarra = () => document.querySelector('meta[name="theme-color"]')?.getAttribute('content');

  it('sem escolha guardada começa no escuro', () => {
    iniciarTema();
    expect(lerTema()).toBe('escuro');
    expect(document.documentElement.dataset['tema']).toBe('escuro');
    expect(corDaBarra()).toBe('#121416');
  });

  it('aplica na inicialização o tema guardado, e valor estranho volta ao padrão', () => {
    localStorage.setItem('trainingapp.tema', 'claro');
    iniciarTema();
    expect(document.documentElement.dataset['tema']).toBe('claro');
    expect(corDaBarra()).toBe('#f4f5f2');

    localStorage.setItem('trainingapp.tema', 'roxo');
    expect(lerTema()).toBe('escuro');
  });

  it('quem tinha "Sistema" guardado (opção removida) volta ao escuro', () => {
    localStorage.setItem('trainingapp.tema', 'sistema');
    iniciarTema();
    expect(document.documentElement.dataset['tema']).toBe('escuro');
    expect(corDaBarra()).toBe('#121416');
  });

  it('escolher guarda no aparelho e já aplica', () => {
    iniciarTema();
    salvarTema('claro');
    expect(localStorage.getItem('trainingapp.tema')).toBe('claro');
    expect(document.documentElement.dataset['tema']).toBe('claro');
  });

  it('com a gravação do tema em andamento, o tema que vem da conta não desfaz a escolha', () => {
    salvarTema('claro');
    gravandoTema(true);
    expect(aplicarTemaConta('escuro')).toBe('claro');
    gravandoTema(false);
    expect(aplicarTemaConta('escuro')).toBe('escuro');
  });

  it('tema da conta vence o do aparelho; conta sem tema ou com valor estranho mantém o do aparelho', () => {
    salvarTema('claro');
    expect(aplicarTemaConta(null)).toBe('claro');
    expect(aplicarTemaConta('rosa')).toBe('claro');
    expect(aplicarTemaConta('escuro')).toBe('escuro');
    expect(localStorage.getItem('trainingapp.tema')).toBe('escuro');
  });
});
