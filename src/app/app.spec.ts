import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';
import { IntegracaoAndroid } from './core/android/integracao-android';
import { AuthStore } from './core/auth/auth-store';

const CHAVE = 'trainingapp.novidadesVistas';

describe('App', () => {
  let android: IntegracaoAndroid;

  beforeEach(() => {
    localStorage.removeItem(CHAVE);
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] });
    android = TestBed.inject(IntegracaoAndroid);
    android.versaoInstalada = async () => '0.30.0';
    TestBed.inject(AuthStore).iniciado.set(true);
    TestBed.inject(AuthStore).logado.set(true);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.removeItem(CHAVE);
  });

  const publicar = (tag: string) =>
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ tag_name: tag, html_url: 'h', body: '- Uma novidade', assets: [{ name: 'a.apk', browser_download_url: 'https://g/a.apk' }] }),
    }));

  /** Abre o app; `detectChanges` roda os effects, de que a espera do login depende. */
  async function abrir() {
    const fixture = TestBed.createComponent(App);
    const fim = android.verificarAtualizacao();
    await vi.waitFor(async () => {
      fixture.detectChanges();
      await Promise.race([fim, Promise.reject(new Error('verificando'))]);
    });
    fixture.detectChanges();
    return fixture;
  }

  it('versão mais nova troca o app pela tela de atualização, e o voltar fecha o app', async () => {
    publicar('v0.31.0');
    const fixture = await abrir();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('A versão 0.31.0 está disponível');
    expect(tela.textContent).toContain('Uma novidade');
    expect(tela.querySelector('router-outlet')).toBeNull();
    expect(android.novidades()).toBeNull();

    android.fecharApp = vi.fn();
    android.voltar(true);
    expect(android.fecharApp).toHaveBeenCalled();

    // Fora do Android o plugin não existe: é o caminho da falha, que continua bloqueando.
    tela.querySelector('button')!.click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(tela.textContent).toContain('Baixar pelo navegador');
    });
    expect(tela.querySelector('router-outlet')).toBeNull();
  });

  it('sem rede o app abre normalmente', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sem rede')));
    const fixture = await abrir();
    expect((fixture.nativeElement as HTMLElement).querySelector('router-outlet')).not.toBeNull();
  });

  it('já atualizado, mostra a nota uma vez', async () => {
    publicar('v0.30.0');
    localStorage.setItem(CHAVE, '0.29.0');
    const fixture = await abrir();
    const folha = document.querySelector('app-novidades-dialogo')!;
    expect(folha.textContent).toContain('Uma novidade');
    expect(folha.textContent).toContain('Atualizado para 0.30.0');
    folha.querySelector('button')!.click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(localStorage.getItem(CHAVE)).toBe('0.30.0');
    });

    await android.verificarAtualizacao();
    expect(android.novidades()).toBeNull();
  });

  it('sem registro, logado vê a nota e instalação nova não', async () => {
    publicar('v0.30.0');
    TestBed.inject(AuthStore).logado.set(false);
    await abrir();
    expect(android.novidades()).toBeNull();
    expect(localStorage.getItem(CHAVE)).toBe('0.30.0');

    localStorage.removeItem(CHAVE);
    TestBed.inject(AuthStore).logado.set(true);
    await abrir();
    expect(android.novidades()?.versao).toBe('0.30.0');
  });
});
