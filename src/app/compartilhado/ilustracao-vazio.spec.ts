import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { IlustracaoVazio, textoVazioDoTema } from './ilustracao-vazio';

@Component({
  imports: [IlustracaoVazio],
  template: `<app-ilustracao-vazio><span class="padrao">event_busy</span></app-ilustracao-vazio>`,
})
class Hospedeiro {}

function render(tema?: string): HTMLElement {
  if (tema) document.documentElement.dataset['tema'] = tema;
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('IlustracaoVazio', () => {
  afterEach(() => delete document.documentElement.dataset['tema']);

  it('sem tema com arte própria mostra o ícone da tela e o texto padrão', () => {
    expect(render().querySelector('.padrao')).not.toBeNull();
    expect(textoVazioDoTema()).toBeNull();
  });

  it.each([
    ['commando-mata', 'svg', 'SEM ORDENS NO MOMENTO'],
    ['commando-deserto', 'svg', 'SEM ORDENS NO MOMENTO'],
    ['cyberpunk', '.cursor', 'NENHUM REGISTRO ENCONTRADO'],
    ['electric', 'svg', 'Nenhum treino ainda'],
    ['ignite', 'svg', 'Nenhum treino ainda'],
    ['japao-hokusai', '.onda', 'Nenhum treino ainda'],
    ['japao-sumie', '.pincel', 'Nenhum treino ainda'],
  ])('o tema %s troca o ícone pelo desenho dele e tem texto próprio', (tema, seletor, titulo) => {
    const el = render(tema);
    expect(el.querySelector(seletor)).not.toBeNull();
    expect(el.querySelector('.padrao')).toBeNull();
    expect(textoVazioDoTema()!.titulo).toBe(titulo);
  });
});
