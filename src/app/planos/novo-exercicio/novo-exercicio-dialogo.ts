import { Component, computed, inject, signal } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { ExerciciosApi, mensagemErro } from '../../core/api/api';
import { Equipamento, Exercicio, GrupoMuscular } from '../../core/api/modelos';
import { EQUIPAMENTOS, GRUPOS } from '../../core/rotulos';
import { ListaSuspensa } from '../../compartilhado/lista-suspensa';

const NOME_MAX = 150;

@Component({
  selector: 'app-novo-exercicio-dialogo',
  imports: [ListaSuspensa],
  templateUrl: './novo-exercicio-dialogo.html',
  styleUrl: './novo-exercicio-dialogo.scss',
})
export class NovoExercicioDialogo {
  private readonly api = inject(ExerciciosApi);
  private readonly ref = inject(MatDialogRef<NovoExercicioDialogo, Exercicio>);

  protected readonly grupos = GRUPOS;
  protected readonly equipamentos = EQUIPAMENTOS;
  protected readonly nomeMax = NOME_MAX;

  protected readonly nome = signal('');
  protected readonly grupo = signal<GrupoMuscular | null>(null);
  protected readonly equipamento = signal<Equipamento | null>(null);
  /** Auxiliares (sinergistas), na ordem dos toques; nunca o principal. */
  protected readonly secundarios = signal<GrupoMuscular[]>([]);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly podeSalvar = computed(() => {
    const tamanho = this.nome().trim().length;
    return tamanho > 0 && tamanho <= NOME_MAX && this.grupo() !== null && this.equipamento() !== null;
  });

  /** Marca ou desmarca; com 2 marcados, um terceiro toque não faz nada (a dica diz "até 2"). */
  protected alternar(grupo: GrupoMuscular): void {
    this.secundarios.update(lista =>
      lista.includes(grupo) ? lista.filter(g => g !== grupo) : lista.length < 2 ? [...lista, grupo] : lista,
    );
  }

  protected enviar(evento: Event): void {
    evento.preventDefault(); // Enter no campo de nome envia o formulário
    const grupoMuscular = this.grupo();
    const equipamento = this.equipamento();
    if (!this.podeSalvar() || this.salvando() || !grupoMuscular || !equipamento) return;
    this.salvando.set(true);
    this.erro.set(null);
    const secundarios = this.secundarios().filter(g => g !== grupoMuscular);
    this.api.criar({ nome: this.nome().trim(), grupoMuscular, equipamento, secundarios }).subscribe({
      next: exercicio => this.ref.close(exercicio),
      error: e => {
        this.erro.set(mensagemErro(e));
        this.salvando.set(false);
      },
    });
  }

  protected fechar(): void {
    this.ref.close();
  }
}
