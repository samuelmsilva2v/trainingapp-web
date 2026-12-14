import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { abrirComoContamos } from '../compartilhado/como-contamos';
import { Router } from '@angular/router';
import {
  DIAS_PERDA_FORCA, MaestriaExercicio, MaestriaGrupo, SELOS, Selo, emRecuperacao, seriesComoAlvo, textoDiasDoGrupo, textoDoPeriodo,
} from '../core/maestria';
import { rotuloGrupo } from '../core/rotulos';

export interface GrupoFolhaDados {
  grupo: MaestriaGrupo;
  exercicios: MaestriaExercicio[];
  /** "Todo o histórico", "Últimos 7 dias"...: os exercícios vêm com o `periodo` desse filtro. */
  periodo: string;
}

const ORDEM: Selo[] = ['BRONZE', 'PRATA', 'OURO', 'PLATINA'];

/** Folha do grupo tocado no mapa ou na lista: séries como alvo no período, dias sem treino e os exercícios com cargas e selo. */
@Component({
  selector: 'app-grupo-folha',
  template: `
    <section class="folha">
      <header class="cabecalho">
        <h2 id="titulo-grupo" class="titulo-sm">{{ nome }}</h2>
        <button type="button" class="btn-icone" aria-label="Fechar" (click)="ref.close()">
          <span class="icone" aria-hidden="true">close</span>
        </button>
      </header>

      <p class="periodo suave">{{ dados.periodo }}</p>
      <div class="quadros">
        <div class="quadro"><span class="suave">Séries como alvo</span><b class="num">{{ seriesAlvo }}</b></div>
        <div class="quadro"><span class="suave">Último treino</span><b>{{ dias }}</b></div>
      </div>
      @if (recuperacao) {
        <p class="aviso suave"><span class="icone" aria-hidden="true">hourglass_top</span> Ainda em recuperação: o ideal são 48 h entre treinos do mesmo grupo.</p>
      } @else if (parado) {
        <p class="aviso alerta"><span class="icone" aria-hidden="true">warning</span> Parado há {{ semanas }} semanas: a força começa a cair.</p>
      }

      @if (comoAlvo.length) {
        <p class="explica suave">
          Os selos contam todo o histórico.
          <button type="button" class="link" (click)="comoFunciona()">Como funciona</button>
        </p>
        <h3 class="rotulo suave">Como alvo</h3>
        <ul class="exercicios">
          @for (e of comoAlvo; track e.exercicioId) {
            <li>
              <span class="texto">
                <span class="nome">{{ e.nome }}</span>
                <span class="suave num progresso">{{ textoDoPeriodo(e.periodo!) }}</span>
                <span class="suave num progresso">{{ progressoSelo(e) }}</span>
              </span>
              @if (e.selo) {
                <span class="selo" [attr.data-selo]="e.selo">
                  <span class="icone cheio" aria-hidden="true">military_tech</span>{{ selos[e.selo].rotulo }}
                </span>
              }
            </li>
          }
        </ul>
      }
      @if (comoAuxiliar.length) {
        <h3 class="rotulo suave">Como auxiliar</h3>
        <ul class="exercicios">
          @for (e of comoAuxiliar; track e.exercicioId) {
            <li>
              <span class="texto">
                <span class="nome">{{ e.nome }}</span>
                <span class="suave num progresso">{{ textoDoPeriodo(e.periodo!) }}</span>
              </span>
            </li>
          }
        </ul>
      }
      @if (!comoAlvo.length && !comoAuxiliar.length && dados.exercicios.length) {
        <p class="suave">Nenhum exercício deste grupo no período.</p>
      } @else if (!comoAlvo.length && !comoAuxiliar.length) {
        <p class="suave">Nenhum exercício deste grupo nos seus treinos concluídos.</p>
        <button type="button" class="btn btn-secundario" (click)="incluirNumPlano()">
          <span class="icone" aria-hidden="true">assignment</span> Incluir num plano
        </button>
      }
    </section>
  `,
  styles: `
    .folha {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 24px 24px calc(24px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
      max-height: 80dvh;
      overflow-y: auto;
    }
    .cabecalho { display: flex; align-items: center; justify-content: space-between; }
    .periodo { margin: -8px 0 0; font-size: 13px; }
    .quadros { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .quadro { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: var(--r-sm); background: var(--c-sup-3); font-size: 12px; }
    .quadro b { font: 600 16px/22px var(--fonte-corpo); color: var(--c-texto); }
    .explica { margin: 0; font-size: 12px; line-height: 16px; }
    .dias, .aviso { display: flex; align-items: center; gap: 8px; margin: 0; }
    .aviso { font-size: 14px; }
    .alerta { color: var(--c-secundaria-texto); }
    .rotulo { margin: 0; }
    .exercicios { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
    .exercicios li {
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
      min-height: 56px; padding: 6px 0; border-bottom: 1px solid var(--c-borda);
    }
    .exercicios li:last-child { border-bottom: 0; }
    .texto { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .progresso { font-size: 13px; }
    .selo { display: inline-flex; align-items: center; gap: 2px; font-size: 13px; font-weight: 600; color: var(--c-texto); white-space: nowrap; }
    .selo .icone { font-size: 20px; }
    .selo[data-selo='BRONZE'] .icone { color: #cd7f32; }
    .selo[data-selo='PRATA'] .icone { color: #b8bcc2; }
    .selo[data-selo='OURO'] .icone { color: #e6b800; }
    .selo[data-selo='PLATINA'] .icone { color: var(--c-destaque); }
    .link { padding: 0; border: 0; background: none; color: var(--c-destaque); font: inherit; text-decoration: underline; cursor: pointer; }
  `,
})
export class GrupoFolha {
  protected readonly dados = inject<GrupoFolhaDados>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef<GrupoFolha>);
  private readonly roteador = inject(Router);
  private readonly dialogo = inject(MatDialog);
  protected readonly textoDoPeriodo = textoDoPeriodo;
  protected readonly selos = SELOS;

  protected readonly g = this.dados.grupo;
  // Só o que foi feito no período; do mais feito ao menos.
  private readonly noPeriodo = this.dados.exercicios.filter(e => e.periodo).sort((a, b) => b.periodo!.series - a.periodo!.series);
  protected readonly comoAlvo = this.noPeriodo.filter(e => e.grupo === this.g.grupo);
  protected readonly comoAuxiliar = this.noPeriodo
    .filter(e => e.grupo !== this.g.grupo && (e.secundarios ?? []).some(s => s.grupo === this.g.grupo));
  protected readonly seriesAlvo = seriesComoAlvo(this.dados.exercicios, this.g.grupo);
  protected readonly nome = rotuloGrupo(this.g.grupo);
  protected readonly dias = textoDiasDoGrupo(this.g);
  protected readonly recuperacao = emRecuperacao(this.g.diasSemTreino);
  protected readonly parado = (this.g.diasSemTreino ?? 0) >= DIAS_PERDA_FORCA;
  protected readonly semanas = Math.floor((this.g.diasSemTreino ?? 0) / 7);
  /** "Faltam 24 para a Prata", pelas séries de todo o histórico; na platina, "Selo máximo". */
  protected progressoSelo(e: MaestriaExercicio): string {
    if (e.seriesProximoSelo === null) return 'Selo máximo';
    const proximo = e.selo ? ORDEM[ORDEM.indexOf(e.selo) + 1] : 'BRONZE';
    const artigo = proximo === 'BRONZE' || proximo === 'OURO' ? 'o' : 'a';
    return `Faltam ${e.seriesProximoSelo - e.series} para ${artigo} ${SELOS[proximo].rotulo}`;
  }

  protected comoFunciona(): void {
    abrirComoContamos(this.dialogo);
  }

  /** Grupo nunca treinado: leva aos planos, onde o exercício entra num dia de treino. */
  protected incluirNumPlano(): void {
    this.ref.close();
    void this.roteador.navigate(['/planos']);
  }
}
