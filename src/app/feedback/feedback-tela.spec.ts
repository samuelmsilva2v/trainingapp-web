import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { FeedbackApi, PerfilApi } from '../core/api/api';
import { FeedbackRequest } from '../core/api/modelos';
import { FeedbackTela } from './feedback-tela';

describe('FeedbackTela', () => {
  let resposta: () => Observable<void>;
  const enviar = vi.fn((_: FeedbackRequest) => resposta());
  const navigate = vi.fn(() => Promise.resolve(true));

  function abrir(tela?: string) {
    resposta = () => of(undefined);
    enviar.mockClear();
    navigate.mockClear();
    history.replaceState(tela ? { tela } : null, '');
    TestBed.configureTestingModule({
      providers: [
        { provide: FeedbackApi, useValue: { enviar } },
        { provide: PerfilApi, useValue: { obter: () => of({ nome: 'Samuel', email: 's@teste.com', temSenha: true, lembretePesoDias: null }) } },
        { provide: Router, useValue: { navigate } },
      ],
    });
    const fixture = TestBed.createComponent(FeedbackTela);
    fixture.detectChanges();
    const tela$ = fixture.nativeElement as HTMLElement;
    const digitar = (seletor: string, valor: string) => {
      const campo = tela$.querySelector<HTMLInputElement | HTMLTextAreaElement>(seletor)!;
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const escolher = (rotulo: string) => {
      tela$.querySelector<HTMLButtonElement>('.gatilho')!.click();
      fixture.detectChanges();
      [...tela$.querySelectorAll<HTMLButtonElement>('[role=option]')].find(o => o.textContent!.includes(rotulo))!.click();
      fixture.detectChanges();
    };
    const botao = () => tela$.querySelector<HTMLButtonElement>('button[type=submit]')!;
    const submeter = async () => {
      tela$.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { fixture, tela: tela$, digitar, escolher, botao, submeter };
  }

  it('o nome já vem do perfil; o dropdown abre com as quatro categorias e fecha ao escolher', () => {
    const { fixture, tela, escolher } = abrir();
    expect(tela.querySelector<HTMLInputElement>('input[name=nome]')!.value).toBe('Samuel');
    const gatilho = tela.querySelector<HTMLButtonElement>('.gatilho')!;
    expect(gatilho.textContent).toContain('Selecione…');
    expect(tela.querySelector('[role=listbox]')).toBeNull();

    gatilho.click();
    fixture.detectChanges();
    expect(gatilho.getAttribute('aria-expanded')).toBe('true');
    const opcoes = [...tela.querySelectorAll('[role=option] .valor')].map(o => o.textContent?.trim());
    expect(opcoes).toEqual(['Reportar bug', 'Sugestão de melhoria', 'Nova funcionalidade', 'Outro']);

    // Tocar fora fecha sem escolher.
    tela.querySelector<HTMLElement>('.fundo')!.click();
    fixture.detectChanges();
    expect(tela.querySelector('[role=listbox]')).toBeNull();

    escolher('Sugestão de melhoria');
    expect(tela.querySelector('[role=listbox]')).toBeNull();
    expect(gatilho.textContent).toContain('Sugestão de melhoria');
    expect(gatilho.textContent).toContain('lightbulb');
  });

  it('só envia com nome, categoria e mensagem de 10 a 2.000 caracteres; antes diz o que falta', async () => {
    const { tela, digitar, escolher, botao, submeter } = abrir();
    const alerta = () => tela.querySelector('[role=alert]')?.textContent ?? '';
    expect(botao().disabled).toBe(false);

    digitar('textarea', 'O treino travou ao concluir');
    await submeter();
    expect(alerta()).toContain('Escolha uma categoria.');

    escolher('Reportar bug');
    digitar('textarea', '   curta    ');
    expect(tela.querySelector('.contador')!.textContent).toBe('5/2000');
    await submeter();
    expect(alerta()).toContain('Escreva pelo menos 10 caracteres');

    digitar('input[name=nome]', '   ');
    digitar('textarea', 'O treino travou ao concluir');
    await submeter();
    expect(alerta()).toContain('Informe seu nome.');
    digitar('input[name=nome]', 'Samuel');

    digitar('textarea', 'a'.repeat(2001));
    await submeter();
    expect(alerta()).toContain('passou de 2000 caracteres');
    expect(enviar).not.toHaveBeenCalled();
  });

  it('envia os campos aparados com o contexto, agradece e volta ao Perfil', async () => {
    const { digitar, escolher, submeter } = abrir('/historico');
    digitar('input[name=nome]', '  Samuel S.  ');
    escolher('Sugestão de melhoria');
    digitar('textarea', '  Mostrar o volume por semana  ');

    await submeter();

    expect(enviar).toHaveBeenCalledWith({
      nome: 'Samuel S.',
      categoria: 'MELHORIA',
      mensagem: 'Mostrar o volume por semana',
      plataforma: 'web',
      versaoApp: null,
      tela: '/historico',
      userAgent: navigator.userAgent.slice(0, 500),
    });
    expect(navigate).toHaveBeenCalledWith(['/perfil']);
  });

  it('sem a tela anterior, o contexto vai com tela nula', async () => {
    const { digitar, escolher, submeter } = abrir();
    escolher('Outro');
    digitar('textarea', 'Uma dúvida sobre o app');
    await submeter();
    expect(enviar.mock.calls[0][0].tela).toBeNull();
  });

  it('sem rede: avisa e mantém o texto no formulário', async () => {
    const { tela, digitar, escolher, submeter, botao } = abrir();
    resposta = () => throwError(() => new HttpErrorResponse({ status: 0 }));
    escolher('Reportar bug');
    digitar('textarea', 'O treino travou ao concluir');

    await submeter();

    expect(tela.querySelector('[role=alert]')!.textContent).toContain('Sem conexão. Tente de novo mais tarde.');
    expect(tela.querySelector<HTMLTextAreaElement>('textarea')!.value).toBe('O treino travou ao concluir');
    expect(botao().disabled).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('429: avisa que o limite do dia acabou', async () => {
    const { tela, digitar, escolher, submeter } = abrir();
    resposta = () => throwError(() => new HttpErrorResponse({ status: 429 }));
    escolher('Reportar bug');
    digitar('textarea', 'O treino travou ao concluir');

    await submeter();

    expect(tela.querySelector('[role=alert]')!.textContent).toContain('Limite de envios do dia atingido.');
  });
});
