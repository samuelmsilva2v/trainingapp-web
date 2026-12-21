import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface DadosEscolherDia {
  dias: { nome: string; ordem: number; exercicios: number }[];
  /** Ordem do próximo dia hoje. */
  atual: number;
}

/** Folha "Qual treino fazer?": devolve a ordem do dia tocado; fechar ou tocar no atual devolve nada. */
@Component({
  selector: 'app-escolher-dia-dialogo',
  template: `
    <div class="folha">
      <header class="cabecalho">
        <h2 class="titulo-sm">Qual treino fazer?</h2>
        <button type="button" class="btn-icone" aria-label="Fechar" (click)="ref.close()">
          <span class="icone" aria-hidden="true">close</span>
        </button>
      </header>
      <div class="opcoes">
        @for (d of dados.dias; track d.ordem) {
          <button type="button" class="opcao" [attr.aria-current]="d.ordem === dados.atual ? 'true' : null"
                  (click)="ref.close(d.ordem === dados.atual ? undefined : d.ordem)">
            <span class="texto">
              <span class="nome">{{ d.nome }}</span>
              <span class="suave">{{ d.exercicios }} {{ d.exercicios === 1 ? 'exercício' : 'exercícios' }}</span>
            </span>
            @if (d.ordem === dados.atual) {
              <span class="icone atual" aria-label="Próximo treino">check</span>
            }
          </button>
        }
      </div>
    </div>
  `,
  styles: `
    .folha {
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-height: 80vh;
      padding: 24px 24px calc(24px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
    }
    .cabecalho { display: flex; align-items: center; justify-content: space-between; }
    .opcoes { display: flex; flex-direction: column; gap: 8px; overflow-y: auto; }
    .opcao {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-height: 64px;
      padding: 8px 16px;
      border: 0;
      border-radius: var(--r-md);
      background: var(--c-sup-3);
      color: var(--c-texto);
      text-align: left;
      cursor: pointer;
      &:focus-visible { outline: 2px solid var(--c-destaque); }
    }
    .texto { display: flex; flex-direction: column; }
    .nome { font: 600 16px/24px var(--fonte-corpo); }
    .atual { color: var(--c-destaque); }
  `,
})
export class EscolherDiaDialogo {
  protected readonly dados = inject<DadosEscolherDia>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef<EscolherDiaDialogo, number>);
}
