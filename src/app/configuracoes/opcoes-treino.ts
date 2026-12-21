import { Component, input, signal } from '@angular/core';
import { NO_APP } from '../core/auth/cofre-refresh';
import { PASSOS_CARGA, PassoCarga, lerPassoCarga, salvarPassoCarga } from '../core/dominio/carga';
import { kg } from '../core/formatos';
import { preferenciaPlanoLigada, salvarPreferenciaPlano } from '../core/dominio/plano-sessao';
import { ConfigLembrete, lerLembrete, salvarLembrete } from '../core/android/lembrete';
import { avisoDescansoLigado, salvarAvisoDescanso } from '../core/android/integracao-android';
import { notificacaoTreinoLigada, salvarNotificacaoTreino } from '../core/android/notificacao-treino';

/** Opções de treino, todas guardadas no aparelho (sem API): na tela de Configurações e na folha do treino em andamento. */
@Component({
  selector: 'app-opcoes-treino',
  templateUrl: './opcoes-treino.html',
  styleUrl: './opcoes-treino.scss',
})
export class OpcoesTreino {
  /** O lembrete de treino (horário e dias) não muda nada no treino em andamento: só na tela de Configurações. */
  readonly comLembrete = input(false);
  protected readonly noApp = NO_APP;
  protected readonly kg = kg;
  protected readonly passos = PASSOS_CARGA;
  protected readonly passo = signal<PassoCarga>(lerPassoCarga());
  protected readonly preferenciaPlano = signal(preferenciaPlanoLigada());
  protected readonly lembrete = signal<ConfigLembrete>(lerLembrete());
  protected readonly avisoDescanso = signal(avisoDescansoLigado());
  protected readonly notificacaoTreino = notificacaoTreinoLigada;
  protected readonly diasSemana = [
    { valor: 0, letra: 'D', nome: 'Domingo' },
    { valor: 1, letra: 'S', nome: 'Segunda' },
    { valor: 2, letra: 'T', nome: 'Terça' },
    { valor: 3, letra: 'Q', nome: 'Quarta' },
    { valor: 4, letra: 'Q', nome: 'Quinta' },
    { valor: 5, letra: 'S', nome: 'Sexta' },
    { valor: 6, letra: 'S', nome: 'Sábado' },
  ];

  protected mudarPasso(passo: PassoCarga): void {
    this.passo.set(passo);
    salvarPassoCarga(passo);
  }

  protected alternarPreferenciaPlano(): void {
    this.preferenciaPlano.update(ligado => !ligado);
    salvarPreferenciaPlano(this.preferenciaPlano());
  }

  /** Aviso de fim do descanso: desligar cancela o aviso já agendado. */
  protected alternarAvisoDescanso(): void {
    this.avisoDescanso.update(ligado => !ligado);
    salvarAvisoDescanso(this.avisoDescanso());
  }

  /** Notificação fixa do treino: some ou volta na hora (ver notificacao-treino.ts). */
  protected alternarNotificacaoTreino(): void {
    salvarNotificacaoTreino(!this.notificacaoTreino());
  }

  protected alterarLembrete(mudanca: Partial<ConfigLembrete>): void {
    this.lembrete.update(atual => ({ ...atual, ...mudanca }));
    void salvarLembrete(this.lembrete());
  }

  protected mudarHora(hora: string): void {
    if (/^\d{2}:\d{2}$/.test(hora)) this.alterarLembrete({ hora });
  }

  protected alternarDia(dia: number): void {
    const dias = this.lembrete().dias;
    this.alterarLembrete({ dias: dias.includes(dia) ? dias.filter(d => d !== dia) : [...dias, dia].sort() });
  }
}
