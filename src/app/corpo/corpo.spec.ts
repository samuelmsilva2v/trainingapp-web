import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { MaestriaApi, PerfilApi } from '../core/api';
import { Maestria } from '../core/maestria';
import { CorpoPainel } from './corpo';
import { GrupoFolha } from './grupo-folha';

const maestria: Maestria = {
  grupos: [
    { grupo: 'PEITO', series: 30, nivel: 2, seriesInicioNivel: 29, seriesProximoNivel: 52, diasSemTreino: 2 },
    { grupo: 'COSTAS', series: 0, nivel: 1, seriesInicioNivel: 0, seriesProximoNivel: 29, diasSemTreino: null },
    { grupo: 'OMBROS', series: 130, nivel: 5, seriesInicioNivel: 112, seriesProximoNivel: 147, diasSemTreino: 6 },
    { grupo: 'CARDIO', series: 4, nivel: 1, seriesInicioNivel: 0, seriesProximoNivel: 29, diasSemTreino: 10 },
  ],
  exercicios: [{
    exercicioId: 'x1', nome: 'Supino', grupo: 'PEITO', series: 30, selo: 'BRONZE', seriesProximoSelo: 50,
    periodo: { series: 12, cargaMaxima: 80, ultimaCarga: 75, repsMaximas: 10, ultimasReps: 8, ultimoTreino: '2026-11-28', pesoCorporal: false },
  }],
};

