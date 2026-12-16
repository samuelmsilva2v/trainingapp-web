import { ExercicioLocal } from '../core/modelos';
import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from '@angular/cdk/drag-drop';
import { Component, computed, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Observable, map } from 'rxjs';
import { ConfirmarDados, ConfirmarDialogo } from '../compartilhado/confirmar-dialogo';
import { seriesFeitas, totalSeries } from '../core/series';
import { TreinoStore } from '../core/treino-store';

export interface DadosLista {
  /** Exercício na tela ao abrir: o "+ Adicionar" entra depois dele. */
  atualId: string;
}

/** Ao fechar: ir para um exercício, ou abrir o seletor para adicionar depois do atual. */
export type ResultadoLista = { ir: string } | { adicionar: true } | undefined;

/** Pergunta antes de tirar um exercício do treino (pela lista ou pelo menu do card). */
export function confirmarRemocao(dialogo: MatDialog, ex: ExercicioLocal): Observable<boolean> {
  // posicaoPlano nulo = adicionado neste treino: não está no plano, então não há mudança a levar para lá.
  const doPlano = ex.posicaoPlano !== null;
  return dialogo
    .open<ConfirmarDialogo, ConfirmarDados, boolean>(ConfirmarDialogo, {
      panelClass: 'dialogo-confirmar',
      data: {
        titulo: 'Remover exercício',
        mensagem: `${ex.nome} sai deste treino.${doPlano ? ' Ao concluir, dá para levar a mudança para o plano.' : ''}`,
        confirmar: 'Remover',
      },
    })
    .afterClosed()
    .pipe(map(ok => ok === true));
}

/** Folha "Exercícios do treino": reordenar arrastando, ir até um exercício, remover e adicionar. Muda a sessão direto no store. */
@Component({
  selector: 'app-exercicios-treino',
  imports: [CdkDropList, CdkDrag, CdkDragHandle],
  templateUrl: './exercicios-treino.html',
  styleUrl: './exercicios-treino.scss',
})
export class ExerciciosTreino {
  protected readonly dados = inject<DadosLista>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef<ExerciciosTreino, ResultadoLista>);
  private readonly dialogo = inject(MatDialog);
  private readonly store = inject(TreinoStore);

  protected readonly seriesFeitas = seriesFeitas;
  protected readonly totalSeries = totalSeries;
  protected readonly sessao = this.store.sessao;
  protected readonly exercicios = computed(() => this.sessao()?.exercicios ?? []);
  protected readonly atual = computed(() => this.exercicios().find(e => e.id === this.dados.atualId) ?? null);

  protected mover(evento: CdkDragDrop<unknown>): void {
    this.store.moverExercicio(evento.previousIndex, evento.currentIndex);
  }

  protected remover(id: string): void {
    const ex = this.exercicios().find(e => e.id === id);
    if (!ex) return;
    confirmarRemocao(this.dialogo, ex).subscribe(ok => {
      const indice = this.exercicios().findIndex(e => e.id === id);
      if (ok && indice !== -1) this.store.removerExercicio(indice);
    });
  }

  protected ir(id: string): void {
    this.ref.close({ ir: id });
  }

  protected adicionar(): void {
    this.ref.close({ adicionar: true });
  }
}
