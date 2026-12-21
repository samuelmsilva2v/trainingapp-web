import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { EscolherDiaDialogo } from './escolher-dia-dialogo';

function abrir() {
  const close = vi.fn();
  TestBed.configureTestingModule({
    imports: [EscolherDiaDialogo],
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: { atual: 1, dias: [{ nome: 'Treino A', ordem: 0, exercicios: 1 }, { nome: 'Treino B', ordem: 1, exercicios: 6 }] } },
      { provide: MatDialogRef, useValue: { close } },
    ],
  });
  const fixture = TestBed.createComponent(EscolherDiaDialogo);
  fixture.detectChanges();
  const opcoes = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.opcao')];
  return { opcoes, close };
}

describe('EscolherDia', () => {
  it('lista os dias com a contagem e marca o atual', () => {
    const { opcoes } = abrir();
    expect(opcoes.map(o => [...o.querySelectorAll('.texto > span')].map(s => s.textContent!.trim()))).toEqual([['Treino A', '1 exercício'], ['Treino B', '6 exercícios']]);
    expect(opcoes[0].querySelector('.atual')).toBeNull();
    expect(opcoes[1].getAttribute('aria-current')).toBe('true');
  });

  it('tocar em outro dia devolve a ordem; no atual, só fecha', () => {
    const { opcoes, close } = abrir();
    opcoes[0].click();
    expect(close).toHaveBeenLastCalledWith(0);
    opcoes[1].click();
    expect(close).toHaveBeenLastCalledWith(undefined);
  });
});
