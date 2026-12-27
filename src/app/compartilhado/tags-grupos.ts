import { Component, computed, input } from '@angular/core';
import { GrupoMuscular, Secundario } from '../core/api/modelos';
import { rotuloGrupo } from '../core/rotulos';

/**
 * Grupos do exercício: o alvo em tag cheia e os auxiliares (sinergistas) com borda, do que mais trabalha ao
 * que menos. O peso fica na explicação e na folha do grupo; aqui ele só decide a ordem.
 */
@Component({
  selector: 'app-tags-grupos',
  template: `
    <span class="so-leitor">{{ leitura() }}</span>
    <span class="t alvo" aria-hidden="true">{{ rotulo(grupo()) }}</span>
    @for (s of secundarios() ?? []; track s.grupo) {
      <span class="t aux" aria-hidden="true">{{ rotulo(s.grupo) }}</span>
    }
  `,
  styles: `
    /* relative: prende o .so-leitor aqui; solto, ele escapa da lista e cria rolagem vazia no diálogo. */
    :host { position: relative; display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px; }
    .t { display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 9999px; font: 600 11px/14px var(--fonte-corpo); white-space: nowrap; }
    .alvo { background: var(--c-primaria); color: var(--c-sobre-primaria); }
    .aux { border: 1px solid color-mix(in srgb, var(--c-texto-2) 55%, transparent); color: var(--c-texto-2); padding: 1px 7px; }
    :host(.compacto) .t { font-size: 10px; line-height: 12px; padding: 1px 6px; }
    :host(.compacto) .aux { padding: 0 5px; }
  `,
})
export class TagsGrupos {
  readonly grupo = input.required<GrupoMuscular>();
  readonly secundarios = input<Secundario[] | undefined>([]);

  protected readonly rotulo = rotuloGrupo;
  protected readonly leitura = computed(() => {
    const aux = (this.secundarios() ?? []).map(s => rotuloGrupo(s.grupo));
    return `Alvo: ${rotuloGrupo(this.grupo())}.` + (aux.length ? ` Auxiliares: ${aux.join(', ')}.` : '');
  });
}
