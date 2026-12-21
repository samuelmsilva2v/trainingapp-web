import { CdkDropList } from '@angular/cdk/drag-drop';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ItemPlano } from '../../core/api/modelos';
import { PlanoEditorTela, definirCampo } from './plano-editor-tela';

const item = {
  exercicioId: 'x',
  series: 3,
  repsMin: 8,
  repsMax: 12,
  cargaAlvo: 60,
  descansoSegundos: 90,
} as ItemPlano;

describe('definirCampo', () => {
  it('guarda a carga digitada com até 2 casas, como no treino, e limita a 1.000 kg', () => {
    expect(definirCampo(item, 'cargaAlvo', 47.5).cargaAlvo).toBe(47.5);
    expect(definirCampo(item, 'cargaAlvo', 21.25).cargaAlvo).toBe(21.25);
    expect(definirCampo(item, 'cargaAlvo', 11.256).cargaAlvo).toBe(11.26);
    expect(definirCampo(item, 'cargaAlvo', 20000).cargaAlvo).toBe(1000);
  });

  it('etapas do drop-set contam a primeira: 2 a 4, gravadas como drops (só o interruptor volta a 0)', () => {
    expect(definirCampo(item, 'etapas', 3).drops).toBe(2); // 6-8-10
    expect(definirCampo(item, 'etapas', 7).drops).toBe(3);
    expect(definirCampo(item, 'etapas', 1).drops).toBe(1);
    expect(definirCampo(item, 'etapas', null).drops).toBe(1);
  });

  it('no drop-set as reps são um número só (as da primeira etapa)', () => {
    const r = definirCampo({ ...item, repsMin: 8, repsMax: 12 }, 'reps', 10);
    expect([r.repsMin, r.repsMax]).toEqual([10, 10]);
  });

    it('carga vazia ou zero vira sem carga alvo', () => {
    expect(definirCampo(item, 'cargaAlvo', null).cargaAlvo).toBeNull();
    expect(definirCampo(item, 'cargaAlvo', 0).cargaAlvo).toBeNull();
  });

  it('limita séries, reps e descanso aos valores da API', () => {
    expect(definirCampo(item, 'series', 99).series).toBe(20);
    expect(definirCampo(item, 'series', 0).series).toBe(1);
    expect(definirCampo(item, 'repsMax', 500).repsMax).toBe(100);
    expect(definirCampo(item, 'descansoSegundos', 5000).descansoSegundos).toBe(1800);
    expect(definirCampo(item, 'descansoSegundos', 0).descansoSegundos).toBeNull();
  });

  it('reps mínimas nunca passam das máximas (e vice-versa)', () => {
    const subiu = definirCampo(item, 'repsMin', 20);
    expect(subiu.repsMin).toBe(20);
    expect(subiu.repsMax).toBe(20);
    const desceu = definirCampo(item, 'repsMax', 5);
    expect(desceu.repsMax).toBe(5);
    expect(desceu.repsMin).toBe(5);
  });
});

describe('PlanoEditor: reordenar dias', () => {
  it('arrastar um dia reordena a rotação e a aba selecionada continua sendo o mesmo dia', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(PlanoEditorTela);
    fixture.detectChanges();
    const tela: HTMLElement = fixture.nativeElement;
    const adicionar = tela.querySelector<HTMLButtonElement>('.novo-dia')!;
    adicionar.click(); // Treino B
    adicionar.click(); // Treino C, já selecionado
    fixture.detectChanges();

    const abas = () => [...tela.querySelectorAll('.dia .nome-aba')].map(a => a.textContent!.trim());
    expect(abas()).toEqual(['Treino A', 'Treino B', 'Treino C']);

    fixture.debugElement
      .query(By.directive(CdkDropList))
      .triggerEventHandler('cdkDropListDropped', { previousIndex: 2, currentIndex: 0 });
    fixture.detectChanges();

    expect(abas()).toEqual(['Treino C', 'Treino A', 'Treino B']);
    expect(tela.querySelector('.dia.sel .nome-aba')!.textContent!.trim()).toBe('Treino C');
  });
});

