import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { MaestriaApi } from '../core/api';
import { falhaDe, Falha } from '../core/falha';
import { Maestria, MaestriaGrupo, frequencia, intensidade, textoDias } from '../core/maestria';
import { GrupoMuscular } from '../core/modelos';
import { rotuloGrupo } from '../core/rotulos';
import { MapaCorpo, ModoMapa } from '../compartilhado/mapa-corpo';
import { TelaErro } from '../compartilhado/tela-erro';
import { GrupoFolha, GrupoFolhaDados } from './grupo-folha';

/**
 * Visão Corpo do Histórico (web#84): mapa de calor por dias sem treino (Frequência) ou por nível (Maestria), e a mesma
 * informação numa lista, que não depende de distinguir cores nem de acertar músculos pequenos no mapa.
 */
@Component({
  selector: 'app-corpo-painel',
  imports: [MapaCorpo, TelaErro, RouterLink],
  templateUrl: './corpo.html',
  styleUrl: './corpo.scss',
})
export class CorpoPainel implements OnInit {
  private readonly api = inject(MaestriaApi);
  private readonly dialogo = inject(MatDialog);

  protected readonly dados = signal<Maestria | null>(null);
  protected readonly erro = signal<Falha | null>(null);
  protected readonly modo = signal<ModoMapa>('frequencia');
  protected readonly lado = signal<'frente' | 'costas'>('frente');

  /** Treinados, do mais parado ao mais recente (Frequência) ou do maior nível ao menor (Maestria). */
  protected readonly treinados = computed(() => {
    const lista = (this.dados()?.grupos ?? []).filter(g => g.series > 0);
    const porDias = (a: MaestriaGrupo, b: MaestriaGrupo) => b.diasSemTreino! - a.diasSemTreino! || b.series - a.series;
    const porNivel = (a: MaestriaGrupo, b: MaestriaGrupo) => b.nivel - a.nivel || b.series - a.series;
    return lista.sort(this.modo() === 'maestria' ? porNivel : porDias);
  });
  protected readonly nuncaTreinados = computed(() =>
    (this.dados()?.grupos ?? []).filter(g => g.series === 0).map(g => rotuloGrupo(g.grupo)).join(', '),
  );

  protected readonly rotuloGrupo = rotuloGrupo;
  protected readonly textoDias = textoDias;
  protected readonly frequencia = frequencia;
  protected readonly intensidade = intensidade;

  ngOnInit(): void {
    this.carregar();
  }

  protected carregar(): void {
    this.erro.set(null);
    this.api.obter().subscribe({ next: m => this.dados.set(m), error: e => this.erro.set(falhaDe(e)) });
  }

  protected abrir(grupo: GrupoMuscular): void {
    const m = this.dados();
    const g = m?.grupos.find(x => x.grupo === grupo);
    if (!m || !g) return;
    this.dialogo.open<GrupoFolha, GrupoFolhaDados>(GrupoFolha, {
      panelClass: 'dialogo-folha',
      position: { bottom: '0' },
      width: '512px',
      maxWidth: '100vw',
      ariaLabelledBy: 'titulo-grupo',
      data: { grupo: g, exercicios: m.exercicios.filter(e => e.grupo === grupo) },
    });
  }
}
