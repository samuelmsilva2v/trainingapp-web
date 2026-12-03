import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { abrirComoContamos } from '../compartilhado/como-contamos';
import { Router } from '@angular/router';
import { DIAS_PERDA_FORCA, MaestriaExercicio, MaestriaGrupo, SELOS, Selo, emRecuperacao, formatarSeries, textoDiasDoGrupo } from '../core/maestria';
import { rotuloGrupo } from '../core/rotulos';

export interface GrupoFolhaDados {
  grupo: MaestriaGrupo;
  exercicios: MaestriaExercicio[];
}

const ORDEM: Selo[] = ['BRONZE', 'PRATA', 'OURO', 'PLATINA'];

/** Folha do grupo tocado no mapa ou na lista: nível do grupo, dias sem treino e os exercícios com selo. */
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

      <div>
        <div class="nivel-topo num">
          <span>Nível do grupo {{ g.nivel }}</span>
          <span class="suave">
            {{ fmt(g.series) }} {{ g.series === 1 ? 'série' : 'séries' }} ·
            @if (recemAlcancado) { nível {{ g.nivel }} alcançado! } @else { faltam {{ fmt(g.seriesProximoNivel - g.series) }} para o {{ g.nivel + 1 }} }
          </span>
        </div>
        <div class="barra" role="progressbar" [attr.aria-label]="'Progresso no nível ' + g.nivel + ' do grupo'"
             [attr.aria-valuenow]="g.series" [attr.aria-valuemin]="g.seriesInicioNivel" [attr.aria-valuemax]="g.seriesProximoNivel">
          <div class="preenchida" [style.width.%]="fracao * 100"></div>
        </div>
        <p class="explica suave">
          Séries como alvo contam 1; como auxiliar, 0,5 ou 0,25 (drop-set vale uma).
          <button type="button" class="link" (click)="comoFunciona()">Como funciona</button>
        </p>
      </div>

      <p class="dias"><span class="icone" aria-hidden="true">calendar_today</span> {{ dias }}</p>
      @if (recuperacao) {
        <p class="aviso suave"><span class="icone" aria-hidden="true">hourglass_top</span> Ainda em recuperação: o ideal são 48 h entre treinos do mesmo grupo.</p>
      } @else if (parado) {
        <p class="aviso alerta"><span class="icone" aria-hidden="true">warning</span> Parado há {{ semanas }} semanas: a força começa a cair.</p>
      }

      @if (comoAlvo.length) {
        <h3 class="rotulo suave">Como alvo</h3>
        <ul class="exercicios">
          @for (e of comoAlvo; track e.exercicioId) {
            <li>
              <span class="texto">
                <span class="nome">{{ e.nome }}</span>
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
          @for (a of comoAuxiliar; track a.e.exercicioId) {
            <li>
              <span class="texto">
                <span class="nome">{{ a.e.nome }}</span>
                <span class="suave num progresso">{{ fmt(a.e.series) }} {{ a.e.series === 1 ? 'série' : 'séries' }} × {{ fmt(a.peso) }} = {{ fmt(a.e.series * a.peso) }}</span>
              </span>
              <span class="peso num" [attr.aria-label]="'Peso ' + fmt(a.peso) + ' por série'">{{ fmt(a.peso) }}</span>
            </li>
          }
        </ul>
      }
      @if (!comoAlvo.length && !comoAuxiliar.length) {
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
    .nivel-topo { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 8px; font-weight: 600; }
    .nivel-topo .suave { font-weight: 400; font-size: 13px; text-align: right; }
    .barra { height: 8px; border-radius: 4px; background: var(--c-sup-4); overflow: hidden; }
    .preenchida { height: 100%; background: var(--c-primaria); }
    .explica { margin: 8px 0 0; font-size: 12px; line-height: 16px; }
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
    .peso { padding: 1px 8px; border-radius: 9999px; border: 1px solid color-mix(in srgb, var(--c-texto-2) 55%, transparent); color: var(--c-texto-2); font: 600 12px/16px var(--fonte-corpo); }
    .link { padding: 0; border: 0; background: none; color: var(--c-destaque); font: inherit; text-decoration: underline; cursor: pointer; }
  `,
})
export class GrupoFolha {
  protected readonly dados = inject<GrupoFolhaDados>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef<GrupoFolha>);
  private readonly roteador = inject(Router);
  private readonly dialogo = inject(MatDialog);
  protected readonly fmt = formatarSeries;
  protected readonly selos = SELOS;

  protected readonly g = this.dados.grupo;
  protected readonly comoAlvo = this.dados.exercicios.filter(e => e.grupo === this.g.grupo);
  /** Onde o grupo é auxiliar, com o peso da série para ele; do que mais somou ao que menos. */
  protected readonly comoAuxiliar = this.dados.exercicios
    .flatMap(e => (e.secundarios ?? []).filter(s => s.grupo === this.g.grupo).map(s => ({ e, peso: s.peso })))
    .sort((a, b) => b.e.series * b.peso - a.e.series * a.peso);
  protected readonly nome = rotuloGrupo(this.g.grupo);
  protected readonly dias = textoDiasDoGrupo(this.g);
  protected readonly recuperacao = emRecuperacao(this.g.diasSemTreino);
  protected readonly parado = (this.g.diasSemTreino ?? 0) >= DIAS_PERDA_FORCA;
  protected readonly semanas = Math.floor((this.g.diasSemTreino ?? 0) / 7);
  /** Acabou de entrar no nível: a barra vazia pareceria "sem progresso". */
  protected readonly recemAlcancado = this.g.nivel > 1 && this.g.series === this.g.seriesInicioNivel;
  protected readonly fracao =
    this.g.seriesProximoNivel > this.g.seriesInicioNivel
      ? (this.g.series - this.g.seriesInicioNivel) / (this.g.seriesProximoNivel - this.g.seriesInicioNivel)
      : 0;

  /** "26 séries · faltam 24 para a Prata"; na platina, "selo máximo". */
  protected progressoSelo(e: MaestriaExercicio): string {
    const series = `${e.series} ${e.series === 1 ? 'série' : 'séries'}`;
    if (e.seriesProximoSelo === null) return `${series} · selo máximo`;
    const proximo = e.selo ? ORDEM[ORDEM.indexOf(e.selo) + 1] : 'BRONZE';
    const artigo = proximo === 'BRONZE' || proximo === 'OURO' ? 'o' : 'a';
    return `${series} · faltam ${e.seriesProximoSelo - e.series} para ${artigo} ${SELOS[proximo].rotulo}`;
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
