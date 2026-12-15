import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { MaestriaApi, PerfilApi } from '../core/api';
import { falhaDe, Falha } from '../core/falha';
import {
  FiltroPeriodo, Maestria, MaestriaGrupo, diasDoFiltro, faixaVolume, frequencia, textoPorSemana, limitesDoFiltro,
  rotuloDoFiltro, seriesComoAlvo, textoDiasDoGrupo, volumePorGrupo,
} from '../core/maestria';
import { hojeIso } from '../core/peso';
import { GrupoMuscular, ModeloCorpo } from '../core/modelos';
import { rotuloGrupo } from '../core/rotulos';
import { MapaCorpo, ModoMapa } from '../compartilhado/mapa-corpo';
import { TelaErro } from '../compartilhado/tela-erro';
import { abrirComoContamos } from '../compartilhado/como-contamos';
import { GrupoFolha, GrupoFolhaDados } from './grupo-folha';

/**
 * Visão Corpo do Histórico (web#84): mapa de calor por dias sem treino (Frequência) ou por séries por semana no período
 * (Volume; substituiu a Maestria em 2026-12-15), e a mesma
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
  /** Período das séries, das cargas e do Volume; a Frequência (dias sem treino) é sempre do histórico todo. */
  protected readonly filtro = signal<FiltroPeriodo>({ tipo: 'tudo' });
  protected readonly hoje = hojeIso();
  protected readonly diasEscolhidos = computed(() => { const f = this.filtro(); return f.tipo === 'dias' ? f.dias : null; });
  private pedidos = 0;
  /** Séries por semana de cada grupo no período (o Volume não tem "tudo": mudar para ele escolhe 7 dias). */
  protected readonly volume = computed(() => {
    const semanas = (diasDoFiltro(this.filtro()) ?? 7) / 7;
    const total = volumePorGrupo(this.dados()?.exercicios ?? []);
    return new Map([...total].map(([g, n]) => [g, n / semanas]));
  });
  protected readonly tituloLista = computed(() =>
    this.modo() === 'volume'
      ? (this.invertida() ? 'Do menor volume ao maior' : 'Do maior volume ao menor')
      : (this.invertida() ? 'Do mais parado ao mais recente' : 'Do mais recente ao mais parado'),
  );

  /** Treinados, do mais recente ao mais parado (Frequência) ou do maior volume ao menor (Volume). */
  protected readonly treinados = computed(() => {
    // Frequência: só quem conta como treinado (alvo ou auxiliar de 0,5); Volume: quem tem série no período.
    const v = this.volume();
    const porVolume = this.modo() === 'volume';
    const lista = (this.dados()?.grupos ?? []).filter(g => (porVolume ? (v.get(g.grupo) ?? 0) > 0 : g.diasSemTreino !== null));
    // Padrão: o mais recente primeiro (Frequência) e o maior volume primeiro (Volume); o botão inverte.
    const porDias = (a: MaestriaGrupo, b: MaestriaGrupo) => a.diasSemTreino! - b.diasSemTreino! || b.series - a.series;
    const maisVolume = (a: MaestriaGrupo, b: MaestriaGrupo) => v.get(b.grupo)! - v.get(a.grupo)!;
    const ordenada = lista.sort(porVolume ? maisVolume : porDias);
    return this.invertida() ? ordenada.reverse() : ordenada;
  });
  /** O resto: na Frequência, sem treino que conte; no Volume, sem série no período. */
  protected readonly semTreino = computed(() => {
    const v = this.volume();
    const porVolume = this.modo() === 'volume';
    return (this.dados()?.grupos ?? [])
      .filter(g => (porVolume ? !v.get(g.grupo) : g.diasSemTreino === null))
      .map(g => rotuloGrupo(g.grupo))
      .join(', ');
  });

  protected readonly rotuloGrupo = rotuloGrupo;
  protected readonly textoDias = textoDiasDoGrupo;
  protected readonly frequencia = frequencia;
  protected readonly faixaVolume = faixaVolume;

  /** Volume: "12,5 séries por semana"; Frequência: "2 dias sem treinar · 52 séries" (inteiras como alvo no período). */
  protected detalhe(g: MaestriaGrupo): string {
    if (this.modo() === 'volume') return textoPorSemana(this.volume().get(g.grupo) ?? 0);
    const base = textoDiasDoGrupo(g);
    const n = seriesComoAlvo(this.dados()?.exercicios ?? [], g.grupo);
    return n ? `${base} · ${n} ${n === 1 ? 'série' : 'séries'}` : base;
  }

  /** O Volume é por semana: sem começo conhecido, "tudo" não serve, e ele abre nos últimos 7 dias. */
  protected mudarModo(modo: ModoMapa): void {
    this.modo.set(modo);
    if (modo === 'volume' && this.filtro().tipo === 'tudo') this.escolher({ tipo: 'dias', dias: 7 });
  }

  protected escolher(f: FiltroPeriodo): void {
    this.filtro.set(f);
    this.carregar();
  }

  /** Intervalo: abre com os últimos 30 dias, que a pessoa ajusta nos dois campos. */
  protected escolherIntervalo(): void {
    if (this.filtro().tipo === 'intervalo') return;
    const { de, ate } = limitesDoFiltro({ tipo: 'dias', dias: 30 }, new Date());
    this.escolher({ tipo: 'intervalo', de: de!, ate: ate! });
  }

  /** Campo de data do intervalo; vazio ou com o início depois do fim, espera a pessoa corrigir. */
  protected mudarIntervalo(campo: 'de' | 'ate', valor: string): void {
    const f = this.filtro();
    if (f.tipo !== 'intervalo' || !valor) return;
    const novo = { ...f, [campo]: valor };
    if (novo.de > novo.ate) return;
    this.escolher(novo);
  }

  ngOnInit(): void {
    this.carregar();
    this.perfilApi.obter().subscribe({ next: p => this.modeloCorpo.set(p.modeloCorpo ?? 'MASCULINO'), error: () => undefined });
  }

  protected carregar(): void {
    this.erro.set(null);
    const { de, ate } = limitesDoFiltro(this.filtro(), new Date());
    // Trocar de período rápido: só a resposta do último pedido vale.
    const pedido = ++this.pedidos;
    this.api.obter(de, ate).subscribe({
      next: m => pedido === this.pedidos && this.dados.set(m),
      error: e => pedido === this.pedidos && this.erro.set(falhaDe(e)),
    });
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
      data: {
        grupo: g,
        exercicios: m.exercicios.filter(e => e.grupo === grupo || (e.secundarios ?? []).some(s => s.grupo === grupo)),
        periodo: rotuloDoFiltro(this.filtro()),
      },
    });
  }
}
