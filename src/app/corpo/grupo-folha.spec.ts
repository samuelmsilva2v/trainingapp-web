import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { MaestriaExercicio, MaestriaGrupo } from '../core/maestria';
import { GrupoFolha, GrupoFolhaDados } from './grupo-folha';

const peito: MaestriaGrupo = { grupo: 'PEITO', series: 52, nivel: 3, seriesInicioNivel: 52, seriesProximoNivel: 80, diasSemTreino: 5 };
const ex = (nome: string, series: number, selo: MaestriaExercicio['selo'], seriesProximoSelo: number | null): MaestriaExercicio =>
  ({ exercicioId: nome, nome, grupo: 'PEITO', series, selo, seriesProximoSelo });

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

  it('mostra o nível do grupo, o nível recém-alcançado e quanto falta para o próximo selo', () => {
    const el = abrir({
      grupo: peito,
      exercicios: [ex('Supino', 26, 'BRONZE', 50), ex('Crucifixo', 8, null, 10), ex('Flexão', 400, 'PLATINA', null)],
    });
    const texto = el.textContent!.replace(/\s+/g, ' ');
    expect(texto).toContain('Nível do grupo 3');
    expect(texto).toContain('nível 3 alcançado!');
    expect(texto).toContain('26 séries · faltam 24 para a Prata');
    expect(texto).toContain('8 séries · faltam 2 para o Bronze');
    expect(texto).toContain('400 séries · selo máximo');
  });

  it('separa os exercícios em que o grupo é alvo dos em que é auxiliar, com a conta do peso', () => {
    const triceps: MaestriaGrupo = { grupo: 'TRICEPS', series: 36.5, nivel: 2, seriesInicioNivel: 29, seriesProximoNivel: 52, diasSemTreino: 1 };
    const el = abrir({
      grupo: triceps,
      exercicios: [
        { ...ex('Tríceps pulley', 18, 'BRONZE', 50), grupo: 'TRICEPS' },
        { ...ex('Supino reto', 30, 'BRONZE', 50), secundarios: [{ grupo: 'OMBROS', peso: 0.5 }, { grupo: 'TRICEPS', peso: 0.5 }] },
        { ...ex('Desenvolvimento', 7, null, 10), grupo: 'OMBROS', secundarios: [{ grupo: 'TRICEPS', peso: 0.5 }] },
      ],
    });
    const texto = el.textContent!.replace(/\s+/g, ' ');
    expect(texto).toContain('36,5 séries · faltam 15,5 para o 3');
    expect(texto).toMatch(/Como alvo.*Tríceps pulley.*Como auxiliar.*Supino reto\s*30 séries × 0,5 = 15.*Desenvolvimento\s*7 séries × 0,5 = 3,5/);
  });

  it('grupo nunca treinado oferece incluir num plano', () => {
    const el = abrir({ grupo: { ...peito, series: 0, nivel: 1, seriesInicioNivel: 0, seriesProximoNivel: 29, diasSemTreino: null }, exercicios: [] });
    expect(el.textContent).toContain('faltam 29 para o 2');
    el.querySelector<HTMLButtonElement>('.btn-secundario')!.click();
    expect(close).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/planos']);
  });
});
