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

  it('grupo nunca treinado oferece incluir num plano', () => {
    const el = abrir({ grupo: { ...peito, series: 0, nivel: 1, seriesInicioNivel: 0, seriesProximoNivel: 29, diasSemTreino: null }, exercicios: [] });
    expect(el.textContent).toContain('faltam 29 para o 2');
    el.querySelector<HTMLButtonElement>('.btn-secundario')!.click();
    expect(close).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/planos']);
  });
});
