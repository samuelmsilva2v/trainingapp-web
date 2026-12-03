import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { DIAS_PERDA_FORCA, MaestriaExercicio, MaestriaGrupo, SELOS, emRecuperacao, textoDias } from '../core/maestria';
import { rotuloGrupo } from '../core/rotulos';

export interface GrupoFolhaDados {
  grupo: MaestriaGrupo;
  exercicios: MaestriaExercicio[];
}

/** Folha do grupo tocado no mapa: nível e barra, dias sem treino e os exercícios com selo. */
@Component({
  selector: 'app-grupo-folha',
  template: `
    <section class="folha">
      <header class="cabecalho">
        <h2 class="titulo-sm">{{ nome }}</h2>
        <button type="button" class="btn-icone" aria-label="Fechar" (click)="ref.close()">
          <span class="icone" aria-hidden="true">close</span>
        </button>
      </header>

      <div>
        <div class="nivel-topo num">
          <span>Nível {{ g.nivel }}</span>
          <span class="suave">{{ g.series }} {{ g.series === 1 ? 'série' : 'séries' }} · faltam {{ g.seriesProximoNivel - g.series }} para o nível {{ g.nivel + 1 }}</span>
        </div>
        <div class="barra" role="progressbar" [attr.aria-label]="'Progresso no nível ' + g.nivel"
             [attr.aria-valuenow]="g.series" [attr.aria-valuemin]="g.seriesInicioNivel" [attr.aria-valuemax]="g.seriesProximoNivel">
          <div class="preenchida" [style.width.%]="fracao * 100"></div>
        </div>
      </div>

      <p class="dias"><span class="icone" aria-hidden="true">calendar_today</span> {{ dias }}</p>
      @if (recuperacao) {
        <p class="aviso suave"><span class="icone" aria-hidden="true">hourglass_top</span> Ainda em recuperação: o ideal são 48 h entre treinos do mesmo grupo.</p>
      } @else if (parado) {
        <p class="aviso alerta"><span class="icone" aria-hidden="true">warning</span> Parado há {{ semanas }} semanas: a força começa a cair.</p>
      }

      @if (dados.exercicios.length) {
        <h3 class="rotulo suave">Exercícios</h3>
        <ul class="exercicios">
          @for (e of dados.exercicios; track e.exercicioId) {
            <li>
              <span class="nome">{{ e.nome }}</span>
              <span class="dados num suave">
                {{ e.series }} {{ e.series === 1 ? 'série' : 'séries' }}
                @if (e.selo) {
                  <span class="selo" [attr.data-selo]="e.selo">
                    <span class="icone cheio" aria-hidden="true">military_tech</span>{{ selos[e.selo].rotulo }}
                  </span>
                } @else {
                  <span class="falta">faltam {{ e.seriesProximoSelo! - e.series }} para o bronze</span>
                }
              </span>
            </li>
          }
        </ul>
      } @else {
        <p class="suave">Nenhum exercício deste grupo nos seus treinos concluídos.</p>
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
    .nivel-topo { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 8px; font-weight: 600; }
    .nivel-topo .suave { font-weight: 400; font-size: 13px; text-align: right; }
    .barra { height: 8px; border-radius: 4px; background: var(--c-sup-4); overflow: hidden; }
    .preenchida { height: 100%; background: var(--c-primaria); }
    .dias, .aviso { display: flex; align-items: center; gap: 8px; margin: 0; }
    .aviso { font-size: 14px; }
    .alerta { color: var(--c-secundaria-texto); }
    .rotulo { margin: 0; }
    .exercicios { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
    .exercicios li {
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
      min-height: var(--alvo); border-bottom: 1px solid var(--c-borda);
    }
    .exercicios li:last-child { border-bottom: 0; }
    .dados { display: flex; align-items: center; gap: 8px; font-size: 13px; white-space: nowrap; }
    .selo { display: inline-flex; align-items: center; gap: 2px; font-weight: 600; color: var(--c-texto); }
    .selo .icone { font-size: 20px; }
    .selo[data-selo='BRONZE'] .icone { color: #cd7f32; }
    .selo[data-selo='PRATA'] .icone { color: #b8bcc2; }
    .selo[data-selo='OURO'] .icone { color: #e6b800; }
    .selo[data-selo='PLATINA'] .icone { color: var(--c-primaria); }
  `,
})
export class GrupoFolha {
  protected readonly dados = inject<GrupoFolhaDados>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef<GrupoFolha>);
  protected readonly selos = SELOS;

  protected readonly g = this.dados.grupo;
  protected readonly nome = rotuloGrupo(this.g.grupo);
  protected readonly dias = textoDias(this.g.diasSemTreino);
  protected readonly recuperacao = emRecuperacao(this.g.diasSemTreino);
  protected readonly parado = (this.g.diasSemTreino ?? 0) >= DIAS_PERDA_FORCA;
  protected readonly semanas = Math.floor((this.g.diasSemTreino ?? 0) / 7);
  protected readonly fracao =
    this.g.seriesProximoNivel > this.g.seriesInicioNivel
      ? (this.g.series - this.g.seriesInicioNivel) / (this.g.seriesProximoNivel - this.g.seriesInicioNivel)
      : 0;
}
