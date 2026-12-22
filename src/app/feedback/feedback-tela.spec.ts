import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { FeedbackApi } from '../core/api/api';
import { FeedbackRequest } from '../core/api/modelos';
import { FeedbackTela } from './feedback-tela';
import { REDUZIR_IMAGEM } from './imagem';

describe('FeedbackTela', () => {
  let resposta: () => Observable<void>;
  const enviar = vi.fn((_: FeedbackRequest) => resposta());
  const navigate = vi.fn(() => Promise.resolve(true));
  const reduzir = vi.fn(async (arquivo: Blob) => 'data:image/jpeg;base64,' + (arquivo as File).name);

  function abrir(tela?: string) {
    resposta = () => of(undefined);
    enviar.mockClear();
    navigate.mockClear();
    history.replaceState(tela ? { tela } : null, '');
    TestBed.configureTestingModule({
      providers: [
        { provide: FeedbackApi, useValue: { enviar } },
        { provide: REDUZIR_IMAGEM, useValue: reduzir },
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
    const anexar = async (nome: string, tamanho = 10) => {
      const arquivo = new File(['x'], nome, { type: 'image/png' });
      Object.defineProperty(arquivo, 'size', { value: tamanho });
      const campo = tela$.querySelector<HTMLInputElement>('input[type=file]')!;
      Object.defineProperty(campo, 'files', { value: [arquivo], configurable: true });
      campo.dispatchEvent(new Event('change'));
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { fixture, tela: tela$, digitar, escolher, botao, submeter, anexar };
  }

  it('o dropdown abre com as quatro categorias e fecha ao escolher', () => {
    const { fixture, tela, escolher } = abrir();
    const gatilho = tela.querySelector<HTMLButtonElement>('.gatilho')!;
    expect(gatilho.textContent).toContain('Selecione…');
    expect(tela.querySelector('[role=listbox]')).toBeNull();

    gatilho.click();
    fixture.detectChanges();
    expect(gatilho.getAttribute('aria-expanded')).toBe('true');
    const opcoes = [...tela.querySelectorAll('[role=option] .valor')].map(o => o.textContent?.trim());
    expect(opcoes).toEqual(['Reportar bug', 'Sugestão', 'Exercício ou catálogo', 'Outros']);

    // Tocar fora fecha sem escolher.
    tela.querySelector<HTMLElement>('.fundo')!.click();
    fixture.detectChanges();
    expect(tela.querySelector('[role=listbox]')).toBeNull();

    escolher('Sugestão');
    expect(tela.querySelector('[role=listbox]')).toBeNull();
    expect(gatilho.textContent).toContain('Sugestão');
    expect(gatilho.textContent).toContain('lightbulb');
  });

  it('só envia com categoria e mensagem de 10 a 2.000 caracteres; antes diz o que falta', async () => {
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

    digitar('textarea', 'a'.repeat(2001));
    await submeter();
    expect(alerta()).toContain('passou de 2000 caracteres');
    expect(enviar).not.toHaveBeenCalled();
  });

  it('envia os campos aparados com o contexto, agradece e volta ao Perfil', async () => {
    const { digitar, escolher, submeter } = abrir('/historico');
    escolher('Sugestão');
    digitar('textarea', '  Mostrar o volume por semana  ');

    await submeter();

    expect(enviar).toHaveBeenCalledWith({
      categoria: 'SUGESTAO',
      mensagem: 'Mostrar o volume por semana',
      plataforma: 'web',
      versaoApp: null,
      tela: '/historico',
      userAgent: navigator.userAgent.slice(0, 500),
      imagens: [],
    });
    expect(navigate).toHaveBeenCalledWith(['/configuracoes']);
  });

  it('sem a tela anterior, o contexto vai com tela nula', async () => {
    const { digitar, escolher, submeter } = abrir();
    escolher('Outros');
    digitar('textarea', 'Uma dúvida sobre o app');
    await submeter();
    expect(enviar.mock.calls[0][0].tela).toBeNull();
  });

  it('anexa até duas imagens, deixa remover e envia só o base64', async () => {
    const { fixture, tela, digitar, escolher, submeter, anexar } = abrir();
    await anexar('a');
    await anexar('b');
    expect(tela.querySelectorAll('.imagem img').length).toBe(2);
    expect(tela.querySelector('input[type=file]')).toBeNull();

    tela.querySelector<HTMLButtonElement>('[aria-label="Remover imagem 1"]')!.click();
    fixture.detectChanges();
    await anexar('c');

    escolher('Reportar bug');
    digitar('textarea', 'O treino travou ao concluir');
    await submeter();
    expect(enviar.mock.calls[0][0].imagens).toEqual(['b', 'c']);
  });

  it('imagem acima de 10 MB ou ilegível avisa e não entra', async () => {
    const { tela, anexar } = abrir();
    const alerta = () => tela.querySelector('[role=alert]')!.textContent;
    reduzir.mockClear();
    await anexar('grande', 10 * 1024 * 1024 + 1);
    expect(alerta()).toContain('até 10 MB');
    expect(reduzir).not.toHaveBeenCalled();

    reduzir.mockRejectedValueOnce(new Error('formato'));
    await anexar('ruim');
    expect(alerta()).toContain('Não foi possível ler essa imagem');
    expect(tela.querySelector('.imagem')).toBeNull();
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
