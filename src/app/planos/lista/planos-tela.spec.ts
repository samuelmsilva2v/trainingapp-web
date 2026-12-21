import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NEVER, Observable, of, throwError } from 'rxjs';
import { PlanosApi } from '../../core/api/api';
import { Plano, PlanoResumo } from '../../core/api/modelos';
import { PlanosTela } from './planos-tela';

const semRede = () => throwError(() => new HttpErrorResponse({ status: 0 }));

const resumo = (id: string, ativo: boolean, quantidadeDias = 2): PlanoResumo =>
  ({ id, nome: `Plano ${id}`, objetivo: null, ativo, quantidadeDias });

const detalhe = {
  dias: [
    { nome: 'A', exercicios: [{ exercicioNome: 'Supino', series: 3 }, { exercicioNome: 'Crucifixo', series: 1 }] },
    { nome: 'B', exercicios: [] },
  ],
} as unknown as Plano;

interface Opcoes {
  planos?: PlanoResumo[];
  listar?: () => Observable<PlanoResumo[]>;
  obter?: () => Observable<Plano>;
  ativar?: () => Observable<unknown>;
  excluir?: () => Observable<void>;
  compartilhar?: () => Observable<{ link: string }>;
  confirma?: boolean;
}

function abrir(o: Opcoes = {}) {
  const api = {
    listar: vi.fn(o.listar ?? (() => of(o.planos ?? []))),
    obter: vi.fn(o.obter ?? (() => of(detalhe))),
    ativar: vi.fn(o.ativar ?? (() => of({}))),
    excluir: vi.fn(o.excluir ?? (() => of(undefined))),
    compartilhar: vi.fn(o.compartilhar ?? (() => of({ link: 'https://x/compartilhado/abc' }))),
  };
  const aviso = { open: vi.fn() };
  TestBed.configureTestingModule({
    imports: [PlanosTela],
    providers: [
      provideRouter([]),
      { provide: PlanosApi, useValue: api },
      { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(o.confirma ?? true) }) } },
      { provide: MatSnackBar, useValue: aviso },
    ],
  });
  const fixture = TestBed.createComponent(PlanosTela);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const clicar = (seletor: string) => {
    el.querySelector<HTMLElement>(seletor)!.click();
    fixture.detectChanges();
  };
  return { el, api, aviso, clicar, fixture };
}

