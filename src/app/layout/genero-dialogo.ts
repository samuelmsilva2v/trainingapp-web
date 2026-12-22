import { Component, inject } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { guardar, lerArmazenado } from '../core/armazenamento';
import { Genero } from '../core/api/modelos';
import { contaAtual } from '../core/auth/conta';
import { GENEROS } from '../core/rotulos';

const chave = () => `trainingapp.generoPerguntado:${contaAtual() ?? ''}`;

export const generoPerguntado = () => lerArmazenado(chave()) !== null;

export const marcarGeneroPerguntado = () => guardar(chave(), 'sim');

/** Pergunta da primeira entrada: fecha com o gênero tocado, ou sem nada em "Agora não". */
@Component({
  selector: 'app-genero-dialogo',
  template: `
    <div class="folha">
      <h2 class="titulo-sm">Como você se identifica?</h2>
      <p class="suave dica">Usamos na saudação e no desenho do corpo. Dá para mudar depois no Perfil.</p>
      @for (g of generos; track g.valor) {
        <button type="button" class="opcao" (click)="ref.close(g.valor)">{{ g.rotulo }}</button>
      }
      <button type="button" class="btn pular" (click)="ref.close()">Agora não</button>
    </div>
  `,
  styles: `
    .folha {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 24px 24px calc(16px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
    }
    .dica { margin-bottom: 8px; font-size: 12px; line-height: 16px; }
    .opcao {
      height: 56px;
      border: 0;
      border-radius: var(--r-md);
      background: var(--c-sup-3);
      color: var(--c-texto);
      font: 700 16px/24px var(--fonte-corpo);
      &:active { background: var(--c-sup-4); }
    }
    .pular { margin-top: 8px; background: transparent; }
  `,
})
export class GeneroDialogo {
  protected readonly ref = inject(MatDialogRef<GeneroDialogo, Genero>);
  protected readonly generos = GENEROS;
}
