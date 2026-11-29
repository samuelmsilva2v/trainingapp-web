import { Component, input } from '@angular/core';

/** Tier do exercício (demanda física): 1 a 3 estrelas, que definem o XP base da série. */
@Component({
  selector: 'app-estrelas',
  template: `@for (n of [1, 2, 3]; track n) {<span aria-hidden="true" [class.cheia]="n <= tier()">★</span>}`,
  host: { role: 'img', '[attr.aria-label]': "'Dificuldade ' + tier() + ' de 3'" },
  styles: `
    :host { display: inline-flex; letter-spacing: 1px; font-size: 16px; line-height: 1; color: var(--c-sup-4); white-space: nowrap; }
    .cheia { color: var(--c-destaque); }
  `,
})
export class Estrelas {
  readonly tier = input.required<number>();
}
