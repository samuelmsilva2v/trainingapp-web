import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { MaestriaApi, PerfilApi } from '../core/api';
import { falhaDe, Falha } from '../core/falha';
import { Maestria, MaestriaGrupo, formatarSeries, frequencia, intensidade, textoDiasDoGrupo } from '../core/maestria';
import { GrupoMuscular, ModeloCorpo } from '../core/modelos';
import { rotuloGrupo } from '../core/rotulos';
import { MapaCorpo, ModoMapa } from '../compartilhado/mapa-corpo';
import { TelaErro } from '../compartilhado/tela-erro';
import { abrirComoContamos } from '../compartilhado/como-contamos';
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
  private readonly perfilApi = inject(PerfilApi);
  /** Desenho escolhido no Perfil; sem resposta, fica o masculino. */
  protected readonly modeloCorpo = signal<ModeloCorpo>('MASCULINO');

  protected readonly dados = signal<Maestria | null>(null);
  protected readonly erro = signal<Falha | null>(null);
  protected readonly modo = signal<ModoMapa>('frequencia');
  protected readonly lado = signal<'frente' | 'costas'>('frente');
  protected readonly invertida = signal(false);
  protected readonly tituloLista = computed(() =>
    this.modo() === 'maestria'
      ? (this.invertida() ? 'Do menor nível ao maior' : 'Do maior nível ao menor')
      : (this.invertida() ? 'Do mais parado ao mais recente' : 'Do mais recente ao mais parado'),
  );

  /** Treinados, do mais parado ao mais recente (Frequência) ou do maior nível ao menor (Maestria). */
  protected readonly treinados = computed(() => {
    // Frequência: só quem conta como treinado (alvo ou auxiliar de 0,5); Maestria: todos com séries.
    const maestria = this.modo() === 'maestria';
    const lista = (this.dados()?.grupos ?? []).filter(g => (maestria ? g.series > 0 : g.diasSemTreino !== null));
    // Padrão: o mais recente primeiro (Frequência) e o maior nível primeiro (Maestria); o botão inverte.
    const porDias = (a: MaestriaGrupo, b: MaestriaGrupo) => a.diasSemTreino! - b.diasSemTreino! || b.series - a.series;
    const porNivel = (a: MaestriaGrupo, b: MaestriaGrupo) => b.nivel - a.nivel || b.series - a.series;
    const ordenada = lista.sort(maestria ? porNivel : porDias);
    return this.invertida() ? ordenada.reverse() : ordenada;
  });
  /** O resto: na Frequência, sem treino que conte; na Maestria, sem nenhuma série. */
  protected readonly semTreino = computed(() => {
    const maestria = this.modo() === 'maestria';
    return (this.dados()?.grupos ?? [])
      .filter(g => (maestria ? g.series === 0 : g.diasSemTreino === null))
      .map(g => rotuloGrupo(g.grupo))
      .join(', ');
  });

  protected readonly rotuloGrupo = rotuloGrupo;
  protected readonly textoDias = textoDiasDoGrupo;
  protected readonly frequencia = frequencia;
  protected readonly intensidade = intensidade;
  protected readonly formatarSeries = formatarSeries;

  ngOnInit(): void {
    this.carregar();
    this.perfilApi.obter().subscribe({ next: p => this.modeloCorpo.set(p.modeloCorpo ?? 'MASCULINO'), error: () => undefined });
  }

  protected carregar(): void {
    this.erro.set(null);
    this.api.obter().subscribe({ next: m => this.dados.set(m), error: e => this.erro.set(falhaDe(e)) });
  }

  protected comoContamos(): void {
    abrirComoContamos(this.dialogo);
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
      // Como alvo ou como auxiliar: a folha separa os dois.
      data: { grupo: g, exercicios: m.exercicios.filter(e => e.grupo === grupo || (e.secundarios ?? []).some(s => s.grupo === grupo)) },
    });
  }
}