describe('PlanoEditor: peso corporal', () => {
  it('sem carga alvo nem drop-set; ao salvar, um item antigo vai sem carga e sem drops', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(PlanoEditorTela);
    const editor = fixture.componentInstance as unknown as {
      nome: { set(v: string): void };
      dias: { set(v: unknown): void };
      salvar(): void;
    };
    editor.nome.set('Calistenia');
    editor.dias.set([{ nome: 'Treino A', exercicios: [
      { ...item, exercicioNome: 'Barra fixa', grupoMuscular: 'COSTAS', equipamento: 'PESO_CORPORAL', cargaAlvo: 30, drops: 2 },
    ] }]);
    fixture.detectChanges();
    const tela: HTMLElement = fixture.nativeElement;
    expect(tela.querySelector('[aria-label="Carga alvo em quilos"]')).toBeNull();
    expect(tela.textContent).not.toContain('DROP-SET');
    expect(tela.textContent).not.toContain('1ª etapa');

    editor.salvar();
    const req = TestBed.inject(HttpTestingController).expectOne(r => r.method === 'POST');
    expect(req.request.body.dias[0].exercicios[0]).toEqual(expect.objectContaining({ cargaAlvo: null, drops: 0 }));
  });
});

describe('PlanoEditor: objetivo opcional', () => {
  it('plano novo começa sem objetivo; tocar marca, tocar de novo desmarca, e salva null', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(PlanoEditorTela);
    const editor = fixture.componentInstance as unknown as { nome: { set(v: string): void }; dias: { set(v: unknown): void }; salvar(): void };
    editor.nome.set('ABC');
    editor.dias.set([{ nome: 'Treino A', exercicios: [{ ...item, exercicioNome: 'Supino', grupoMuscular: 'PEITO', equipamento: 'BARRA' }] }]);
    fixture.detectChanges();
    const tela: HTMLElement = fixture.nativeElement;
    const forca = () => [...tela.querySelectorAll<HTMLButtonElement>('.objetivos button')].find(b => b.textContent!.includes('Força'))!;
    expect(tela.querySelectorAll('.objetivos [aria-pressed=true]').length).toBe(0);

    forca().click();
    fixture.detectChanges();
    expect(forca().getAttribute('aria-pressed')).toBe('true');
    forca().click();
    fixture.detectChanges();
    expect(forca().getAttribute('aria-pressed')).toBe('false');

    editor.salvar();
    const req = TestBed.inject(HttpTestingController).expectOne(r => r.method === 'POST');
    expect(req.request.body.objetivo).toBeNull();
  });
});

describe('PlanoEditor: dia sem exercícios', () => {
  function abrir(confirma: boolean) {
    const open = vi.fn(() => ({ afterClosed: () => of(confirma) }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: MatDialog, useValue: { open } }],
    });
    const fixture = TestBed.createComponent(PlanoEditorTela);
    const editor = fixture.componentInstance as unknown as {
      nome: { set(v: string): void };
      dias: { set(v: unknown): void };
      salvar(): void;
    };
    editor.nome.set('ABC');
    editor.dias.set([
      { nome: 'Treino A', exercicios: [{ ...item, exercicioNome: 'Supino', grupoMuscular: 'PEITO', equipamento: 'BARRA' }] },
      { nome: 'Treino B', exercicios: [] },
      { nome: 'Treino C', exercicios: [] },
    ]);
    return { editor, open, http: TestBed.inject(HttpTestingController) };
  }

  it('avisa quais dias estão vazios e só salva se confirmar', () => {
    const recusa = abrir(false);
    recusa.editor.salvar();
    expect(recusa.open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      data: expect.objectContaining({ mensagem: '"Treino B" e "Treino C" não têm exercícios. Salvar assim mesmo?' }),
    }));
    recusa.http.expectNone(r => r.method === 'POST');
    TestBed.resetTestingModule();

    const aceita = abrir(true);
    aceita.editor.salvar();
    aceita.http.expectOne(r => r.method === 'POST');
  });
});

describe('PlanoEditor: drop-set', () => {
  it('a 1ª etapa tem menos reps e cada drop sobe 2 (6 com 3 etapas = 6, 8 e 10)', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(PlanoEditorTela);
    (fixture.componentInstance as unknown as { dias: { set(v: unknown): void } }).dias.set([{ nome: 'Treino A', exercicios: [
      { ...item, exercicioNome: 'Supino', grupoMuscular: 'PEITO', equipamento: 'BARRA', repsMin: 6, repsMax: 6, cargaAlvo: 30, drops: 2 },
    ] }]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.dica-drops')?.textContent).toContain('Etapas: 6, 8 e 10 reps');
  });
});
