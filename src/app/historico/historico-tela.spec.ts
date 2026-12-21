import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NEVER, Observable, of, throwError } from 'rxjs';
import { MaestriaApi, SessoesApi } from '../core/api/api';
import { GamificacaoStore } from '../core/dominio/gamificacao-store';
import { SessaoLocal, SessaoResumo } from '../core/api/modelos';
import { HistoricoTela } from './historico-tela';

function sessao(id: string, extra: Partial<SessaoResumo> = {}): SessaoResumo {
  return {
    id,
    planoNome: 'Plano ABC',
    diaNome: `Treino ${id}`,
    estado: 'CONCLUIDA',
    iniciadoEm: '2025-03-10T10:00:00',
    finalizadoEm: '2025-03-10T11:00:00',
    exercicios: 1,
    seriesConcluidas: 3,
    volumeKg: 0,
    xpGanho: 0,
    recordes: 0,
    ...extra,
  };
}

interface Opcoes {
  paginas?: SessaoResumo[][];
  historico?: (pagina: number) => Observable<SessaoResumo[]>;
  obter?: () => Observable<SessaoLocal>;
  excluir?: () => Observable<void>;
  confirma?: boolean;
  visao?: string;
}

function abrir(o: Opcoes = {}) {
  const historico = vi.fn(o.historico ?? ((p: number) => of(o.paginas?.[p] ?? [])));
  const excluir = vi.fn(o.excluir ?? (() => of(undefined)));
  const atualizar = vi.fn();
  const aviso = { open: vi.fn() };
  const dialogo = { open: vi.fn((_c: unknown, _cfg: { data: { mensagem: string } }) => ({ afterClosed: () => of(o.confirma ?? true) })) };
  TestBed.configureTestingModule({
    imports: [HistoricoTela],
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(o.visao ? { visao: o.visao } : {}) } } },
      { provide: SessoesApi, useValue: { historico, obter: o.obter ?? (() => NEVER), excluir } },
      { provide: MaestriaApi, useValue: { obter: () => NEVER } },
      { provide: GamificacaoStore, useValue: { atualizar } },
      { provide: MatDialog, useValue: dialogo },
      { provide: MatSnackBar, useValue: aviso },
    ],
  });
  const fixture = TestBed.createComponent(HistoricoTela);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const clicar = (seletor: string, texto?: string) => {
    const alvo = [...el.querySelectorAll<HTMLElement>(seletor)].find(b => !texto || b.textContent!.includes(texto))!;
    alvo.click();
    fixture.detectChanges();
  };
  return { el, historico, excluir, atualizar, aviso, dialogo, clicar };
}

describe('Historico', () => {
  it('sem treinos convida a ir para Hoje', () => {
    const { el } = abrir();
    expect(el.querySelector('a[href="/hoje"]')).not.toBeNull();
  });

  it('se a primeira página falha, mostra a tela de erro', () => {
    const { el } = abrir({ historico: () => throwError(() => new HttpErrorResponse({ status: 0 })) });
    expect(el.querySelector('app-estado-erro')).not.toBeNull();
  });

  it('agrupa por mês, conta só os concluídos e mostra os selos', () => {
    const { el } = abrir({
      paginas: [[
        sessao('1', { recordes: 2, xpGanho: 40, volumeKg: 1500 }),
        sessao('2', { estado: 'ABANDONADA' }),
        sessao('3', { iniciadoEm: '2025-02-01T10:00:00', finalizadoEm: '2025-02-01T10:30:00' }),
      ]],
    });
    const meses = el.querySelectorAll('.mes');
    expect(meses.length).toBe(2);
    expect(meses[0].querySelector('.mes-topo')!.textContent).toContain('1 treino');
    expect(meses[0].textContent).toContain('2 PR');
    expect(meses[0].textContent).toContain('Abandonado');
    expect(meses[0].textContent).toContain('kg');
  });

  it('com página cheia oferece carregar mais e busca a página seguinte', () => {
    const cheia = Array.from({ length: 20 }, (_, i) => sessao(`a${i}`));
    const { el, historico, clicar } = abrir({ paginas: [cheia, [sessao('b')]] });
    clicar('.mais');
    expect(historico).toHaveBeenLastCalledWith(1, 20);
    expect(el.textContent).toContain('Treino b');
    expect(el.querySelector('.mais')).toBeNull();
  });

  it('os detalhes buscam o treino uma vez e mostram as séries', () => {
    const detalhe = {
      exercicios: [{ id: 'e1', nome: 'Supino', equipamento: 'BARRA', series: [
        { concluida: true, reps: 8, carga: 60, tipo: 'NORMAL' },
        { concluida: false, reps: 8, carga: 60, tipo: 'NORMAL' },
      ] }],
    } as unknown as SessaoLocal;
    const obter = vi.fn(() => of(detalhe));
    const { el, clicar } = abrir({ paginas: [[sessao('1')]], obter });
    clicar('.detalhes');
    expect(el.querySelector('.expandido')!.textContent).toContain('Supino');
    expect(el.querySelector('.expandido')!.textContent).toContain('não feita');
    clicar('.detalhes');
    expect(el.querySelector('.expandido')).toBeNull();
    clicar('.detalhes');
    expect(obter).toHaveBeenCalledOnce();
  });

  it('erro nos detalhes aparece no lugar das séries', () => {
    const { el, clicar } = abrir({
      paginas: [[sessao('1')]],
      obter: () => throwError(() => new HttpErrorResponse({ status: 0 })),
    });
    clicar('.detalhes');
    expect(el.querySelector('.expandido .erro')).not.toBeNull();
  });

  it('apagar confirma, estorna só o XP do treino e relê o XP', () => {
    const s = sessao('1', { xpGanho: 100, xpConquistas: 25, xpDesafios: 20, recordes: 1 });
    const { el, excluir, atualizar, aviso, dialogo, historico, clicar } = abrir({ paginas: [[s]] });
    clicar('.detalhes');
    clicar('.apagar');
    expect(dialogo.open.mock.calls[0][1].data.mensagem).toContain('55 XP e 1 recorde serão estornados');
    expect(excluir).toHaveBeenCalledWith('1');
    expect(atualizar).toHaveBeenCalled();
    expect(historico).toHaveBeenCalledTimes(2);
    expect(aviso.open).toHaveBeenCalledWith('Treino apagado · −55 XP', undefined, { duration: 4000 });
    expect(el.textContent).not.toContain('Treino 1');
  });

  it('apagar cancelado não exclui', () => {
    const { excluir, clicar } = abrir({ paginas: [[sessao('1')]], confirma: false });
    clicar('.detalhes');
    clicar('.apagar');
    expect(excluir).not.toHaveBeenCalled();
  });

  it('falha ao apagar avisa e mantém o treino', () => {
    const { el, aviso, clicar } = abrir({
      paginas: [[sessao('1')]],
      excluir: () => throwError(() => new HttpErrorResponse({ status: 0 })),
    });
    clicar('.detalhes');
    clicar('.apagar');
    expect(aviso.open).toHaveBeenCalledWith(expect.any(String), 'OK', { duration: 6000 });
    expect(el.textContent).toContain('Treino 1');
  });

  it('abre no Corpo pela URL e troca de visão atualizando a URL', () => {
    const { el, clicar } = abrir({ visao: 'corpo' });
    expect(el.querySelector('app-corpo-painel')).not.toBeNull();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    clicar('.visoes .periodo', 'Sessões');
    expect(el.querySelector('app-corpo-painel')).toBeNull();
    expect(navegar).toHaveBeenCalledWith([], { queryParams: { visao: null }, replaceUrl: true });
  });
});
