import { Component, input } from '@angular/core';

/** As linhas da nota da versão: antes de atualizar (tela de atualização) e depois (folha de novidades). */
@Component({
  selector: 'app-lista-novidades',
  template: `
    <ul>
      @for (linha of nota(); track $index) {
        <li><span class="icone" aria-hidden="true">check</span>{{ linha }}</li>
      }
    </ul>
  `,
  styles: `
    ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
    li { display: flex; gap: 10px; overflow-wrap: anywhere; }
    .icone { flex: none; font-size: 20px; color: var(--c-destaque); }
  `,
})
export class ListaNovidades {
  readonly nota = input.required<string[]>();
}
