import { TestBed } from '@angular/core/testing';
import { TagsGrupos } from './tags-grupos';

describe('TagsGrupos', () => {
  it('mostra o alvo e os auxiliares na ordem e lê "Alvo" e "Auxiliares" para o leitor de tela', () => {
    const fixture = TestBed.createComponent(TagsGrupos);
    fixture.componentRef.setInput('grupo', 'PEITO');
    fixture.componentRef.setInput('secundarios', [{ grupo: 'OMBROS', fator: 0.5 }, { grupo: 'TRICEPS', fator: 0.5 }]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.alvo')!.textContent).toBe('Peito');
    expect([...el.querySelectorAll('.aux')].map(t => t.textContent)).toEqual(['Ombros', 'Tríceps']);
    expect(el.querySelector('.so-leitor')!.textContent).toBe('Alvo: Peito. Auxiliares: Ombros, Tríceps.');
  });

  it('sem auxiliares, só o alvo', () => {
    const fixture = TestBed.createComponent(TagsGrupos);
    fixture.componentRef.setInput('grupo', 'QUADRICEPS');
    fixture.componentRef.setInput('secundarios', undefined);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.so-leitor')!.textContent).toBe('Alvo: Quadríceps.');
  });
});
