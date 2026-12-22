import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { IntegracaoAndroid } from '../core/android/integracao-android';
import { PerfilApi } from '../core/api/api';
import { Perfil } from '../core/api/modelos';
import { GamificacaoStore } from '../core/dominio/gamificacao-store';
import { Casca } from './casca';

describe('Casca', () => {
  let atualizar: ReturnType<typeof vi.fn>;
  let visivel: DocumentVisibilityState;

  beforeEach(() => {
    atualizar = vi.fn();
    visivel = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visivel);
    TestBed.configureTestingModule({
      imports: [Casca],
      providers: [
        provideRouter([]),
        { provide: PerfilApi, useValue: { obter: () => throwError(() => new Error()) } },
        { provide: GamificacaoStore, useValue: { dados: signal(null), progresso: signal(0), atualizar } },
      ],
    });
  });

  afterEach(() => vi.restoreAllMocks());

  function mudarVisibilidade(estado: DocumentVisibilityState): void {
    visivel = estado;
    document.dispatchEvent(new Event('visibilitychange'));
  }

  it('busca a gamificação ao abrir e de novo quando o app volta do segundo plano', () => {
    const fixture = TestBed.createComponent(Casca);
    fixture.detectChanges();
    expect(atualizar).toHaveBeenCalledTimes(1);

    mudarVisibilidade('hidden');
    expect(atualizar).toHaveBeenCalledTimes(1);
    mudarVisibilidade('visible');
    expect(atualizar).toHaveBeenCalledTimes(2);
  });

  it('para de ouvir quando a casca sai da tela', () => {
    const fixture = TestBed.createComponent(Casca);
    fixture.detectChanges();
    fixture.destroy();
    mudarVisibilidade('visible');
    expect(atualizar).toHaveBeenCalledTimes(1);
  });
});

describe('Casca: foto, engrenagem e pergunta do gênero', () => {
  const base: Perfil = { nome: 'Ana Souza', email: 'a@t.com', temSenha: true, lembretePesoDias: null };

  async function abrir(perfil: Partial<Perfil> | null, resposta?: string, rota = '/hoje', bloqueado = false) {
    const open = vi.fn(() => ({ afterClosed: () => of(resposta) }));
    const informarGenero = vi.fn((genero: string) => of({ ...base, genero } as Perfil));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        { provide: PerfilApi, useValue: { obter: () => (perfil ? of({ ...base, ...perfil }) : throwError(() => new Error())), informarGenero } },
        { provide: GamificacaoStore, useValue: { dados: signal(null), progresso: signal(0), atualizar: () => undefined } },
        { provide: MatDialog, useValue: { open } },
      ],
    });
    if (bloqueado) TestBed.inject(IntegracaoAndroid).atualizacao.set({ versao: '9.0.0', url: 'u', nota: [] });
    await TestBed.inject(Router).navigateByUrl(rota);
    const fixture = TestBed.createComponent(Casca);
    fixture.detectChanges();
    return { fixture, tela: fixture.nativeElement as HTMLElement, open, informarGenero };
  }

  beforeEach(() => localStorage.clear());

  it('a foto do Google aparece e, se não carregar, viram as iniciais', async () => {
    const { fixture, tela } = await abrir({ tipoFoto: 'GOOGLE', fotoGoogleUrl: 'https://lh3/foto' });
    const foto = tela.querySelector('a.foto')!;
    expect(foto.getAttribute('href')).toBe('/perfil');
    foto.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(foto.querySelector('img')).toBeNull();
    expect(foto.textContent!.trim()).toBe('AS');
  });

  it('no Perfil a engrenagem entra no lugar da foto e do XP', async () => {
    let { tela } = await abrir({});
    expect(tela.querySelector('.engrenagem')).toBeNull();
    expect(tela.querySelector('a.xp')).not.toBeNull();
    ({ tela } = await abrir({}, undefined, '/perfil'));
    expect(tela.querySelector('.engrenagem')).not.toBeNull();
    expect(tela.querySelector('a.foto')).toBeNull();
    expect(tela.querySelector('a.xp')).toBeNull();
  });

  it('pergunta o gênero a quem não respondeu e grava a resposta', async () => {
    const { open, informarGenero } = await abrir({ genero: null }, 'FEMININO');
    expect(open).toHaveBeenCalledTimes(1);
    expect(informarGenero).toHaveBeenCalledWith('FEMININO');
  });

  it('"Agora não" não grava nada e não pergunta de novo', async () => {
    const { informarGenero } = await abrir({ genero: null });
    expect(informarGenero).not.toHaveBeenCalled();
    expect((await abrir({ genero: null })).open).not.toHaveBeenCalled();
  });

  it('fechada pela atualização obrigatória, pergunta de novo depois', async () => {
    await abrir({ genero: null }, undefined, '/hoje', true);
    expect((await abrir({ genero: null })).open).toHaveBeenCalledTimes(1);
  });

  it('não pergunta a quem já respondeu, com API antiga nem sem rede', async () => {
    for (const perfil of [{ genero: 'OUTRO' as const }, {}, null]) expect((await abrir(perfil)).open).not.toHaveBeenCalled();
  });
});