describe('PlanosLista', () => {
  it('sem planos convida a criar o primeiro', () => {
    expect(abrir().el.querySelector('a[href="/planos/novo"]')!.textContent).toContain('Criar plano agora');
  });

  it('falha ao listar mostra a tela de erro', () => {
    expect(abrir({ listar: semRede }).el.querySelector('app-estado-erro')).not.toBeNull();
  });

  it('o plano ativo já abre com o resumo da rotação', () => {
    const { el, api } = abrir({ planos: [resumo('1', true), resumo('2', false, 1)] });
    expect(api.obter).toHaveBeenCalledExactlyOnceWith('1');
    const texto = el.querySelector('.resumo')!.textContent!;
    expect(texto).toContain('Divisão da rotação (AB)');
    expect(texto).toContain('2 exercícios · 4 séries');
    expect(texto).toContain('Supino, Crucifixo');
    expect(texto).toContain('Nenhum exercício ainda.');
    expect(el.querySelector('.ver-resumo')!.textContent).toContain('1 dia');
  });

  it('o resumo fecha e reabre sem buscar de novo', () => {
    const { el, api, clicar } = abrir({ planos: [resumo('1', true)] });
    clicar('.resumo-botao');
    expect(el.querySelector('.resumo')).toBeNull();
    clicar('.resumo-botao');
    expect(api.obter).toHaveBeenCalledOnce();
  });

  it('erro no resumo aparece no lugar dos dias', () => {
    const { el } = abrir({ planos: [resumo('1', true)], obter: semRede });
    expect(el.querySelector('.resumo .erro')).not.toBeNull();
  });

  it('enquanto o resumo carrega, mostra o carregando', () => {
    const { el } = abrir({ planos: [resumo('1', true)], obter: () => NEVER });
    expect(el.querySelector('.resumo app-carregando')).not.toBeNull();
  });

  it('ativar avisa e recarrega a lista', () => {
    const { api, aviso, clicar } = abrir({ planos: [resumo('2', false)] });
    clicar('.ativar');
    expect(api.ativar).toHaveBeenCalledWith('2');
    expect(aviso.open).toHaveBeenCalledWith('"Plano 2" agora é o plano ativo.', undefined, { duration: 3000 });
    expect(api.listar).toHaveBeenCalledTimes(2);
  });

  it('falha ao ativar avisa com OK', () => {
    const { aviso, clicar } = abrir({ planos: [resumo('2', false)], ativar: semRede });
    clicar('.ativar');
    expect(aviso.open).toHaveBeenCalledWith(expect.any(String), 'OK', { duration: 5000 });
  });

  it('excluir confirmado apaga e recarrega', () => {
    const { api, aviso, clicar } = abrir({ planos: [resumo('2', false)] });
    clicar('.excluir');
    expect(api.excluir).toHaveBeenCalledWith('2');
    expect(aviso.open).toHaveBeenCalledWith('Plano excluído.', undefined, { duration: 3000 });
    expect(api.listar).toHaveBeenCalledTimes(2);
  });

  it('excluir cancelado não apaga', () => {
    const { api, clicar } = abrir({ planos: [resumo('2', false)], confirma: false });
    clicar('.excluir');
    expect(api.excluir).not.toHaveBeenCalled();
  });

  it('falha ao excluir avisa com OK', () => {
    const { aviso, clicar } = abrir({ planos: [resumo('2', false)], excluir: semRede });
    clicar('.excluir');
    expect(aviso.open).toHaveBeenCalledWith(expect.any(String), 'OK', { duration: 5000 });
  });

  describe('compartilhar', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('sem folha de compartilhamento copia o link e avisa', async () => {
      const writeText = vi.fn(() => Promise.resolve());
      vi.stubGlobal('navigator', { ...navigator, share: undefined, clipboard: { writeText } });
      const { aviso, clicar, fixture, el } = abrir({ planos: [resumo('2', false)] });
      clicar('.compartilhar');
      expect(el.querySelector<HTMLButtonElement>('.compartilhar')!.disabled).toBe(true);
      await fixture.whenStable();
      await new Promise(r => setTimeout(r));
      fixture.detectChanges();
      expect(writeText).toHaveBeenCalledWith('https://x/compartilhado/abc');
      expect(aviso.open).toHaveBeenCalledWith('Link copiado.', undefined, { duration: 3000 });
      expect(el.querySelector<HTMLButtonElement>('.compartilhar')!.disabled).toBe(false);
    });

    it('com a área de transferência negada, mostra o link para copiar à mão', async () => {
      vi.stubGlobal('navigator', { ...navigator, share: undefined, clipboard: { writeText: () => Promise.reject(new Error('negado')) } });
      const prompt = vi.fn();
      vi.stubGlobal('prompt', prompt);
      const { clicar } = abrir({ planos: [resumo('2', false)] });
      clicar('.compartilhar');
      await new Promise(r => setTimeout(r));
      expect(prompt).toHaveBeenCalledWith('Copie o link do plano:', 'https://x/compartilhado/abc');
    });

    it('falha ao gerar o link avisa e libera o botão', () => {
      const { el, aviso, clicar } = abrir({ planos: [resumo('2', false)], compartilhar: semRede });
      clicar('.compartilhar');
      expect(aviso.open).toHaveBeenCalledWith(expect.any(String), 'OK', { duration: 5000 });
      expect(el.querySelector<HTMLButtonElement>('.compartilhar')!.disabled).toBe(false);
    });
  });
});
