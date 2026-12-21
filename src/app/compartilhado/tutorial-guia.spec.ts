import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { tutoriaisVistos } from '../core/tutorial';
import { TutorialGuia } from './tutorial-guia';

@Component({ template: `<div data-tour="hoje-status">nível</div><button data-tour="hoje-acao">começar</button>` })
class TelaHoje {}

@Component({ selector: 'app-outra', template: `<p>outra</p>` })
class Outra {}

@Component({ imports: [RouterOutlet, TutorialGuia], template: `<router-outlet /><app-tutorial-guia />` })
class Raiz {}

const quadro = () => new Promise(r => requestAnimationFrame(r));

async function abrir() {
  localStorage.clear();
  Element.prototype.scrollIntoView = () => undefined; // o jsdom não implementa
  TestBed.configureTestingModule({
    providers: [provideRouter([{ path: 'hoje', component: TelaHoje }, { path: 'outra', component: Outra }])],
  });
  const fixture = TestBed.createComponent(Raiz);
  document.body.appendChild(fixture.nativeElement);
  await TestBed.inject(Router).navigateByUrl('/hoje');
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  // O guia confere a tela num requestAnimationFrame depois de renderizar.
  for (let i = 0; i < 5 && !el.querySelector('.tutorial'); i++) {
    await fixture.whenStable();
    await quadro();
    fixture.detectChanges();
  }
  const botao = (texto: string) => [...el.querySelectorAll<HTMLButtonElement>('.tutorial button')].find(b => b.textContent!.includes(texto));
  const clicar = (texto: string) => {
    botao(texto)!.click();
    fixture.detectChanges();
  };
  return { el, fixture, botao, clicar };
}

describe('TutorialGuia', () => {
  afterEach(() => document.body.replaceChildren());

  it('na primeira visita abre o tutorial da tela, passo a passo, e marca como visto', async () => {
    const { el, botao, clicar } = await abrir();
    expect(el.querySelector('.rotulo')!.textContent).toContain('1 de 3');
    expect(el.querySelector('.fundo')).not.toBeNull(); // passo sem alvo: no centro
    expect(tutoriaisVistos().has('hoje')).toBe(true);

    clicar('Próximo');
    expect(el.querySelector('.rotulo')!.textContent).toContain('2 de 3');
    expect(el.querySelector('.furo')).not.toBeNull(); // recorta o alvo

    clicar('Próximo');
    expect(botao('Pular')).toBeUndefined();
    clicar('Entendi');
    expect(el.querySelector('.tutorial')).toBeNull();
  });

  it('pular fecha na hora', async () => {
    const { el, clicar } = await abrir();
    clicar('Pular');
    expect(el.querySelector('.tutorial')).toBeNull();
  });

  it('Esc fecha', async () => {
    const { el, fixture } = await abrir();
    el.querySelector('.tutorial')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.querySelector('.tutorial')).toBeNull();
  });

  it('sair da tela no meio encerra o tutorial', async () => {
    const { el, fixture } = await abrir();
    await TestBed.inject(Router).navigateByUrl('/outra');
    fixture.detectChanges();
    expect(el.querySelector('.tutorial')).toBeNull();
  });
});
