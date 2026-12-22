import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthApi } from '../core/api/api';
import { AuthStore } from '../core/auth/auth-store';
import { AuthTela } from './auth-tela';
import { GoogleNativo } from '../core/auth/google-nativo';
import { CofreRefresh } from '../core/auth/cofre-refresh';
import { TreinoStore } from '../core/dominio/treino-store';

describe('AuthTela', () => {
  const api = {
    config: vi.fn(() => of({ googleClientId: '' })),
    cadastrar: vi.fn(() => of(undefined)),
    confirmarEmail: vi.fn(() => of(undefined)),
    esqueciSenha: vi.fn(() => of(undefined)),
    redefinirSenha: vi.fn(() => of(undefined)),
    reenviarConfirmacao: vi.fn(() => of(undefined)),
  };
  const auth = { logado: () => false, avisoLogin: signal<string | null>(null), entrar: vi.fn(() => of(undefined)), entrarComGoogleIdToken: vi.fn(() => of(undefined)) };
  const google = { idToken: vi.fn(async () => 'id-token' as string | null) };
  const treino = { enviarPendente: vi.fn(async () => undefined) };
  let noApp = false;

  function abrir(modo: string, token?: string) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthApi, useValue: api },
        { provide: AuthStore, useValue: auth },
        { provide: GoogleNativo, useValue: google },
        { provide: TreinoStore, useValue: treino },
        { provide: CofreRefresh, useValue: { noApp, valor: null } },
        { provide: ActivatedRoute, useValue: { snapshot: { data: { modo }, queryParamMap: convertToParamMap(token ? { token } : {}) } } },
      ],
    });
    const fixture = TestBed.createComponent(AuthTela);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    const digitar = (rotulo: string, valor: string) => {
      const rotuloDoCampo = [...tela.querySelectorAll('label')].find(l => l.textContent!.includes(rotulo))!;
      const campo = tela.querySelector<HTMLInputElement>('#' + rotuloDoCampo.htmlFor)!;
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const enviar = () => {
      tela.querySelector('form')!.dispatchEvent(new Event('submit'));
      fixture.detectChanges();
    };
    return { fixture, tela, digitar, enviar };
  }

  beforeEach(() => vi.clearAllMocks());

  it('entrar: segue o design do Stitch (Definitive Workout Tracker, sem Apple nem convidado) e leva a esqueci a senha e ao cadastro', () => {
    const { tela } = abrir('entrar');
    const texto = tela.textContent ?? '';

    expect(tela.querySelector('.selo')!.textContent).toContain('Definitive Workout Tracker');
    expect(tela.querySelector('.nome')!.textContent).toBe('TrainingApp');
    expect(texto).not.toContain('Heavy Iron');
    expect(texto).not.toContain('Apple');
    expect(texto).not.toContain('Convidado');
    expect(tela.querySelector('.esqueceu')!.getAttribute('href')).toBe('/esqueci-senha');
    expect(tela.querySelector('.cadastre')!.getAttribute('href')).toBe('/cadastrar');
  });

  it('entrar: o olho revela e esconde a senha', () => {
    const { fixture, tela } = abrir('entrar');
    const campo = tela.querySelector<HTMLInputElement>('#campo-senha')!;
    const olho = tela.querySelector<HTMLButtonElement>('.olho')!;
    expect(campo.type).toBe('password');
    expect(olho.getAttribute('aria-label')).toBe('Revelar senha');

    olho.click();
    fixture.detectChanges();
    expect(campo.type).toBe('text');
    expect(olho.getAttribute('aria-label')).toBe('Ocultar senha');

    olho.click();
    fixture.detectChanges();
    expect(campo.type).toBe('password');
  });

  it('entrar: sem client id configurado na API não há botão do Google', () => {
    const { tela } = abrir('entrar');

    expect(tela.querySelector('.botao-google')).toBeNull();
    expect(tela.textContent).not.toContain('ou continue com');
  });

  it('entrar no app: o botão do Google usa o Credential Manager e entrega o ID token à API', async () => {
    noApp = true;
    api.config.mockReturnValueOnce(of({ googleClientId: 'cliente.apps.googleusercontent.com' }));
    const { fixture, tela } = abrir('entrar');
    noApp = false;

    const botao = tela.querySelector<HTMLButtonElement>('.botao-google')!;
    expect(botao.textContent).toContain('Continuar com Google');
    expect(tela.textContent).toContain('ou continue com');

    google.idToken.mockResolvedValueOnce(null); // desistiu no seletor de contas
    botao.click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(tela.querySelector('[role=alert]')?.textContent).toContain('O Google não autorizou');
    });
    expect(auth.entrarComGoogleIdToken).not.toHaveBeenCalled();

    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    botao.click();
    await vi.waitFor(() => expect(auth.entrarComGoogleIdToken).toHaveBeenCalledWith('id-token'));
    expect(google.idToken).toHaveBeenCalledWith('cliente.apps.googleusercontent.com');
    await vi.waitFor(() => expect(navegar).toHaveBeenCalledWith('/hoje'));
  });

  it('entrar no navegador (ng serve): sem botão do Google, mesmo com client id na API', () => {
    api.config.mockClear();
    const { tela } = abrir('entrar');
    expect(tela.querySelector('.botao-google')).toBeNull();
    expect(api.config).not.toHaveBeenCalled();
  });

  it('entrar: o botão fica habilitado, diz o que falta e, completo, envia o treino guardado e vai para o Hoje', async () => {
    const { tela, digitar, enviar } = abrir('entrar');
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const alerta = () => tela.querySelector('[role=alert]')?.textContent ?? '';
    expect(tela.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled).toBe(false);

    enviar();
    expect(alerta()).toContain('Informe um e-mail válido.');
    digitar('E-mail', 'maria@teste.com');
    enviar();
    expect(alerta()).toContain('Informe a senha.');
    expect(auth.entrar).not.toHaveBeenCalled();

    digitar('Senha', 'senha-forte-123');
    enviar();

    expect(auth.entrar).toHaveBeenCalledWith('maria@teste.com', 'senha-forte-123');
    expect(treino.enviarPendente).toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled(); // só depois do envio
    await vi.waitFor(() => expect(navegar).toHaveBeenCalledWith('/hoje'));
  });

  it('entrar: mostra a mensagem da API quando o login falha', () => {
    auth.entrar.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 401, error: { detail: 'E-mail ou senha incorretos' } })) as never);
    const { tela, digitar, enviar } = abrir('entrar');
    digitar('E-mail', 'maria@teste.com');
    digitar('Senha', 'errada');
    enviar();

    expect(tela.querySelector('[role=alert]')!.textContent).toContain('E-mail ou senha incorretos');
  });

  it('entrar: mostra uma vez o aviso de sessão expirada deixado pela abertura do app', () => {
    auth.avisoLogin.set('Sua sessão expirou. Entre de novo.');
    const { tela } = abrir('entrar');
    expect(tela.querySelector('[role=alert]')!.textContent).toContain('Sua sessão expirou. Entre de novo.');
    expect(auth.avisoLogin()).toBeNull();
  });

  /** Preenche o cadastro com dados válidos e a senha dada, sem marcar os termos. */
  function preencherCadastro(digitar: (rotulo: string, valor: string) => void, senha: string, confirmacao = senha) {
    digitar('Como quer ser chamado', 'Maria');
    digitar('E-mail', 'maria@teste.com');
    digitar('Senha', senha);
    digitar('Confirmar', confirmacao);
  }

  it('cadastrar: segue o Stitch (sem card do clube, Apple nem nuvem) com medidor, confirmação e termos', () => {
    const { tela } = abrir('cadastrar');
    const texto = tela.textContent ?? '';

    expect(tela.querySelector('h1')!.textContent).toBe('Criar nova conta');
    expect(texto).toContain('Registre cada quilo, supere suas cargas e atinja novos recordes pessoais.');
    expect(texto).not.toContain('Iron Pulse');
    expect(texto).not.toContain('Definitive Workout');
    expect(texto).not.toContain('Apple');
    expect(texto).not.toContain('Sincronização');
    expect(texto).not.toContain('Desejo receber'); // sem o checkbox de novidades
    expect(tela.querySelector('app-forca-senha')).not.toBeNull();
    expect(tela.querySelector('#campo-confirmacao')).not.toBeNull();
    expect(tela.querySelector('.termos')!.textContent).toContain('Termos de Uso');
    expect(tela.querySelector('.termos a[href="/termos"]')).not.toBeNull();
    expect(tela.querySelector('.termos a[href="/privacidade"]')).not.toBeNull();
    expect(tela.querySelector('.termos')!.textContent).toContain('Política de Privacidade');
    expect(tela.querySelector('.enviar')!.textContent).toContain('Criar minha conta');
    expect(tela.querySelector('.ja-tem-conta a')!.getAttribute('href')).toBe('/entrar');
  });

  it('entrar: conta com e-mail não confirmado oferece reenviar o link', () => {
    auth.entrar.mockReturnValueOnce(throwError(() => new HttpErrorResponse({
      status: 403, error: { detail: 'Confirme seu e-mail pelo link que enviamos.', codigo: 'EMAIL_NAO_CONFIRMADO' },
    })) as never);
    const { fixture, tela, digitar, enviar } = abrir('entrar');
    digitar('E-mail', ' maria@teste.com ');
    digitar('Senha', 'Senha-Forte-123!');
    enviar();
    const reenviar = [...tela.querySelectorAll('button')].find(b => b.textContent!.includes('Reenviar link'))!;
    expect(tela.querySelector('[role=alert]')!.textContent).toContain('Confirme seu e-mail');

    reenviar.click();
    fixture.detectChanges();

    expect(api.reenviarConfirmacao).toHaveBeenCalledWith('maria@teste.com');
    expect(tela.textContent).toContain('Enviamos um novo link para maria@teste.com');
    expect([...tela.querySelectorAll('button')].some(b => b.textContent!.includes('Reenviar link'))).toBe(false);
  });

  it('entrar: outro 403 (fora da lista) não oferece reenviar', () => {
    auth.entrar.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 403, error: { detail: 'Fora da lista' } })) as never);
    const { tela, digitar, enviar } = abrir('entrar');
    digitar('E-mail', 'maria@teste.com');
    digitar('Senha', 'x');
    enviar();

    expect(tela.textContent).not.toContain('Reenviar link');
  });

  it('cadastrar: e-mail inválido ganha o aviso embaixo do campo ao sair dele, sem repetir no fim', () => {
    const { fixture, tela, digitar, enviar } = abrir('cadastrar');
    const campo = tela.querySelector<HTMLInputElement>('#campo-email')!;
    digitar('E-mail', 'emailinvalido');
    expect(tela.textContent).not.toContain('E-mail inválido');

    campo.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(campo.closest('.campo')!.querySelector('.nao-confere')!.textContent).toContain('E-mail inválido.');

    digitar('Como quer ser chamado', 'Maria');
    enviar();
    expect(tela.querySelector('p.erro[role=alert]')).toBeNull();

    digitar('E-mail', 'maria@teste.com');
    expect(tela.textContent).not.toContain('E-mail inválido');
  });

  it('cadastrar: só envia com senha forte, confirmação igual e termos marcados; antes diz o que falta', () => {
    const { fixture, tela, digitar, enviar } = abrir('cadastrar');
    const alerta = () => tela.querySelector('p.erro[role=alert]')?.textContent ?? '';
    const marcarTermos = () => {
      const caixa = tela.querySelector<HTMLInputElement>('.termos input')!;
      caixa.checked = true;
      caixa.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };

    preencherCadastro(digitar, 'fraca');
    enviar();
    expect(alerta()).toContain('A senha ainda não atende a todos os requisitos.');

    preencherCadastro(digitar, 'Senha-Forte-123!', 'Senha-Forte-123?');
    expect(tela.querySelector('.nao-confere')!.textContent).toContain('As senhas não conferem');
    enviar();
    // O aviso fica só embaixo da confirmação, sem repetir no erro do formulário.
    expect(alerta()).toBe('');
    expect(tela.querySelector('.nao-confere')).not.toBeNull();

    preencherCadastro(digitar, 'Senha-Forte-123!');
    expect(tela.querySelector('.nao-confere')).toBeNull();
    enviar();
    expect(alerta()).toContain('Marque que concorda com os Termos de Uso');
    expect(api.cadastrar).not.toHaveBeenCalled();

    marcarTermos();
    enviar();
    expect(api.cadastrar).toHaveBeenCalled();
  });

  it('cadastrar: sem marcar os termos não avança, mesmo com tudo preenchido', () => {
    const { tela, digitar, enviar } = abrir('cadastrar');
    preencherCadastro(digitar, 'Senha-Forte-123!');

    enviar();
    expect(api.cadastrar).not.toHaveBeenCalled();
    expect(tela.querySelector('p.erro[role=alert]')!.textContent).toContain('Marque que concorda com os Termos de Uso');
  });

  it('cadastrar: o medidor acompanha a senha e depois do cadastro pede para abrir o e-mail', () => {
    const { fixture, tela, digitar, enviar } = abrir('cadastrar');
    const medidor = tela.querySelector('app-forca-senha')!;
    expect(medidor.getAttribute('data-forca')).toBe('fraca');

    digitar('Senha', 'Abcdefghi1');
    expect(medidor.getAttribute('data-forca')).toBe('media');
    digitar('Senha', 'Senha-Forte-123!');
    expect(medidor.getAttribute('data-forca')).toBe('forte');
    expect(medidor.textContent).toContain('FORTE');

    preencherCadastro(digitar, 'Senha-Forte-123!');
    const caixa = tela.querySelector<HTMLInputElement>('.termos input')!;
    caixa.checked = true;
    caixa.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    enviar();

    expect(api.cadastrar).toHaveBeenCalledWith({ nome: 'Maria', email: 'maria@teste.com', senha: 'Senha-Forte-123!' });
    expect(tela.querySelector('.sucesso')!.textContent).toContain('maria@teste.com');
    expect(tela.querySelector('form')).toBeNull();
  });

  it('cadastrar: com o Google ativo o botão vem antes do formulário, como "Cadastrar com Google"', () => {
    noApp = true;
    api.config.mockReturnValueOnce(of({ googleClientId: 'cliente.apps.googleusercontent.com' }));
    const { tela } = abrir('cadastrar');
    noApp = false;

    const botao = tela.querySelector('.botao-google')!;
    expect(botao.textContent).toContain('Cadastrar com Google');
    expect(tela.textContent).toContain('ou cadastre com seu e-mail');
    expect(botao.compareDocumentPosition(tela.querySelector('form')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('o e-mail digitado vai do login para "Esqueci a senha" e volta', () => {
    const entrar = abrir('entrar');
    entrar.digitar('E-mail', 'ana@teste.com');
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    entrar.tela.querySelector<HTMLAnchorElement>('a.esqueceu')!.click();
    expect(navegar).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ state: { email: 'ana@teste.com' } }));
    TestBed.resetTestingModule();

    history.replaceState({ email: 'ana@teste.com' }, '');
    const esqueci = abrir('esqueci');
    expect(esqueci.tela.querySelector<HTMLInputElement>('input[type=email]')!.value).toBe('ana@teste.com');
    history.replaceState(null, '');
  });

  it('esqueci a senha: a resposta é a mesma exista a conta ou não', () => {
    const { tela, digitar, enviar } = abrir('esqueci');
    digitar('E-mail', 'qualquer@teste.com');
    enviar();

    expect(api.esqueciSenha).toHaveBeenCalledWith('qualquer@teste.com');
    expect(tela.querySelector('.sucesso')!.textContent).toContain('Se existir uma conta');
  });

  it('redefinir: exige senha forte e confirmação igual e manda o token do link junto com a nova senha', () => {
    const { tela, digitar, enviar } = abrir('redefinir', 'abc123');
    const alerta = () => tela.querySelector('p.erro[role=alert]')?.textContent ?? '';

    digitar('Nova senha', 'fraca');
    digitar('Confirmar', 'fraca');
    enviar();
    expect(alerta()).toContain('A senha ainda não atende a todos os requisitos.');

    digitar('Nova senha', 'Outra-Senha-456!');
    digitar('Confirmar', 'Outra-Senha-456?');
    enviar();
    expect(alerta()).toBe('');
    expect(tela.querySelector('.nao-confere')).not.toBeNull();
    expect(api.redefinirSenha).not.toHaveBeenCalled();

    digitar('Confirmar', 'Outra-Senha-456!');
    enviar();

    expect(api.redefinirSenha).toHaveBeenCalledWith('abc123', 'Outra-Senha-456!');
    expect(tela.querySelector('.sucesso')!.textContent).toContain('Senha redefinida');
  });

  it('confirmar e-mail: confirma sozinho ao abrir o link', () => {
    const { tela } = abrir('confirmar', 'tok');

    expect(api.confirmarEmail).toHaveBeenCalledWith('tok');
    expect(tela.querySelector('.sucesso')!.textContent).toContain('E-mail confirmado');
  });
});
