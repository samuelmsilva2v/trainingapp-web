import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { MaestriaApi, PerfilApi, PesoApi, PlanosApi, SessoesApi } from '../core/api';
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

  describe('escolher outro dia', () => {
    const dia = (nome: string, ordem: number) => ({ id: nome, nome, ordem, exercicios: [] });
    const hojeEm = (ordem: number) => ({ planoId: 'p', planoNome: 'ABC', totalDias: 3, proximoDia: dia(`Treino ${'ABC'[ordem]}`, ordem), sessaoEmAndamento: null });

    function abrirComEscolha(escolha: number | undefined) {
      const escolherProximoDia = vi.fn(() => of(hojeEm(2)));
      const open = vi.fn((_tela: unknown, _config: { data: unknown }) => ({ afterClosed: () => of(escolha) }));
      TestBed.configureTestingModule({
        imports: [HojeTela],
        providers: [
          provideRouter([]),
          { provide: SessoesApi, useValue: { hoje: () => of(hojeEm(0)), historico: () => of([]), escolherProximoDia } },
          { provide: PlanosApi, useValue: { obter: () => of({ dias: [dia('Treino A', 0), dia('Treino B', 1), dia('Treino C', 2)] }) } },
          { provide: MaestriaApi, useValue: { obter: () => of({ grupos: [], exercicios: [] }) } },
          { provide: PerfilApi, useValue: { obter: () => of({ nome: 'Ana' }) } },
          { provide: PesoApi, useValue: { listar: () => of([]) } },
          { provide: GamificacaoStore, useValue: { dados: signal(null), progresso: signal(0) } },
          { provide: TreinoStore, useValue: { pendenteEnviado: signal(0), abrirDoAparelho: () => false } },
        ],
      });
      TestBed.overrideProvider(MatDialog, { useValue: { open } });
      const fixture = TestBed.createComponent(HojeTela);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;
      [...el.querySelectorAll('button')].find(b => b.textContent!.includes('Escolher outro dia'))!.click();
      fixture.detectChanges();
      return { el, open, escolherProximoDia };
    }

    it('abre a folha com os dias do plano e grava o dia tocado', () => {
      const { el, open, escolherProximoDia } = abrirComEscolha(2);
      expect(open.mock.calls[0]![1].data).toEqual({
        atual: 0,
        dias: [{ nome: 'Treino A', ordem: 0, exercicios: 0 }, { nome: 'Treino B', ordem: 1, exercicios: 0 }, { nome: 'Treino C', ordem: 2, exercicios: 0 }],
      });
      expect(escolherProximoDia).toHaveBeenCalledWith(2);
      expect(el.textContent).toContain('Treino C');
    });

    it('fechar a folha não muda nada', () => {
      expect(abrirComEscolha(undefined).escolherProximoDia).not.toHaveBeenCalled();
    });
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
