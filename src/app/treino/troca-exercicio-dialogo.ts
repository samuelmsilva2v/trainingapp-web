import { Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Exercicio } from '../core/api/modelos';
import { MAX_DROPS, ehPesoCorporal, repsDrop } from '../core/dominio/series';
import { ConfigTroca } from './troca';

export interface DadosTroca {
  exercicio: Exercicio;
  /** Nome do exercício que sai (ou, ao adicionar, o que fica antes do novo), para a folha dizer o que acontece. */
  original: string;
  /** Adicionar o exercício depois do atual, em vez de trocar. */
  adicionar?: boolean;
  /** Reps iniciais da 1ª etapa se o drop-set for ligado (as mínimas do exercício original). */
  reps: number;
}

const REPS = { min: 1, max: 100 };

/** Folha "Trocar por": confirma a troca do exercício nesta sessão, como série normal ou como drop-set. */
@Component({
  selector: 'app-troca-exercicio-dialogo',
  templateUrl: './troca-exercicio-dialogo.html',
  styleUrl: './troca-exercicio-dialogo.scss',
})
export class TrocaExercicioDialogo {
  protected readonly dados = inject<DadosTroca>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<TrocaExercicioDialogo, ConfigTroca>);

  protected readonly pesoCorporal = ehPesoCorporal(this.dados.exercicio);
  protected readonly dropSet = signal(false);
  protected readonly reps = signal(this.dados.reps);
  /** Etapas contando a primeira (6 com 3 etapas = 6-8-10), como no editor de plano. */
  protected readonly etapas = signal(2);

  protected readonly sequencia = computed(() => {
    const lista = [this.reps()];
    for (let i = 1; i < this.etapas(); i++) lista.push(repsDrop(lista[i - 1]) ?? 1);
    return lista.slice(0, -1).join(', ') + ' e ' + lista[lista.length - 1];
  });

  protected ajustarReps(sinal: 1 | -1): void {
    this.reps.update(r => Math.min(REPS.max, Math.max(REPS.min, r + sinal)));
  }

  protected ajustarEtapas(sinal: 1 | -1): void {
    this.etapas.update(e => Math.min(MAX_DROPS + 1, Math.max(2, e + sinal)));
  }

  protected confirmar(): void {
    this.ref.close(this.dropSet() ? { drops: this.etapas() - 1, reps: this.reps() } : { drops: 0, reps: this.dados.reps });
  }

  protected fechar(): void {
    this.ref.close();
  }
}
