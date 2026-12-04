import { Component, computed, input, output } from '@angular/core';
import { CORPO_COSTAS, CORPO_FRENTE, VIEWBOX_COSTAS, VIEWBOX_FRENTE } from '../core/corpo-svg';
import { MaestriaGrupo, frequencia, intensidade, textoDiasDoGrupo } from '../core/maestria';
import { GrupoMuscular } from '../core/modelos';
import { rotuloGrupo } from '../core/rotulos';

export type ModoMapa = 'frequencia' | 'maestria';

/** Corpo de frente ou de costas pintado por grupo (web#84). Com {@code tocavel}, cada grupo vira um botão. */
@Component({
  selector: 'app-mapa-corpo',
  template: `
    <svg [attr.viewBox]="lado() === 'frente' ? viewFrente : viewCostas" [attr.role]="tocavel() ? null : 'img'"
         [attr.aria-label]="tocavel() ? null : 'Mapa do corpo, ' + (lado() === 'frente' ? 'frente' : 'costas')">
      @for (p of partes(); track $index) {
        @if (p.grupo; as g) {
          <path [attr.d]="p.d" [attr.class]="classe(g)"
                [attr.role]="tocavel() ? 'button' : null" [attr.tabindex]="tocavel() ? 0 : null"
                [attr.aria-label]="tocavel() ? rotulo(g) : null"
                (click)="tocavel() && tocar.emit(g)" (keydown.enter)="tocavel() && tocar.emit(g)" />
        } @else {
          <path [attr.d]="p.d" class="neutro" />
        }
      }
    </svg>
  `,
  styles: `
    :host { display: block; }
    svg { display: block; width: 100%; height: 100%; }
    path { stroke: var(--c-fundo); stroke-width: 2; transition: fill 0.3s; }
    /* Seleção no formato do músculo: o contorno do navegador e o realce do toque seriam a caixa retangular do path. */
    path[role='button'] { cursor: pointer; outline: none; -webkit-tap-highlight-color: transparent; }
    path[role='button']:focus { stroke: var(--c-texto); stroke-width: 6; }
    /* Sem grupo: só o contorno, para não se confundir com músculo nunca treinado. */
    .neutro { fill: none; stroke: var(--c-corpo-nunca); stroke-width: 3; }
    .f-nunca, .m-0 { fill: var(--c-corpo-nunca); }
    .f-parado { fill: var(--c-corpo-parado); }
    .f-minimo { fill: var(--c-corpo-minimo); }
    .f-em-dia, .m-4 { fill: var(--c-corpo-em-dia); }
    .m-1 { fill: var(--c-corpo-m1); }
    .m-2 { fill: var(--c-corpo-m2); }
    .m-3 { fill: var(--c-corpo-m3); }
  `,
})
export class MapaCorpo {
  readonly grupos = input.required<MaestriaGrupo[]>();
  readonly lado = input<'frente' | 'costas'>('frente');
  readonly modo = input<ModoMapa>('frequencia');
  readonly tocavel = input(false);
  readonly tocar = output<GrupoMuscular>();

  protected readonly viewFrente = VIEWBOX_FRENTE;
  protected readonly viewCostas = VIEWBOX_COSTAS;
  protected readonly partes = computed(() => (this.lado() === 'frente' ? CORPO_FRENTE : CORPO_COSTAS));
  private readonly porGrupo = computed(() => new Map(this.grupos().map(g => [g.grupo, g])));

  protected classe(grupo: GrupoMuscular): string {
    const g = this.porGrupo().get(grupo);
    if (!g) return 'f-nunca';
    return this.modo() === 'maestria' ? `m-${intensidade(g)}` : `f-${frequencia(g.diasSemTreino)}`;
  }

  protected rotulo(grupo: GrupoMuscular): string {
    const g = this.porGrupo().get(grupo);
    return `${rotuloGrupo(grupo)}: nível ${g?.nivel ?? 1}, ${textoDiasDoGrupo(g ?? { series: 0, diasSemTreino: null }).toLowerCase()}`;
  }
}
