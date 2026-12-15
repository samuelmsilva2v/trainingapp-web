import { Component, OnInit, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { linhasComRecorde, novoAlvo, repsPesoCorporal, seriesFeitas, volumeTotal, xpDoTreino } from '../core/series';
import { formatarKg } from '../core/formatos';
import { PlanosApi } from '../core/api';
import { MudancasDoPlano, salvarNoPlanoLigado } from '../core/plano-da-sessao';
import { Gamificacao, SessaoLocal } from '../core/modelos';
import { Maestria, SELOS, subidas } from '../core/maestria';
import { rotuloGrupo } from '../core/rotulos';

export interface ResultadoDados {
  sessao: SessaoLocal;
  antes: Gamificacao | null;
  depois: Gamificacao | null;
  /** Mudanças na estrutura do dia para levar ao plano; null quando não há o que oferecer. */
  mudancas?: MudancasDoPlano | null;
  /** Maestria já com este treino (web#84); null quando a busca falhou. */
  maestria?: Maestria | null;
}

const MINIMO_SERIES_XP = 3;

/** Efeito de celebração de cada tema no topo do resultado (prévias aprovadas em 2026-11-21; CSS no resultado-treino.scss). */
type Celebracao = 'reflexo-tema' | 'reflexo' | 'raios' | 'brasas' | 'falha' | 'carimbo' | 'petalas' | 'onda' | 'hanko';
const CELEBRACAO: Record<string, Celebracao> = {
  escuro: 'reflexo-tema', claro: 'reflexo-tema', chrome: 'reflexo', electric: 'raios', ignite: 'brasas', cyberpunk: 'falha',
  'commando-deserto': 'carimbo', 'commando-mata': 'carimbo', 'japao-sakura': 'petalas', 'japao-hokusai': 'onda', 'japao-sumie': 'hanko',
};
const BRASAS = Array.from({ length: 16 }, (_, i) => ({ x: 4 + i * 6, dx: (i % 3 - 1) * 14, atraso: (i % 5) * 0.12 }));
const PETALAS = Array.from({ length: 18 }, (_, i) => ({ x: 3 + i * 5.5, atraso: (i % 6) * 0.18 }));

/** Tela de resultado ao concluir: XP, nível, recordes, sequência, conquistas e o resumo do treino. */
@Component({
  selector: 'app-resultado-treino',
  templateUrl: './resultado-treino.html',
  styleUrl: './resultado-treino.scss',
})
export class ResultadoTreino implements OnInit {
  protected readonly dados = inject<ResultadoDados>(MAT_DIALOG_DATA);
  // O tema já está no <html> quando o diálogo abre.
  protected readonly celebracao = CELEBRACAO[document.documentElement.dataset['tema'] ?? ''] ?? 'reflexo-tema';
  protected readonly brasas = BRASAS;
  protected readonly petalas = PETALAS;
  protected readonly ref = inject(MatDialogRef<ResultadoTreino>);
  private readonly planos = inject(PlanosApi);

  protected readonly sessao = this.dados.sessao;
  protected readonly xp = this.sessao.xpGanho ?? 0;
  protected readonly xpTreino = xpDoTreino(this.sessao);
  protected readonly bonus = this.sessao.xpStreak ?? 0;
  /** A sequência que este treino acabou de estender. */
  protected readonly diasSequencia = this.dados.depois?.streakAtual ?? 0;
  protected readonly feitas = this.sessao.exercicios.reduce((n, e) => n + seriesFeitas(e), 0);
  protected readonly planejadas = this.sessao.exercicios.reduce((n, e) => n + e.metaSeries, 0);

  protected readonly seriesFeitas = seriesFeitas;
  protected readonly formatarKg = formatarKg;
  protected readonly volume = volumeTotal(this.sessao);
  /** Alvos que a API subiu no plano ao concluir (dupla progressão, mesma regra de `novoAlvo`). */
  protected readonly alvos = this.sessao.exercicios.flatMap(e => {
    const para = novoAlvo(e);
    return para === null ? [] : [{ nome: e.nome, de: e.metaCarga!, para }];
  });
  protected readonly repsPesoCorporal = repsPesoCorporal(this.sessao);

  /** Largura (0-1) da barra de nível; começa no "antes" e anima até o "depois". */
  protected readonly largura = signal(0);

  /** Sem o "antes" não dá para saber se subiu: melhor não anunciar do que anunciar errado. */
  protected readonly subiu = !!this.dados.antes && (this.dados.depois?.nivel ?? 0) > this.dados.antes.nivel;
  /** O título mudou com este treino (ex.: de Iniciante para Dedicado); sem o "antes" não dá para saber. */
  protected readonly tituloNovo =
    this.dados.antes?.titulo && this.dados.depois?.titulo && this.dados.antes.titulo !== this.dados.depois.titulo
      ? this.dados.depois.titulo
      : null;
  protected readonly faltam = this.dados.depois
    ? Math.max(0, this.dados.depois.xpProximoNivel - this.dados.depois.xpTotal)
    : 0;

  /** Exercícios com o XP de cada um; o recorde (🏆) marca só a primeira vez que o exercício aparece. */
  protected readonly itens = this.sessao.exercicios.map(e => ({ e, recorde: linhasComRecorde(this.sessao).has(e.id) }));

  protected readonly recordes = (this.sessao.recordes ?? [])
    .map(id => this.sessao.exercicios.find(e => e.exercicioId === id)?.nome)
    .filter((nome): nome is string => !!nome);

  /** Grupos treinados, níveis de grupo e selos de exercício ganhos neste treino. */
  protected readonly corpo = this.dados.maestria ? subidas(this.sessao, this.dados.maestria) : null;
  protected readonly rotuloGrupo = rotuloGrupo;
  protected readonly selos = SELOS;

  /** Conquistas creditadas neste treino, como a API as gravou (inclui as que já valiam antes, no 1º treino depois do deploy). */
  protected readonly conquistasNovas = this.sessao.conquistas ?? [];
  protected readonly xpConquistas = this.sessao.xpConquistas ?? 0;
  /** Desafios da semana cumpridos com este treino. */
  protected readonly desafios = this.sessao.desafios ?? [];
  protected readonly xpDesafios = this.sessao.xpDesafios ?? 0;

  /** Mudanças no plano: com "Salvar mudanças do treino no plano" ligado, aplicadas sozinhas ao abrir. */
  protected readonly mudancas = this.dados.mudancas ?? null;
  protected readonly automatico = salvarNoPlanoLigado();
  protected readonly estadoPlano = signal<'pergunta' | 'salvando' | 'salvo' | 'erro' | 'dispensado'>('pergunta');
  protected readonly resumoMudancas = (this.mudancas?.mudancas ?? []).map(m => m.texto).join('; ');

  /** Por que o treino não rendeu XP. */
  protected readonly motivoSemXp =
    this.feitas < MINIMO_SERIES_XP
      ? `Treinos com menos de ${MINIMO_SERIES_XP} séries concluídas não rendem XP.`
      : 'Só o primeiro treino do dia rende XP.';

  ngOnInit(): void {
    if (this.automatico) this.salvarPlano();
    this.largura.set(this.subiu ? 0 : this.fracao(this.dados.antes));
    // Depois da primeira pintura, para a transição da barra rodar.
    setTimeout(() => this.largura.set(this.fracao(this.dados.depois)), 50);
  }

  /** Grava o plano inteiro (PUT) com o dia atualizado; se falhar, a pessoa pode tentar de novo ou refazer no editor. */
  protected salvarPlano(): void {
    const planoId = this.sessao.planoId;
    if (!this.mudancas || !planoId || this.estadoPlano() === 'salvando') return;
    this.estadoPlano.set('salvando');
    this.planos.atualizar(planoId, this.mudancas.plano).subscribe({
      next: () => this.estadoPlano.set('salvo'),
      error: () => this.estadoPlano.set('erro'),
    });
  }

  private fracao(g: Gamificacao | null): number {
    if (!g) return 0;
    const faixa = g.xpProximoNivel - g.xpInicioDoNivel;
    return faixa > 0 ? Math.min(1, Math.max(0, (g.xpTotal - g.xpInicioDoNivel) / faixa)) : 0;
  }
}
