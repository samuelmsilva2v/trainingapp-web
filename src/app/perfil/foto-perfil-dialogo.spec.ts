import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { FotoPerfilDialogo, DadosFotoPerfil } from './foto-perfil-dialogo';

function abrir(dados: DadosFotoPerfil) {
  const close = vi.fn();
  TestBed.configureTestingModule({
    imports: [FotoPerfilDialogo],
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: dados },
      { provide: MatDialogRef, useValue: { close } },
    ],
  });
  const fixture = TestBed.createComponent(FotoPerfilDialogo);
  fixture.detectChanges();
  return { el: fixture.nativeElement as HTMLElement, close, fixture };
}

const botao = (el: HTMLElement, texto: string) =>
  [...el.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent!.includes(texto));

describe('FotoPerfil', () => {
  it('sem foto mostra as iniciais e não oferece remover', () => {
    const { el } = abrir({ url: null, iniciais: 'SM', tipo: 'PADRAO' });
    expect(el.querySelector('.iniciais')!.textContent).toBe('SM');
    expect(botao(el, 'Remover foto')).toBeUndefined();
  });

  it('com foto mostra a imagem; se ela quebra, voltam as iniciais', () => {
    const { el, fixture } = abrir({ url: 'https://lh3/foto', iniciais: 'SM', tipo: 'GOOGLE' });
    const img = el.querySelector('img')!;
    expect(img.getAttribute('src')).toBe('https://lh3/foto');
    img.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('.iniciais')).not.toBeNull();
  });

  it('remover fecha com "remover"; fechar e cancelar fecham sem nada', () => {
    const { el, close } = abrir({ url: 'blob:x', iniciais: 'SM', tipo: 'PROPRIA' });
    botao(el, 'Remover foto')!.click();
    expect(close).toHaveBeenLastCalledWith('remover');
    botao(el, 'Cancelar')!.click();
    el.querySelector<HTMLButtonElement>('[aria-label="Fechar"]')!.click();
    expect(close.mock.calls.slice(1)).toEqual([[], []]);
  });

  it('escolher um arquivo fecha com ele; sem arquivo não fecha', () => {
    const { el, close } = abrir({ url: null, iniciais: 'SM', tipo: 'PADRAO' });
    const [galeria, camera] = el.querySelectorAll<HTMLInputElement>('input[type=file]');
    expect(camera.getAttribute('capture')).toBe('user');

    camera.dispatchEvent(new Event('change'));
    expect(close).not.toHaveBeenCalled();

    const arquivo = new File(['x'], 'foto.jpg', { type: 'image/jpeg' });
    Object.defineProperty(galeria, 'files', { value: [arquivo] });
    galeria.dispatchEvent(new Event('change'));
    expect(close).toHaveBeenCalledWith(arquivo);
  });
});
