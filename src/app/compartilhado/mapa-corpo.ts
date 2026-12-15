import { Component, computed, input, output } from '@angular/core';
import { MODELOS } from '../core/corpo-svg';
import { MaestriaGrupo, faixaVolume, frequencia, textoDiasDoGrupo, textoPorSemana } from '../core/maestria';
import { GrupoMuscular, ModeloCorpo } from '../core/modelos';
import { rotuloGrupo } from '../core/rotulos';

export type ModoMapa = 'frequencia' | 'volume';

/** Corpo de frente ou de costas pintado por grupo (web#84). Com {@code tocavel}, cada grupo vira um botão. */
@Component({
  selector: 'app-mapa-corpo',
  template: `
    <svg [attr.viewBox]="desenho().viewBox" [attr.role]="tocavel() ? null : 'img'"
         [attr.aria-label]="tocavel() ? null : 'Mapa do corpo, ' + (lado() === 'frente' ? 'frente' : 'costas')">
      @for (p of desenho().partes; track $index) {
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
    .f-nunca, .v-0 { fill: var(--c-corpo-nunca); }
    .f-parado { fill: var(--c-corpo-parado); }
    .f-minimo { fill: var(--c-corpo-minimo); }
    .f-em-dia, .v-4 { fill: var(--c-corpo-em-dia); }
    .v-1 { fill: var(--c-corpo-m1); }
    .v-2 { fill: var(--c-corpo-m2); }
    .v-3 { fill: var(--c-corpo-m3); }
  `,
})
export class MapaCorpo {
  readonly grupos = input.required<MaestriaGrupo[]>();
  readonly lado = input<'frente' | 'costas'>('frente');
  readonly modo = input<ModoMapa>('frequencia');
  /** Modo Volume: séries por semana de cada grupo no período. */
  readonly volume = input<Map<GrupoMuscular, number>>(new Map());
  readonly tocavel = input(false);
  readonly modelo = input<ModeloCorpo>('MASCULINO');
  readonly tocar = output<GrupoMuscular>();

  protected readonly desenho = computed(() => MODELOS[this.modelo()][this.lado()]);
  private readonly porGrupo = computed(() => new Map(this.grupos().map(g => [g.grupo, g])));

  protected classe(grupo: GrupoMuscular): string {
    if (this.modo() === 'volume') return `v-${faixaVolume(this.volume().get(grupo) ?? 0)}`;
    const g = this.porGrupo().get(grupo);
    return g ? `f-${frequencia(g.diasSemTreino)}` : 'f-nunca';
  }

  protected rotulo(grupo: GrupoMuscular): string {
    const g = this.porGrupo().get(grupo);
    if (this.modo() === 'volume') return `${rotuloGrupo(grupo)}: ${textoPorSemana(this.volume().get(grupo) ?? 0)}`;
    return `${rotuloGrupo(grupo)}: ${textoDiasDoGrupo(g ?? { series: 0, diasSemTreino: null }).toLowerCase()}`;
  }
}
