import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { MaestriaApi, PerfilApi, PesoApi, SessoesApi } from '../core/api';
import { Maestria } from '../core/maestria';
import { GamificacaoStore } from '../core/gamificacao-store';
import { TreinoStore } from '../core/treino-store';
import { HojeTela } from './hoje';

function abrir(
  treinoNoAparelho: boolean,
  gamificacao: object = { dados: signal(null), progresso: signal(0) },
  online?: { maestria: Maestria },
): HTMLElement {
  const semRede = () => throwError(() => new HttpErrorResponse({ status: 0 }));
  TestBed.configureTestingModule({
    imports: [HojeTela],
    providers: [
      provideRouter([]),
      {
        provide: SessoesApi,
        useValue: online ? { hoje: () => of({ planoId: null }), historico: () => of([]) } : { hoje: semRede, historico: semRede },
      },
      { provide: MaestriaApi, useValue: { obter: () => (online ? of(online.maestria) : semRede()) } },
      { provide: PerfilApi, useValue: { obter: semRede } },
      { provide: PesoApi, useValue: { listar: () => of([]) } },
      { provide: GamificacaoStore, useValue: gamificacao },
      { provide: TreinoStore, useValue: { pendenteEnviado: signal(0), abrirDoAparelho: () => treinoNoAparelho } },
    ],
  });
  const fixture = TestBed.createComponent(HojeTela);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('HojeTela', () => {
  it('sem rede oferece continuar o treino guardado no aparelho', () => {
    expect(abrir(true).textContent).toContain('Continuar o treino salvo no aparelho');
  });

  it('sem rede e sem treino no aparelho, só mostra o erro', () => {
    expect(abrir(false).textContent).not.toContain('Continuar o treino salvo no aparelho');
  });

  it('ao voltar para a aba, busca a sequência de novo (na abertura a casca já busca)', () => {
    const atualizar = vi.fn();
    abrir(false, { dados: signal({ streakAtual: 2 }), progresso: signal(0), atualizar });
    expect(atualizar).toHaveBeenCalledOnce();
  });

  it('na abertura, sem dados ainda, deixa a busca para a casca', () => {
    const atualizar = vi.fn();
    abrir(false, { dados: signal(null), progresso: signal(0), atualizar });
    expect(atualizar).not.toHaveBeenCalled();
  });

  describe('card do corpo', () => {
    const grupo = (g: string, series: number, dias: number | null) =>
      ({ grupo: g, series, nivel: 1, seriesInicioNivel: 0, seriesProximoNivel: 29, diasSemTreino: dias }) as Maestria['grupos'][number];

    it('mostra o grupo mais esquecido e abre o Corpo no Histórico', () => {
      const el = abrir(false, undefined, { maestria: { grupos: [grupo('PEITO', 30, 1), grupo('PANTURRILHA', 9, 23)], exercicios: [] } });
      const card = el.querySelector<HTMLAnchorElement>('.corpo-cartao')!;
      expect(card.textContent).toContain('Panturrilha: 23 dias sem treinar');
      expect(card.textContent).toContain('O grupo mais esquecido.');
      expect(card.getAttribute('href')).toBe('/historico?visao=corpo');
    });

    it('sem grupo parado há mais de 4 dias diz que está tudo em dia', () => {
      const el = abrir(false, undefined, { maestria: { grupos: [grupo('PEITO', 30, 4)], exercicios: [] } });
      expect(el.querySelector('.corpo-cartao')!.textContent).toContain('Tudo em dia');
    });

    it('sem histórico o card não aparece', () => {
      const el = abrir(false, undefined, { maestria: { grupos: [grupo('PEITO', 0, null)], exercicios: [] } });
      expect(el.querySelector('.corpo-cartao')).toBeNull();
    });
  });
});
