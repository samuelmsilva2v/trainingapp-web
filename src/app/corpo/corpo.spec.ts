import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { MaestriaApi } from '../core/api';
import { Maestria } from '../core/maestria';
import { CorpoTela } from './corpo';
import { GrupoFolha } from './grupo-folha';

const maestria: Maestria = {
  grupos: [
    { grupo: 'PEITO', series: 30, nivel: 2, seriesInicioNivel: 29, seriesProximoNivel: 52, diasSemTreino: 2 },
    { grupo: 'COSTAS', series: 0, nivel: 1, seriesInicioNivel: 0, seriesProximoNivel: 29, diasSemTreino: null },
    { grupo: 'CARDIO', series: 4, nivel: 1, seriesInicioNivel: 0, seriesProximoNivel: 29, diasSemTreino: 10 },
    { grupo: 'ABDUTORES', series: 0, nivel: 1, seriesInicioNivel: 0, seriesProximoNivel: 29, diasSemTreino: null },
  ],
  exercicios: [{ exercicioId: 'x1', nome: 'Supino', grupo: 'PEITO', series: 30, selo: 'BRONZE', seriesProximoSelo: 50 }],
};

describe('CorpoTela', () => {
  const open = vi.fn();

  function abrir() {
    open.mockClear();
    TestBed.configureTestingModule({
      imports: [CorpoTela],
      providers: [
        { provide: MaestriaApi, useValue: { obter: () => of(maestria) } },
        { provide: MatDialog, useValue: { open } },
      ],
    });
    const fixture = TestBed.createComponent(CorpoTela);
    fixture.detectChanges();
    return fixture;
  }

  it('pinta o grupo pelos dias sem treino e troca para o nível no modo Maestria', () => {
    const fixture = abrir();
    const el = fixture.nativeElement as HTMLElement;
    const peito = () => el.querySelector('path[aria-label^="Peito"]')!;
    expect(peito().getAttribute('class')).toBe('f-em-dia');

    el.querySelectorAll<HTMLButtonElement>('.modo')[1].click();
    fixture.detectChanges();
    expect(peito().getAttribute('class')).toBe('m-2');
  });

  it('mostra embaixo só os grupos fora do desenho já treinados', () => {
    const el = abrir().nativeElement as HTMLElement;
    const fora = el.querySelector('.fora')!.textContent!;
    expect(fora).toContain('Cardio');
    expect(fora).not.toContain('Abdutores');
  });

  it('tocar no grupo abre a folha com os exercícios dele', () => {
    const el = abrir().nativeElement as HTMLElement;
    el.querySelector<SVGPathElement>('path[aria-label^="Peito"]')!.dispatchEvent(new MouseEvent('click'));
    expect(open).toHaveBeenCalledWith(GrupoFolha, expect.objectContaining({
      data: { grupo: maestria.grupos[0], exercicios: maestria.exercicios },
    }));
  });
});
