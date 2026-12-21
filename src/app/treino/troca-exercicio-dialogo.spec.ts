import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Exercicio } from '../core/api/modelos';
import { DadosTroca, TrocaExercicioDialogo } from './troca-exercicio-dialogo';

const exercicio = (equipamento: string) => ({ id: 'e', nome: 'Remada curvada', equipamento }) as unknown as Exercicio;

function abrir(dados: Partial<DadosTroca> = {}) {
  const close = vi.fn();
  TestBed.configureTestingModule({
    imports: [TrocaExercicioDialogo],
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: { exercicio: exercicio('BARRA'), original: 'Supino', reps: 6, ...dados } },
      { provide: MatDialogRef, useValue: { close } },
    ],
  });
  const fixture = TestBed.createComponent(TrocaExercicioDialogo);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const clicar = (alvo: string, vezes = 1) => {
    const botao = el.querySelector<HTMLElement>(`[aria-label="${alvo}"]`) ??
      [...el.querySelectorAll<HTMLElement>('button')].find(b => b.textContent!.includes(alvo))!;
    for (let i = 0; i < vezes; i++) botao.click();
    fixture.detectChanges();
  };
  const ligarDrop = () => {
    el.querySelector<HTMLInputElement>('input[role=switch]')!.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };
  return { el, close, clicar, ligarDrop };
}

describe('TrocaExercicio', () => {
  it('trocar sem drop-set mantém as séries normais e as reps originais', () => {
    const { el, close, clicar } = abrir();
    expect(el.textContent).toContain('Trocar Supino por');
    clicar('Trocar');
    expect(close).toHaveBeenCalledWith({ drops: 0, reps: 6 });
  });

  it('adicionar explica onde entra e confirma com "Adicionar"', () => {
    const { el, close, clicar } = abrir({ adicionar: true });
    expect(el.textContent).toContain('Entra depois de Supino');
    clicar('Adicionar');
    expect(close).toHaveBeenCalledWith({ drops: 0, reps: 6 });
  });

  it('com drop-set mostra a sequência de reps e devolve etapas − 1 drops', () => {
    const { el, close, clicar, ligarDrop } = abrir();
    ligarDrop();
    expect(el.textContent).toContain('Etapas: 6 e 8 reps');
    clicar('Mais etapas');
    expect(el.textContent).toContain('Etapas: 6, 8 e 10 reps');
    clicar('Mais repetições');
    clicar('Trocar');
    expect(close).toHaveBeenCalledWith({ drops: 2, reps: 7 });
  });

  it('as etapas ficam entre 2 e 4 e as reps entre 1 e 100', () => {
    const { el, close, clicar, ligarDrop } = abrir({ reps: 2 });
    ligarDrop();
    clicar('Menos etapas');
    expect(el.querySelector('.controle .valor')!.textContent).toBe('2');
    clicar('Mais etapas', 5);
    expect(el.querySelector('.controle .valor')!.textContent).toBe('4');
    clicar('Menos repetições', 5);
    clicar('Trocar');
    expect(close).toHaveBeenCalledWith({ drops: 3, reps: 1 });
  });

  it('peso corporal não oferece drop-set', () => {
    expect(abrir({ exercicio: exercicio('PESO_CORPORAL') }).el.querySelector('input[role=switch]')).toBeNull();
  });

  it('cancelar e fechar fecham sem resposta', () => {
    const { close, clicar } = abrir();
    clicar('Cancelar');
    clicar('Fechar');
    expect(close.mock.calls).toEqual([[], []]);
  });
});
