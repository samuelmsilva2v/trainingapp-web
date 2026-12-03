import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Location } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { MaestriaApi } from '../core/api';
import { falhaDe, Falha } from '../core/falha';
import { FORA_DO_MAPA, Maestria, frequencia, intensidade, textoDias } from '../core/maestria';
import { GrupoMuscular } from '../core/modelos';
import { rotuloGrupo } from '../core/rotulos';
import { MapaCorpo, ModoMapa } from '../compartilhado/mapa-corpo';
import { TelaErro } from '../compartilhado/tela-erro';
import { GrupoFolha, GrupoFolhaDados } from './grupo-folha';

/** Tela Corpo (web#84): mapa de calor por dias sem treino (Frequência) ou por nível (Maestria). */
@Component({
  selector: 'app-corpo',
  imports: [MapaCorpo, TelaErro],
  templateUrl: './corpo.html',
  styleUrl: './corpo.scss',
})
export class CorpoTela implements OnInit {
  private readonly api = inject(MaestriaApi);
  private readonly dialogo = inject(MatDialog);
  private readonly location = inject(Location);

  protected readonly dados = signal<Maestria | null>(null);
  protected readonly erro = signal<Falha | null>(null);
  protected readonly modo = signal<ModoMapa>('frequencia');
  protected readonly lado = signal<'frente' | 'costas'>('frente');

  /** Abdutores, Corpo inteiro e Cardio não existem no desenho: aparecem embaixo, só os já treinados. */
  protected readonly foraDoMapa = computed(() =>
    (this.dados()?.grupos ?? []).filter(g => FORA_DO_MAPA.includes(g.grupo) && g.series > 0),
  );
  protected readonly semHistorico = computed(() => !!this.dados() && this.dados()!.grupos.every(g => g.series === 0));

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

  /** Abre pelo Perfil ou pelo card da Hoje: volta para onde veio. */
  protected voltar(): void {
    this.location.back();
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
      data: { grupo: g, exercicios: m.exercicios.filter(e => e.grupo === grupo) },
    });
  }
}
