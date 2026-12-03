import { Component, inject } from '@angular/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';

/** Abre a explicação de alvo, auxiliar e isolado (api#53, web#84): seletor, visão Corpo e folha do grupo. */
export function abrirComoContamos(dialogo: MatDialog): void {
  dialogo.open(ComoContamos, {
    panelClass: 'dialogo-folha',
    position: { bottom: '0' },
    width: '512px',
    maxWidth: '100vw',
    ariaLabelledBy: 'titulo-como-contamos',
  });
}

@Component({
  selector: 'app-como-contamos',
  template: `
    <section class="folha">
      <header class="cabecalho">
        <h2 id="titulo-como-contamos" class="titulo-sm">Como os grupos são contados</h2>
        <button type="button" class="btn-icone" aria-label="Fechar" (click)="ref.close()">
          <span class="icone" aria-hidden="true">close</span>
        </button>
      </header>

      <div class="termo">
        <p class="nome"><span class="t alvo">Alvo</span> 1 série</p>
        <p class="suave">O músculo que o exercício mais trabalha.</p>
      </div>
      <div class="termo">
        <p class="nome"><span class="t aux">Auxiliar</span> 0,5 ou 0,25</p>
        <p class="suave">
          Sinergista: ajuda no movimento e cresce menos. Conta 0,5 quando ajuda muito (o ombro no supino) e 0,25 quando
          ajuda pouco (o antebraço na rosca).
        </p>
      </div>
      <div class="termo">
        <p class="nome">Isolado</p>
        <p class="suave">Move uma articulação só, como a cadeira extensora: conta só para o alvo.</p>
      </div>
      <p class="suave">
        Músculos que só seguram a posição (estabilizadores), como os posteriores de coxa no agachamento, não contam.
      </p>
      <p class="exemplo num">3 séries de supino = <b>3</b> para Peito · <b>1,5</b> para Ombros · <b>1,5</b> para Tríceps</p>
      <p class="suave fonte">
        No mapa, um auxiliar de 0,5 também conta como treinado; o de 0,25 só soma no nível. Base: estudos de hipertrofia
        que contam a série indireta como meia série (Pelland et al., 2024).
      </p>
    </section>
  `,
  styles: `
    .folha {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 24px 24px calc(24px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
      max-height: 85dvh;
      overflow-y: auto;
    }
    .cabecalho { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    p { margin: 0; }
    .termo { display: flex; flex-direction: column; gap: 4px; }
    .nome { display: flex; align-items: center; gap: 8px; font-weight: 600; }
    .t { display: inline-flex; padding: 2px 8px; border-radius: 9999px; font: 600 11px/14px var(--fonte-corpo); }
    .alvo { background: var(--c-primaria); color: var(--c-sobre-primaria); }
    .aux { border: 1px solid color-mix(in srgb, var(--c-texto-2) 55%, transparent); color: var(--c-texto-2); padding: 1px 7px; }
    .exemplo { padding: 10px 12px; border-radius: var(--r-sm); background: var(--c-sup-1); }
    .exemplo b { font-weight: 700; }
    .fonte { font-size: 12px; line-height: 16px; }
  `,
})
export class ComoContamos {
  protected readonly ref = inject(MatDialogRef<ComoContamos>);
}
