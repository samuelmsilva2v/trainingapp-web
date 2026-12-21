import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { throwError } from 'rxjs';
import { PerfilApi } from '../core/api/api';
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
