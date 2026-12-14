import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { MaestriaExercicio, MaestriaGrupo } from '../core/maestria';
import { GrupoFolha, GrupoFolhaDados } from './grupo-folha';

const peito: MaestriaGrupo = { grupo: 'PEITO', series: 52, nivel: 3, seriesInicioNivel: 52, seriesProximoNivel: 80, diasSemTreino: 5 };
/** {@code noPeriodo}: séries no período; null = não feito nele. */
const ex = (nome: string, series: number, selo: MaestriaExercicio['selo'], seriesProximoSelo: number | null, noPeriodo: number | null): MaestriaExercicio => ({
  exercicioId: nome, nome, grupo: 'PEITO', series, selo, seriesProximoSelo,
  periodo: noPeriodo === null ? null
    : { series: noPeriodo, cargaMaxima: 80, ultimaCarga: 72.5, repsMaximas: 10, ultimasReps: 8, ultimoTreino: '2026-11-28', pesoCorporal: false },
});

describe('GrupoFolha', () => {
  const navigate = vi.fn(() => Promise.resolve(true));
  const close = vi.fn();

  function abrir(dados: GrupoFolhaDados): HTMLElement {
    TestBed.configureTestingModule({
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: dados },
        { provide: MatDialogRef, useValue: { close } },
        { provide: Router, useValue: { navigate } },
      ],
    });
    const fixture = TestBed.createComponent(GrupoFolha);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('mostra o período, as séries como alvo, as cargas de cada exercício e quanto falta para o próximo selo, sem a barra de nível', () => {
    const el = abrir({
      grupo: peito,
      periodo: 'Últimos 7 dias',
      exercicios: [ex('Supino', 26, 'BRONZE', 50, 6), ex('Crucifixo', 8, null, 10, 2), ex('Flexão', 400, 'PLATINA', null, null)],
    });
    const texto = el.textContent!.replace(/\s+/g, ' ');
    expect(el.querySelector('[role="progressbar"]')).toBeNull();
    expect(texto).not.toContain('Nível do grupo');
    expect(texto).toContain('Últimos 7 dias');
    expect(texto).toMatch(/Séries como alvo\s*8/);
    expect(texto).toContain('5 dias sem treinar');
    expect(texto).toMatch(/6 séries · máx\. 80 kg · última 72,5 kg em 28\/11\s*Faltam 24 para a Prata/);
    expect(texto).toMatch(/2 séries · máx\. 80 kg · última 72,5 kg em 28\/11\s*Faltam 2 para o Bronze/);
    // Feito fora do período: some da folha, mesmo com selo.
    expect(texto).not.toContain('Flexão');
  });

  it('separa alvo de auxiliar com as séries reais, sem multiplicar pelo peso, e o peso corporal em reps', () => {
    const triceps: MaestriaGrupo = { grupo: 'TRICEPS', series: 36.5, nivel: 2, seriesInicioNivel: 29, seriesProximoNivel: 52, diasSemTreino: 1 };
    const el = abrir({
      grupo: triceps,
      periodo: 'Todo o histórico',
      exercicios: [
        { ...ex('Tríceps pulley', 18, 'BRONZE', 50, 18), grupo: 'TRICEPS' },
        { ...ex('Supino reto', 30, 'BRONZE', 50, 30), secundarios: [{ grupo: 'OMBROS', peso: 0.5 }, { grupo: 'TRICEPS', peso: 0.5 }] },
        {
          ...ex('Mergulho', 7, null, 10, 7), grupo: 'PEITO', secundarios: [{ grupo: 'TRICEPS', peso: 0.5 }],
          periodo: { series: 7, cargaMaxima: null, ultimaCarga: null, repsMaximas: 15, ultimasReps: 12, ultimoTreino: '2026-11-20', pesoCorporal: true },
        },
      ],
    });
    const texto = el.textContent!.replace(/\s+/g, ' ');
    expect(texto).toMatch(/Séries como alvo\s*18/);
    expect(texto).toMatch(/Como alvo.*Tríceps pulley.*Como auxiliar.*Supino reto\s*30 séries · máx\. 80 kg.*Mergulho\s*7 séries · máx\. 15 reps · última 12 reps em 20\/11/);
    expect(texto).not.toContain('×');
  });

  it('grupo nunca treinado oferece incluir num plano', () => {
    const el = abrir({
      grupo: { ...peito, series: 0, nivel: 1, seriesInicioNivel: 0, seriesProximoNivel: 29, diasSemTreino: null }, exercicios: [], periodo: 'Todo o histórico',
    });
    el.querySelector<HTMLButtonElement>('.btn-secundario')!.click();
    expect(close).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/planos']);
  });

  it('com exercícios só fora do período, avisa sem oferecer incluir num plano', () => {
    const el = abrir({ grupo: peito, exercicios: [ex('Supino', 26, 'BRONZE', 50, null)], periodo: 'Últimos 7 dias' });
    expect(el.textContent).toContain('Nenhum exercício deste grupo no período.');
    expect(el.querySelector('.btn-secundario')).toBeNull();
  });
});
