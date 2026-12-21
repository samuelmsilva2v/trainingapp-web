import { TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { ConfiguracoesTreinoDialogo } from './configuracoes-treino-dialogo';

describe('ConfiguracoesTreino', () => {
  it('mostra as opções do treino e fecha pelo X', () => {
    localStorage.clear();
    const close = vi.fn();
    TestBed.configureTestingModule({ providers: [{ provide: MatDialogRef, useValue: { close } }] });
    const fixture = TestBed.createComponent(ConfiguracoesTreinoDialogo);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Passo da carga');
    el.querySelector<HTMLButtonElement>('[aria-label="Fechar"]')!.click();
    expect(close).toHaveBeenCalledOnce();
  });
});