describe('CorpoPainel', () => {
  const open = vi.fn();

  function abrir(dados: Maestria = maestria) {
    open.mockClear();
    TestBed.configureTestingModule({
      imports: [CorpoPainel],
      providers: [
        provideRouter([]),
        { provide: MaestriaApi, useValue: { obter: () => of(dados) } },
        { provide: PerfilApi, useValue: { obter: () => of({ modeloCorpo: 'MASCULINO' }) } },
        { provide: MatDialog, useValue: { open } },
      ],
    });
    const fixture = TestBed.createComponent(CorpoPainel);
    fixture.detectChanges();
    return fixture;
  }

  const linhas = (el: HTMLElement) => [...el.querySelectorAll('.linha')].map(l => l.textContent!.replace(/\s+/g, ' ').trim());

  it('pinta o grupo pelos dias sem treino e, no modo Volume, pelas séries por semana', () => {
    const fixture = abrir();
    const el = fixture.nativeElement as HTMLElement;
    const peito = () => el.querySelector('path[aria-label^="Peito"]')!;
    expect(peito().getAttribute('class')).toBe('f-em-dia');

    el.querySelectorAll<HTMLButtonElement>('.modo')[1].click();
    fixture.detectChanges();
    // 12 séries nos 7 dias: 12 por semana, na faixa de 10 a 20.
    expect(peito().getAttribute('class')).toBe('v-3');
    expect(el.querySelector('path[aria-label^="Ombros"]')!.getAttribute('class')).toBe('v-0');
  });

  it('lista os treinados do mais recente ao mais parado e, no modo Volume, do maior volume ao menor', () => {
    const fixture = abrir();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#titulo-grupos')!.textContent).toBe('Do mais recente ao mais parado');
    expect(linhas(el)).toEqual([
      'Peito 2 dias sem treinar · 12 séries chevron_right',
      'Ombros 6 dias sem treinar chevron_right',
      'Cardio 10 dias sem treinar chevron_right',
    ]);
    expect(el.querySelector('.nunca')!.textContent).toContain('Sem treino: Costas.');

    el.querySelectorAll<HTMLButtonElement>('.modo')[1].click();
    fixture.detectChanges();
    expect(linhas(el)).toEqual(['Peito 12 séries por semana chevron_right']);
    expect(el.querySelector('.nunca')!.textContent).toContain('Sem séries no período: Costas, Ombros, Cardio.');
  });

  it('o Volume é por semana: troca "Tudo" pelos últimos 7 dias e esconde a opção', () => {
    const fixture = abrir();
    const el = fixture.nativeElement as HTMLElement;
    const opcoes = () => [...el.querySelectorAll('.periodo .opcao')].map(b => b.textContent!.trim());
    expect(opcoes()[0]).toBe('Tudo');
    el.querySelectorAll<HTMLButtonElement>('.modo')[1].click();
    fixture.detectChanges();
    expect(opcoes()).not.toContain('Tudo');
    expect(el.querySelector('.periodo [aria-pressed="true"]')!.textContent).toContain('7 dias');
  });

  it('o botão inverte a ordem nos dois modos', () => {
    const fixture = abrir();
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('[aria-label="Inverter a ordem da lista"]')!.click();
    fixture.detectChanges();
    expect(el.querySelector('#titulo-grupos')!.textContent).toBe('Do mais parado ao mais recente');
    expect(linhas(el)[0]).toBe('Cardio 10 dias sem treinar chevron_right');

    el.querySelectorAll<HTMLButtonElement>('.modo')[1].click();
    fixture.detectChanges();
    expect(el.querySelector('#titulo-grupos')!.textContent).toBe('Do menor volume ao maior');
  });

  it('tocar no grupo, no mapa ou na lista, abre a folha com os exercícios dele e o título como nome do diálogo', () => {
    const el = abrir().nativeElement as HTMLElement;
    el.querySelector<SVGPathElement>('path[aria-label^="Peito"]')!.dispatchEvent(new MouseEvent('click'));
    expect(open).toHaveBeenCalledWith(GrupoFolha, expect.objectContaining({
      ariaLabelledBy: 'titulo-grupo',
      data: { grupo: maestria.grupos[0], exercicios: maestria.exercicios, periodo: 'Todo o histórico' },
    }));

    open.mockClear();
    el.querySelectorAll<HTMLButtonElement>('.linha')[1].click();
    expect(open.mock.calls[0][1].data.grupo.grupo).toBe('OMBROS');
  });

  it('a folha do grupo recebe também os exercícios em que ele é auxiliar', () => {
    const comAuxiliar: Maestria = {
      grupos: [...maestria.grupos, { grupo: 'TRICEPS', series: 15, nivel: 1, seriesInicioNivel: 0, seriesProximoNivel: 29, diasSemTreino: 2 }],
      exercicios: [{ ...maestria.exercicios[0], secundarios: [{ grupo: 'TRICEPS', peso: 0.5 }] }],
    };
    const el = abrir(comAuxiliar).nativeElement as HTMLElement;
    [...el.querySelectorAll<HTMLButtonElement>('.linha')].find(b => b.textContent!.includes('Tríceps'))!.click();
    expect(open.mock.calls[0][1].data.exercicios.map((e: { nome: string }) => e.nome)).toEqual(['Supino']);
  });

  it('sem histórico, oferece ir para a Hoje', () => {
    const vazio: Maestria = { grupos: [maestria.grupos[1]], exercicios: [] };
    const el = abrir(vazio).nativeElement as HTMLElement;
    expect(el.querySelector('.vazio')!.textContent).toContain('Conclua um treino para acender o mapa.');
    expect(el.querySelector('.vazio a')!.getAttribute('href')).toBe('/hoje');
  });

  it('o período pede à API só aquele intervalo e a lista mostra as séries como alvo nele', () => {
    const obter = vi.fn(() => of(maestria));
    TestBed.configureTestingModule({
      imports: [CorpoPainel],
      providers: [
        provideRouter([]),
        { provide: MaestriaApi, useValue: { obter } },
        { provide: PerfilApi, useValue: { obter: () => of({}) } },
        { provide: MatDialog, useValue: { open } },
      ],
    });
    const fixture = TestBed.createComponent(CorpoPainel);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(obter).toHaveBeenLastCalledWith(null, null);
    expect(linhas(el)[0]).toBe('Peito 2 dias sem treinar · 12 séries chevron_right');

    [...el.querySelectorAll<HTMLButtonElement>('.periodo .opcao')].find(b => b.textContent!.includes('7 dias'))!.click();
    fixture.detectChanges();
    const [de, ate] = obter.mock.lastCall as unknown as [string, string];
    expect((new Date(`${ate}T00:00`).getTime() - new Date(`${de}T00:00`).getTime()) / 86_400_000).toBe(6);
    expect(el.querySelector('.periodo [aria-pressed="true"]')!.textContent).toContain('7 dias');

    el.querySelector<SVGPathElement>('path[aria-label^="Peito"]')!.dispatchEvent(new MouseEvent('click'));
    expect(open.mock.lastCall![1].data.periodo).toBe('Últimos 7 dias');
  });
});
