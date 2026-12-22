import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthApi, PerfilApi } from '../../core/api/api';
import { Perfil } from '../../core/api/modelos';
import { AuthStore } from '../../core/auth/auth-store';
import { CofreRefresh } from '../../core/auth/cofre-refresh';
import { GoogleNativo } from '../../core/auth/google-nativo';
import { TreinoStore } from '../../core/dominio/treino-store';
import { ContaTela } from './conta-tela';

describe('ContaTela', () => {
  const excluirConta = vi.fn(() => of(undefined));
  const google = { idToken: vi.fn(async () => 'id-token-novo' as string | null) };

  function abrir(perfil: Partial<Perfil> | null = {}, config = { googleClientId: '' }, noApp = false) {
    const obter = () => (perfil ? of({ nome: 'Ana', email: 'ana@teste.com', temSenha: false, lembretePesoDias: null, ...perfil }) : throwError(() => new Error()));
    TestBed.configureTestingModule({
      providers: [
        { provide: GoogleNativo, useValue: google },
        { provide: CofreRefresh, useValue: { noApp, valor: null } },
        { provide: PerfilApi, useValue: { obter } },
        { provide: AuthApi, useValue: { config: () => of(config) } },
        { provide: AuthStore, useValue: { excluirConta, sair: () => of(undefined) } },
      ],
    });
    const fixture = TestBed.createComponent(ContaTela);
    fixture.detectChanges();
    return { fixture, tela: fixture.nativeElement as HTMLElement };
  }

  const botoes = (tela: HTMLElement, card: string) =>
    [...tela.querySelectorAll(`[aria-label="${card}"] button`)].map(b => b.textContent!.trim());

  it('Acesso tem e-mail, trocar senha e sair; excluir fica num card separado', () => {
    const { tela } = abrir({ temSenha: true });
    expect(tela.querySelector('.email')!.textContent).toBe('ana@teste.com');
    expect(botoes(tela, 'Acesso')).toEqual(['Trocar senha', 'Sair']);
    expect(botoes(tela, 'Excluir conta')).toEqual(['Excluir conta e apagar dados']);
  });

  it('conta só do Google não tem o que trocar de senha', () => {
    expect(botoes(abrir().tela, 'Acesso')).toEqual(['Sair']);
  });

  it('sem rede ainda dá para sair', () => {
    const { tela } = abrir(null);
    expect(botoes(tela, 'Acesso')).toEqual(['Sair']);
    expect(tela.querySelector('[aria-label="Excluir conta"]')).toBeNull();
    expect(tela.querySelector('app-estado-erro')).not.toBeNull();
  });

  it('voltar leva às Configurações', () => {
    const { tela } = abrir();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    tela.querySelector<HTMLButtonElement>('[aria-label="Voltar"]')!.click();
    expect(navigate).toHaveBeenCalledWith(['/configuracoes']);
  });

  it('excluir com senha: pede confirmação com aviso, só habilita com a senha e manda a senha à API', () => {
    excluirConta.mockClear();
    const { fixture, tela } = abrir({ temSenha: true });
    tela.querySelector<HTMLButtonElement>('.acao.perigo')!.click();
    fixture.detectChanges();

    expect(tela.querySelector('.exclusao')!.textContent).toContain('Não dá para desfazer');
    expect(tela.querySelector('.acao.perigo')).toBeNull(); // a confirmação ocupa o lugar do botão
    const confirmar = tela.querySelector<HTMLButtonElement>('.btn-excluir')!;
    expect(confirmar.disabled).toBe(true);

    const campo = tela.querySelector<HTMLInputElement>('.exclusao input')!;
    campo.value = 'minha-senha';
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(confirmar.disabled).toBe(false);
    tela.querySelector('.exclusao form')!.dispatchEvent(new Event('submit'));

    expect(excluirConta).toHaveBeenCalledWith({ senha: 'minha-senha' });
  });

  it('cancelar a exclusão fecha a confirmação sem apagar nada', () => {
    excluirConta.mockClear();
    const { fixture, tela } = abrir({ temSenha: true });
    tela.querySelector<HTMLButtonElement>('.acao.perigo')!.click();
    fixture.detectChanges();

    [...tela.querySelectorAll<HTMLButtonElement>('.exclusao button')].find(b => b.textContent!.includes('Cancelar'))!.click();
    fixture.detectChanges();

    expect(tela.querySelector('.exclusao')).toBeNull();
    expect(tela.querySelector('.acao.perigo')).not.toBeNull();
    expect(excluirConta).not.toHaveBeenCalled();
  });

  it('conta só do Google: no app confirma com um login novo pelo Credential Manager e manda o ID token', async () => {
    excluirConta.mockClear();
    const { fixture, tela } = abrir({ temSenha: false }, { googleClientId: 'cliente.apps.googleusercontent.com' }, true);
    tela.querySelector<HTMLButtonElement>('.acao.perigo')!.click();
    fixture.detectChanges();
    expect(tela.querySelector('.exclusao input')).toBeNull(); // sem senha para digitar
    const confirmar = tela.querySelector<HTMLButtonElement>('.btn-excluir')!;
    expect(confirmar.disabled).toBe(false);

    confirmar.click();
    await vi.waitFor(() => expect(excluirConta).toHaveBeenCalledWith({ idToken: 'id-token-novo' }));
    expect(google.idToken).toHaveBeenCalledWith('cliente.apps.googleusercontent.com');
  });

  it('conta só do Google no navegador (ng serve): sem Credential Manager, não dá para confirmar', () => {
    const { fixture, tela } = abrir({ temSenha: false }, { googleClientId: 'cliente.apps.googleusercontent.com' });
    tela.querySelector<HTMLButtonElement>('.acao.perigo')!.click();
    fixture.detectChanges();
    expect(tela.querySelector<HTMLButtonElement>('.btn-excluir')!.disabled).toBe(true);
  });
});

describe('ContaTela: Sair', () => {
  function abrir(naoEnviado: boolean, resposta?: boolean) {
    const sair = vi.fn(() => of(undefined));
    const open = vi.fn(() => ({ afterClosed: () => of(resposta) }));
    TestBed.configureTestingModule({
      providers: [
        { provide: PerfilApi, useValue: { obter: () => of({ nome: 'Samuel', email: 'samuel@teste.com', temSenha: true }) } },
        { provide: AuthApi, useValue: { config: () => of({ googleClientId: '' }) } },
        { provide: AuthStore, useValue: { excluirConta: vi.fn(), sair } },
        { provide: MatDialog, useValue: { open } },
        { provide: TreinoStore, useValue: { temTreinoNaoEnviado: () => naoEnviado } },
      ],
    });
    const fixture = TestBed.createComponent(ContaTela);
    fixture.detectChanges();
    const botao = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find(b => b.textContent!.trim() === 'Sair')!;
    botao.click();
    return { sair, open };
  }

  afterEach(() => TestBed.resetTestingModule());

  it('sem treino pendente sai direto', () => {
    const { sair, open } = abrir(false);
    expect(open).not.toHaveBeenCalled();
    expect(sair).toHaveBeenCalledTimes(1);
  });

  it('com treino não enviado pergunta antes e só sai se confirmar', () => {
    let { sair, open } = abrir(true, false);
    expect(open).toHaveBeenCalledTimes(1);
    expect(sair).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    ({ sair } = abrir(true, true));
    expect(sair).toHaveBeenCalledTimes(1);
  });
});
