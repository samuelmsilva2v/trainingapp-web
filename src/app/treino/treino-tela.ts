import { NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, Injector, OnDestroy, OnInit, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { catchError, firstValueFrom, of } from 'rxjs';
import { agendarFimDescanso, avisoDescansoLigado, cancelarFimDescanso, manterTelaLigada, vibrar } from '../core/android/integracao-android';
import { efeitoCheck } from './efeito-check';
import { nivelPorXp, xpNivel, xpSessao } from './xp-ao-vivo';
import { alarmeExato, devePedirAlarmeExato, pedirAlarmeExato } from '../core/android/alarme-exato';
import { atualizarContextoLembrete, reagendarLembretes } from '../core/android/lembrete';
import { GamificacaoApi, PlanosApi, SessoesApi, mensagemErro } from '../core/api/api';
import { lerPassoCarga, limparCarga, passoCarga } from '../core/dominio/carga';
import { cronometro, faixaReps, formatarCarga, formatarKg, kg } from '../core/formatos';
import { Anterior, Exercicio, ExercicioLocal, Gamificacao, SerieLocal, SessaoLocal } from '../core/api/modelos';
import { rotuloEquipamento, rotuloGrupo } from '../core/rotulos';
import { GamificacaoStore } from '../core/dominio/gamificacao-store';
import { TreinoStore } from '../core/dominio/treino-store';
import { ConfirmarDialogo } from '../compartilhado/confirmar-dialogo';
import { verFotos } from '../compartilhado/fotos-dialogo';
import { Estrelas } from '../compartilhado/estrelas';
import { TagsGrupos } from '../compartilhado/tags-grupos';
import { Bloco, MAX_DROPS, MAX_EXERCICIOS, MAX_SERIES, META_PADRAO, blocos, cargaDrop, editarSerie, ehDrop, ehPesoCorporal, exercicioEmAndamento, linhasComRecorde, novoAlvo, repsDrop, repsPesoCorporal, seriesFeitas, totalSeries, volumeTotal, xpTreino } from '../core/dominio/series';
import { fecharAoVoltar } from '../core/android/voltar';
import { ResultadoTreinoDialogo } from './resultado-treino-dialogo';
import { DadosTroca, TrocaExercicioDialogo } from './troca-exercicio-dialogo';
import { ConfiguracoesTreinoDialogo } from './configuracoes-treino-dialogo';
import { DadosSeletor, SeletorExercicioDialogo } from '../planos/seletor-exercicio/seletor-exercicio-dialogo';
import { ConfigTroca, exercicioAdicionado, trocarExercicio } from './troca';
import { mudancasPlano } from '../core/dominio/plano-sessao';
import { MatMenuModule } from '@angular/material/menu';
import { novoId } from '../core/dominio/treino-store';
import { DadosExercicios, ExerciciosTreinoDialogo, ResultadoLista, confirmarRemocao } from './exercicios-treino-dialogo';

const REPS_MAX = 1000;

@Component({
  selector: 'app-treino-tela',
  imports: [NgTemplateOutlet, MatMenuModule, Estrelas, TagsGrupos],
  templateUrl: './treino-tela.html',
  styleUrl: './treino-tela.scss',
})
export class TreinoTela implements OnInit, OnDestroy {
  protected readonly store = inject(TreinoStore);
  private readonly api = inject(SessoesApi);
  private readonly gamificacao = inject(GamificacaoStore);
  private readonly gamificacaoApi = inject(GamificacaoApi);
  private readonly planosApi = inject(PlanosApi);
  private readonly roteador = inject(Router);
  private readonly dialogo = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  constructor() {
    fecharAoVoltar(() => {
      if (!this.resumoAberto()) return false;
      this.resumoAberto.set(false);
      return true;
    });
    // 409: outro aparelho escreveu depois e o store ficou com a versão da API.
    effect(() => {
      const mensagem = this.store.avisoConflito();
      if (!mensagem) return;
      this.aviso.open(mensagem, 'OK', { duration: 6000 });
      this.store.avisoConflito.set(null);
      if (!untracked(this.store.sessao)) this.roteador.navigate(['/hoje']); // encerrado em outro aparelho
    });
    // O Android mata o app em segundo plano durante o descanso: guarda onde a tela está para voltar a ela.
    effect(() => {
      const indice = this.indice();
      const fim = this.fimDescanso();
      const total = this.totalDescanso();
      if (this.carregando()) return; // antes de restaurar, gravaria o exercício 1 por cima
      this.store.gravarTela({ indice, descanso: fim === null ? null : { fim, total, texto: this.textoDescanso } });
    });
  }

  /**
   * Abre no exercício em andamento: o da última vez, se ainda tem série por fazer; senão o próximo com série por fazer
   * (sem posição guardada, ex.: outro aparelho, o primeiro). Volta também o descanso, se ainda não venceu.
   */
  private restaurarTela(): void {
    const tela = this.store.lerTela();
    this.indice.set(exercicioEmAndamento(this.sessao()?.exercicios ?? [], tela?.indice ?? null));
    if (!tela) return;
    if (tela.descanso && tela.descanso.fim > Date.now()) {
      this.textoDescanso = tela.descanso.texto;
      this.totalDescanso.set(tela.descanso.total);
      this.definirFimDescanso(tela.descanso.fim); // reagenda a notificação (mesmo id: substitui, não duplica)
    }
  }

  /** A sessão está disponível: mostra o treino onde ele estava. */
  private abrir(): void {
    this.restaurarTela();
    this.carregando.set(false);
  }

  protected readonly rotuloGrupo = rotuloGrupo;
  protected readonly rotuloEquipamento = rotuloEquipamento;
  protected readonly formatarCarga = formatarCarga;
  protected readonly kg = kg;
  protected readonly novoAlvo = novoAlvo;
  protected readonly pesoCorporal = ehPesoCorporal;
  /** Relido ao fechar a folha de configurações, que pode mudá-lo no meio do treino. */
  protected readonly passo = signal(lerPassoCarga());
  protected readonly faixaReps = faixaReps;
  protected readonly cronometro = cronometro;
  protected readonly formatarKg = formatarKg;
  /** Na folha de finalizar, os exercícios com série feita aparecem; os outros ficam recolhidos. */
  protected readonly exerciciosFeitos = computed(() => (this.store.sessao()?.exercicios ?? []).filter(e => seriesFeitas(e) > 0));
  protected readonly exerciciosPendentes = computed(() => (this.store.sessao()?.exercicios ?? []).filter(e => seriesFeitas(e) === 0));
  protected readonly volume = computed(() => {
    const s = this.store.sessao();
    return s ? volumeTotal(s) : 0;
  });
  /** Reps de peso corporal: mostradas no lugar dos kg quando o treino não tem carga (como no card do Histórico). */
  protected readonly repsSemCarga = computed(() => {
    const s = this.store.sessao();
    return s ? repsPesoCorporal(s) : 0;
  });
  protected readonly seriesFeitas = seriesFeitas;
  protected readonly totalSeries = totalSeries;
  protected readonly xpTreino = xpTreino;
  protected readonly maxDrops = MAX_DROPS;
  protected readonly maxSeries = MAX_SERIES;
  /** Treino com o máximo de exercícios que a API aceita: não dá para adicionar outro. */
  protected readonly cheio = computed(() => (this.sessao()?.exercicios.length ?? 0) >= MAX_EXERCICIOS);
  /** Sessão como a API a vê agora, com o XP que o treino renderia se fosse concluído (exato, calculado pela API). */
  protected readonly previa = signal<SessaoLocal | null>(null);
  protected readonly linhasComRecorde = computed(() => {
    const p = this.previa();
    return p ? linhasComRecorde(p) : new Set<string>();
  });

  protected xpExercicio(e: ExercicioLocal): number | null {
    return this.previa()?.exercicios.find(x => x.id === e.id)?.xp ?? null;
  }

  /** XP das séries concluídas até agora (espelho da regra da API; o exato sai na prévia e ao concluir). */
  private readonly xpAoVivo = computed(() =>
    this.semXpHoje() ? { series: 0, progresso: 0 } : xpSessao(this.sessao()?.exercicios ?? [], this.ultimos()),
  );
  /** Já houve treino válido hoje: só o primeiro do dia rende XP, então este não promete XP ao vivo. */
  protected readonly semXpHoje = computed(() => this.gamificacao.dados()?.treinouHoje === true);
  /** Barra de nível do topo: o XP da conta (que ainda não tem este treino) mais o do treino. Sem a conta, some. */
  protected readonly barraNivel = computed(() => {
    const g = this.gamificacao.dados();
    if (!g) return null;
    const ganho = this.xpAoVivo().series + this.xpAoVivo().progresso;
    const xp = g.xpTotal + ganho;
    const nivel = nivelPorXp(xp);
    const de = nivel <= 1 ? 0 : xpNivel(nivel);
    const ate = xpNivel(nivel + 1);
    return { nivel, ganho, faltam: ate - xp, fracao: Math.min(1, (xp - de) / (ate - de)) };
  });
  /** Quanto a série atual (ainda não feita) renderia e a série do último treino a superar para o bônus de progresso. */
  protected readonly xpSerieAtual = computed(() => {
    const ex = this.exercicio();
    const bloco = this.blocos()[this.blocoAtivo()];
    if (!ex || !bloco || ex.series[bloco.inicio].concluida || this.semXpHoje()) return null;
    const simular = { exercicio: this.indice(), inicio: bloco.inicio };
    return xpSessao(this.sessao()?.exercicios ?? [], this.ultimos(), simular).simulada ?? null;
  });
  protected readonly Math = Math;

  /** "60 kg × 8" (ou "8 reps" sem carga, como no peso corporal). */
  protected textoAlvo(alvo: { reps: number; carga: number | null }): string {
    return alvo.carga === null ? `${alvo.reps} ${alvo.reps === 1 ? 'rep' : 'reps'}` : `${this.kg(alvo.carga)} kg × ${alvo.reps}`;
  }

  /** Nível alcançado neste treino, mostrado por alguns segundos no topo. */
  private readonly nivelNovo = signal<number | null>(null);
  /** Desmarcar a série que fez subir tira o aviso junto (o nível da barra volta). */
  protected readonly avisoNivel = computed(() => {
    const n = this.nivelNovo();
    return n !== null && n <= (this.barraNivel()?.nivel ?? 0) ? n : null;
  });
  private esconderNivel: ReturnType<typeof setTimeout> | null = null;

  protected readonly carregando = signal(true);
  protected readonly indice = signal(0);
  /** Série (bloco: a série normal e os drops dela) aberta para edição; null = a primeira ainda não feita. */
  private readonly serieAberta = signal<number | null>(null);
  private readonly anteriores = signal<ReadonlyMap<string, Anterior>>(new Map());
  /** O último treino de cada exercício em qualquer plano: é com ele que a API compara o progresso. */
  private readonly ultimos = signal<ReadonlyMap<string, Anterior>>(new Map());
  /** O drop-set é uma série só: a tela anda de bloco em bloco, e cada bloco tem um check (o da série normal). */
  protected readonly blocos = computed(() => {
    const series = this.exercicio()?.series ?? [];
    return blocos(series).map(b => ({ ...b, id: series[b.inicio].id }));
  });
  protected readonly blocoAtivo = computed(() => {
    const series = this.exercicio()?.series ?? [];
    const lista = this.blocos();
    const aberta = this.serieAberta();
    if (aberta !== null && aberta < lista.length) return aberta;
    const pendente = lista.findIndex(b => !series[b.inicio].concluida);
    return pendente === -1 ? lista.length - 1 : pendente;
  });
  protected readonly resumoAberto = signal(false);
  protected readonly encerrando = signal(false);

  // Relógio da tela: tempo de treino e contagem do descanso.
  private readonly agora = signal(Date.now());
  private readonly fimDescanso = signal<number | null>(null);
  private readonly totalDescanso = signal(0);
  private intervalo: ReturnType<typeof setInterval> | null = null;

  protected readonly sessao = this.store.sessao;
  protected readonly exercicio = computed(() => this.sessao()?.exercicios[this.indice()] ?? null);
  protected readonly proximo = computed(() => this.sessao()?.exercicios[this.indice() + 1] ?? null);
  /** Todas as séries do treino concluídas: a barra "Finalizar treino" fica em destaque. */
  protected readonly completo = computed(() => this.store.totalSeries() > 0 && this.store.seriesConcluidas() === this.store.totalSeries());
  protected readonly decorrido = computed(() => {
    const s = this.sessao();
    return s ? (this.agora() - new Date(s.iniciadoEm).getTime()) / 1000 : 0;
  });
  protected readonly descansoRestante = computed(() => {
    const fim = this.fimDescanso();
    return fim === null ? null : Math.max(0, Math.ceil((fim - this.agora()) / 1000));
  });
  protected readonly descansoProgresso = computed(() => {
    const restante = this.descansoRestante();
    const total = this.totalDescanso();
    return restante === null || total === 0 ? 0 : Math.min(100, (restante / total) * 100);
  });

  ngOnInit(): void {
    manterTelaLigada(true);
    this.intervalo = setInterval(() => this.tique(), 1000);
    // Aberto direto (recarregou ou reabriu o app): o resultado precisa do nível de antes para dizer se subiu.
    this.gamificacao.atualizar(); // sempre: o "treinou hoje" decide se o XP ao vivo aparece
    if (this.store.sessao()) {
      this.abrir();
      this.carregarAnteriores();
      return;
    }
    // Recarregou a página no meio do treino: a API guarda a sessão em andamento.
    this.api.hoje().subscribe({
      next: hoje => {
        if (hoje.sessaoEmAndamento) {
          this.store.retomar(hoje.sessaoEmAndamento);
          this.abrir();
          this.carregarAnteriores();
        } else {
          this.roteador.navigate(['/hoje']);
        }
      },
      error: e => {
        // Sem rede: segue com o treino guardado no aparelho, se houver.
        if (this.store.abrirLocal()) {
          this.abrir();
          return;
        }
        this.aviso.open(mensagemErro(e), 'OK', { duration: 5000 });
        this.roteador.navigate(['/hoje']);
      },
    });
  }

  /** Busca, de uma vez, as séries do último treino de cada exercício (coluna "Anterior"). */
  private carregarAnteriores(): void {
    const ids = [...new Set((this.store.sessao()?.exercicios ?? []).map(e => e.exercicioId))];
    if (ids.length === 0) return;
    this.carregarUltimos(ids);
    this.api.anteriores(ids, this.store.sessao()?.planoId).subscribe({
      next: lista => this.anteriores.set(new Map(lista.map(a => [a.exercicioId, a]))),
      error: () => this.anteriores.set(new Map()), // sem histórico a coluna fica com —
    });
  }

  private carregarUltimos(ids: string[]): void {
    // Se a busca falhar, o XP ao vivo só não mostra o progresso.
    this.api.anteriores(ids).pipe(catchError(() => of([]))).subscribe(lista =>
      this.ultimos.update(m => new Map([...m, ...lista.map(a => [a.exercicioId, a] as const)])),
    );
  }

  /**
   * reps × carga da mesma etapa no último treino, ou null: série normal casa com a série normal na mesma posição,
   * e drop com o drop na mesma posição dentro dela.
   */
  protected textoAnterior(ex: ExercicioLocal, indice: number): string | null {
    const series = this.anteriores().get(ex.exercicioId)?.series ?? [];
    const atual = blocos(ex.series);
    const k = atual.findIndex(b => b.inicio === indice || b.drops.includes(indice));
    const outro = blocos(series)[k];
    if (!outro) return null;
    const d = atual[k].drops.indexOf(indice);
    const s = series[d === -1 ? outro.inicio : outro.drops[d]];
    if (!s || s.reps === null) return null;
    // Peso corporal ignora a carga, inclusive a gravada em treinos antigos.
    return s.carga === null || ehPesoCorporal(ex) ? `${s.reps} ${s.reps === 1 ? 'rep' : 'reps'}` : `${s.reps} × ${this.kg(s.carga)} kg`;
  }

  /**
   * Ex.: "3 × 8 @ 30 kg" quando todas as séries foram iguais; senão "3 séries · melhor 8 × 32,5 kg", para não parecer que
   * todas tiveram a carga da melhor.
   */
  protected resumoAnterior(ex: ExercicioLocal): string | null {
    const series = this.anteriores().get(ex.exercicioId)?.series ?? [];
    const total = blocos(series).length;
    if (ehPesoCorporal(ex)) {
      const reps = series.filter(s => !ehDrop(s)).map(s => s.reps ?? 0);
      if (reps.length === 0) return null;
      const max = Math.max(...reps);
      const unidade = (n: number) => `${n} ${n === 1 ? 'rep' : 'reps'}`;
      return reps.every(r => r === max) ? `${total} × ${unidade(max)}` : `${total} séries · melhor ${unidade(max)}`;
    }
    const comCarga = series.filter(s => !ehDrop(s) && s.reps !== null && s.carga !== null);
    if (comCarga.length === 0) return null;
    const melhor = comCarga.reduce((m, s) => ((s.carga ?? 0) > (m.carga ?? 0) ? s : m));
    const iguais = comCarga.every(s => s.carga === melhor.carga && s.reps === melhor.reps);
    return iguais
      ? `${total} × ${melhor.reps} @ ${this.kg(melhor.carga ?? 0)} kg`
      : `${total} séries · melhor ${melhor.reps} × ${this.kg(melhor.carga ?? 0)} kg`;
  }

  protected ativarSerie(bloco: number): void {
    this.serieAberta.set(bloco);
  }

  ngOnDestroy(): void {
    manterTelaLigada(false);
    cancelarFimDescanso(); // o descanso é desta tela: saindo dela, ele acaba
    // Só a navegação passa aqui; o app morto pelo sistema não, e aí o descanso gravado volta ao reabrir.
    if (!this.carregando()) this.store.gravarTela({ indice: this.indice(), descanso: null });
    if (this.intervalo) clearInterval(this.intervalo);
    if (this.esconderNivel) clearTimeout(this.esconderNivel);
  }

  private tique(): void {
    const agora = Date.now();
    this.agora.set(agora);
    const fim = this.fimDescanso();
    if (fim !== null && agora >= fim) {
      this.fimDescanso.set(null);
      vibrar('forte');
    }
  }

  // --- navegação entre exercícios ---

  protected irPara(delta: -1 | 1): void {
    const total = this.sessao()?.exercicios.length ?? 0;
    this.indice.update(i => Math.min(total - 1, Math.max(0, i + delta)));
    this.serieAberta.set(null);
  }

  // --- trocar exercício (só nesta sessão) ---

  /** Só antes da primeira série concluída: série feita num exercício não passa para outro (recorde e XP errados). */
  protected readonly podeTrocar = computed(() => {
    const ex = this.exercicio();
    return !!ex && seriesFeitas(ex) === 0;
  });

  /** Seletor no grupo do original, folha "Trocar por" (normal ou drop-set) e "Anterior" do exercício novo. */
  protected ampliarFoto(nome: string, fotos: readonly string[], indice: number): void {
    verFotos(this.dialogo, { nome, fotos, indice });
  }

  protected trocarExercicio(): void {
    const ex = this.exercicio();
    if (!ex || !this.podeTrocar()) return;
    const indice = this.indice();
    this.dialogo
      .open<SeletorExercicioDialogo, DadosSeletor, Exercicio>(SeletorExercicioDialogo, {
        panelClass: 'dialogo-cheio',
        maxWidth: '100vw',
        width: '100vw',
        height: '100dvh',
        data: { grupo: ex.grupoMuscular, excluir: ex.exercicioId },
      })
      .afterClosed()
      .subscribe(novo => {
        if (!novo) return;
        this.dialogo
          .open<TrocaExercicioDialogo, DadosTroca, ConfigTroca>(TrocaExercicioDialogo, {
            panelClass: 'dialogo-folha',
            position: { bottom: '0' },
            width: '512px',
            maxWidth: '100vw',
            ariaLabel: 'Trocar exercício',
            data: { exercicio: novo, original: ex.nome, reps: ex.metaRepsMin },
          })
          .afterClosed()
          .subscribe(config => config && this.aplicarTroca(indice, novo, config));
      });
  }

  // --- adicionar, reordenar e remover exercícios (só nesta sessão; ao concluir, podem ir para o plano) ---

  /** Volta a tela para o exercício `id` (a lista pode tê-lo movido); se ele saiu, fica na mesma posição. */
  private seguir(id: string | undefined): void {
    const exercicios = this.sessao()?.exercicios ?? [];
    const i = exercicios.findIndex(e => e.id === id);
    this.indice.set(i !== -1 ? i : Math.max(0, Math.min(this.indice(), exercicios.length - 1)));
    this.serieAberta.set(null);
  }

  protected abrirLista(): void {
    const atual = this.exercicio()?.id;
    if (!atual) return;
    this.dialogo
      .open<ExerciciosTreinoDialogo, DadosExercicios, ResultadoLista>(ExerciciosTreinoDialogo, {
        panelClass: 'dialogo-folha',
        position: { bottom: '0' },
        width: '512px',
        maxWidth: '100vw',
        ariaLabel: 'Exercícios do treino',
        data: { atualId: atual },
      })
      .afterClosed()
      .subscribe(r => {
        this.seguir(r && 'ir' in r ? r.ir : atual);
        if (r && 'adicionar' in r) this.adicionarExercicio();
      });
  }

  /** Seletor com o catálogo inteiro e a folha da troca ("Adicionar"); entra depois do atual e a tela vai para ele. */
  protected adicionarExercicio(): void {
    const ex = this.exercicio();
    if (!ex) return;
    if (this.cheio()) {
      this.aviso.open(`O treino já tem ${MAX_EXERCICIOS} exercícios, o máximo.`, undefined, { duration: 3000 });
      return;
    }
    this.dialogo
      .open<SeletorExercicioDialogo, DadosSeletor, Exercicio>(SeletorExercicioDialogo, {
        panelClass: 'dialogo-cheio',
        maxWidth: '100vw',
        width: '100vw',
        height: '100dvh',
        data: {},
      })
      .afterClosed()
      .subscribe(novo => {
        if (!novo) return;
        this.dialogo
          .open<TrocaExercicioDialogo, DadosTroca, ConfigTroca>(TrocaExercicioDialogo, {
            panelClass: 'dialogo-folha',
            position: { bottom: '0' },
            width: '512px',
            maxWidth: '100vw',
            ariaLabel: 'Adicionar exercício',
            data: { exercicio: novo, original: ex.nome, reps: META_PADRAO.repsMin, adicionar: true },
          })
          .afterClosed()
          .subscribe(config => config && this.aplicarAdicao(ex.id, novo, config));
      });
  }

  private aplicarAdicao(depoisDe: string, novo: Exercicio, config: ConfigTroca): void {
    this.carregarUltimos([novo.id]);
    // Sem histórico (ou se a busca falhar) as cargas começam vazias, como na troca.
    this.api.anteriores([novo.id], this.sessao()?.planoId).pipe(catchError(() => of([]))).subscribe(lista => {
      const anterior = lista[0];
      if (anterior) this.anteriores.update(m => new Map(m).set(novo.id, anterior));
      const adicionado = exercicioAdicionado(novoId(), novo, config, anterior, (reps, carga, tipo) => this.store.serieNova(reps, carga, tipo));
      const posicao = (this.sessao()?.exercicios.findIndex(e => e.id === depoisDe) ?? -1) + 1;
      this.store.inserirExercicio(posicao, adicionado);
      this.seguir(adicionado.id);
    });
  }

  protected removerAtual(): void {
    const ex = this.exercicio();
    if (!ex || !this.podeTrocar()) return;
    confirmarRemocao(this.dialogo, ex).subscribe(ok => {
      const i = this.sessao()?.exercicios.findIndex(e => e.id === ex.id) ?? -1;
      if (!ok || i === -1) return;
      this.store.removerExercicio(i);
      this.seguir(undefined);
    });
  }

  /** Configurações por cima do treino: sair da tela encerraria o descanso em curso. */
  protected abrirConfiguracoes(): void {
    this.dialogo
      .open(ConfiguracoesTreinoDialogo, {
        panelClass: 'dialogo-folha',
        position: { bottom: '0' },
        width: '512px',
        maxWidth: '100vw',
        ariaLabel: 'Configurações de treino',
      })
      .afterClosed()
      .subscribe(() => this.passo.set(lerPassoCarga()));
  }

  private aplicarTroca(indice: number, novo: Exercicio, config: ConfigTroca): void {
    this.carregarUltimos([novo.id]);
    // Sem histórico (ou se a busca falhar) as cargas começam vazias.
    this.api.anteriores([novo.id], this.sessao()?.planoId).pipe(catchError(() => of([]))).subscribe(lista => {
      const anterior = lista[0];
      if (anterior) this.anteriores.update(m => new Map(m).set(novo.id, anterior));
      this.store.atualizarExercicio(indice, e =>
        trocarExercicio(e, novo, config, anterior, (reps, carga, tipo) => this.store.serieNova(reps, carga, tipo)),
      );
      this.serieAberta.set(null);
    });
  }

  // --- séries ---

  /** Carga e reps mudam por aqui, para descerem às séries seguintes e aos drops. */
  private editar(serie: number, mudanca: (s: SerieLocal) => SerieLocal): void {
    this.store.atualizarExercicio(this.indice(), e => ({ ...e, series: editarSerie(e.series, serie, mudanca(e.series[serie])) }));
  }

  protected ajustarReps(serie: number, delta: 1 | -1): void {
    vibrar('leve');
    this.editar(serie, s => {
      const reps = Math.min(REPS_MAX, Math.max(0, (s.reps ?? 0) + delta));
      return { ...s, reps, concluida: s.concluida && reps >= 1 };
    });
  }

  protected ajustarCarga(serie: number, delta: 1 | -1): void {
    vibrar('leve');
    this.editar(serie, s => ({
      ...s,
      carga: passoCarga(s.carga ?? 0, delta, this.passo()),
    }));
  }

  protected digitarReps(serie: number, evento: Event): void {
    const valor = parseInt((evento.target as HTMLInputElement).value, 10);
    const reps = Number.isNaN(valor) ? null : Math.min(REPS_MAX, Math.max(0, valor));
    this.editar(serie, s => ({
      ...s,
      reps,
      concluida: s.concluida && (reps ?? 0) >= 1,
    }));
  }

  /** Carga no campo editável: vírgula decimal e sem separador de milhar, que o `digitarCarga` não leria (102,5). */
  protected textoCarga(carga: number): string {
    return String(carga).replace('.', ',');
  }

  protected digitarCarga(serie: number, evento: Event): void {
    const valor = parseFloat((evento.target as HTMLInputElement).value.replace(',', '.'));
    this.editar(serie, s => ({
      ...s,
      carga: Number.isNaN(valor) ? null : limparCarga(valor),
    }));
  }

  /** Check do bloco (na série normal): conclui o drop-set inteiro; o store copia o check para os drops. */
  protected alternarConcluida(serie: number): void {
    const ex = this.exercicio();
    const atual = ex?.series[serie];
    if (!ex || !atual || ehDrop(atual)) return;
    if (!atual.concluida && (atual.reps ?? 0) < 1) {
      this.aviso.open('Informe pelo menos 1 repetição para concluir a série.', undefined, { duration: 3000 });
      return;
    }
    const nivelAntes = this.barraNivel()?.nivel ?? null;
    this.store.atualizarSerie(this.indice(), serie, s => ({ ...s, concluida: !s.concluida }));
    if (!atual.concluida) {
      const nivel = this.barraNivel()?.nivel ?? null;
      if (nivel !== null && nivelAntes !== null && nivel > nivelAntes) this.mostrarNivelNovo(nivel);
      else vibrar('leve');
      // A série concluída sai do bloco da "série atual" e vira uma linha fechada: o efeito toca no check dela
      // já no lugar novo, depois de a tela ser redesenhada (o botão tocado não existe mais).
      afterNextRender(
        () => {
          const check = this.host.nativeElement.querySelector<HTMLElement>(`.check[data-serie="${serie}"]`);
          if (check) efeitoCheck(check);
        },
        { injector: this.injector },
      );
    }
    this.serieAberta.set(null); // a próxima série pendente passa a ser a atual
    if (!atual.concluida && ex.metaDescansoSegundos) {
      const numero = this.blocos().findIndex(b => b.inicio === serie) + 1;
      this.iniciarDescanso(ex.metaDescansoSegundos, `${ex.nome}, série ${numero}`);
    }
    // Concluiu a última série que faltava: o resumo abre sozinho, por cima do descanso (que segue correndo).
    if (!atual.concluida && this.completo() && !this.resumoAberto()) this.abrirResumo();
  }

  private mostrarNivelNovo(nivel: number): void {
    vibrar('forte');
    this.nivelNovo.set(nivel);
    if (this.esconderNivel) clearTimeout(this.esconderNivel);
    this.esconderNivel = setTimeout(() => this.nivelNovo.set(null), 5000);
  }

  protected adicionarSerie(): void {
    if (this.blocos().length >= MAX_SERIES) return;
    this.store.atualizarExercicio(this.indice(), e => {
      const ultima: SerieLocal | undefined = e.series.filter(s => !ehDrop(s)).at(-1);
      const nova = this.store.serieNova(ultima?.reps ?? e.metaRepsMin, ehPesoCorporal(e) ? null : ultima?.carga ?? e.metaCarga);
      return { ...e, series: [...e.series, nova] };
    });
    this.serieAberta.set(this.blocos().length - 1);
  }

  protected removerSerie(bloco: Bloco): void {
    const fora = new Set([bloco.inicio, ...bloco.drops]);
    this.store.atualizarExercicio(this.indice(), e => ({ ...e, series: e.series.filter((_, i) => !fora.has(i)) }));
    this.serieAberta.set(null);
  }

  /** Drop novo no fim do bloco (só em exercício planejado como drop-set), com 80% da carga da última etapa (múltiplo de 5) e 2 reps a mais. */
  protected adicionarDrop(bloco: Bloco): void {
    if (!this.exercicio()?.metaDrops || bloco.drops.length >= MAX_DROPS) return;
    const fim = bloco.drops.at(-1) ?? bloco.inicio;
    this.store.atualizarExercicio(this.indice(), e => {
      const drop = this.store.serieNova(repsDrop(e.series[fim].reps), cargaDrop(e.series[fim].carga), 'DROP');
      return { ...e, series: [...e.series.slice(0, fim + 1), drop, ...e.series.slice(fim + 1)] };
    });
  }

  protected removerDrop(serie: number): void {
    this.store.atualizarExercicio(this.indice(), e => ({ ...e, series: e.series.filter((_, i) => i !== serie) }));
  }

  // --- descanso ---

  /** Texto da notificação do descanso em curso (exercício e série), para reagendar ao somar ou tirar tempo. */
  private textoDescanso = '';

  private iniciarDescanso(segundos: number, texto: string): void {
    this.textoDescanso = texto;
    this.totalDescanso.set(segundos);
    this.agora.set(Date.now());
    const fim = Date.now() + segundos * 1000;
    if (devePedirAlarmeExato() && avisoDescansoLigado()) {
      // Primeiro descanso no app: explica e pede o alarme exato antes de agendar (e antes do pedido de notificação do sistema).
      this.fimDescanso.set(fim);
      void this.explicarAlarmeExato();
    } else {
      this.definirFimDescanso(fim);
    }
  }

  /** Uma vez só: sem "Alarmes e lembretes", o Android atrasa o aviso em até 75% do descanso. */
  private async explicarAlarmeExato(): Promise<void> {
    const permitir = await firstValueFrom(
      this.dialogo
        .open(ConfirmarDialogo, {
          panelClass: 'dialogo-confirmar',
          data: {
            titulo: 'Aviso do descanso na hora certa',
            mensagem:
              'Para o aviso do fim do descanso chegar na hora, mesmo com a tela bloqueada, permita "Alarmes e lembretes" para o TrainingApp na próxima tela.',
            confirmar: 'Permitir',
            cancelar: 'Agora não',
            primario: true,
          },
        })
        .afterClosed(),
      { defaultValue: false },
    );
    await pedirAlarmeExato(!!permitir);
    this.definirFimDescanso(this.fimDescanso()); // agenda o descanso em curso (exato, se permitiu)
    if (alarmeExato()) void reagendarLembretes();
  }

  /** Muda o fim do descanso na tela e na notificação do app (null encerra os dois). */
  private definirFimDescanso(fim: number | null): void {
    this.fimDescanso.set(fim);
    if (fim === null) cancelarFimDescanso();
    else void agendarFimDescanso(fim, this.textoDescanso);
  }

  protected maisDescanso(): void {
    const fim = this.fimDescanso();
    if (fim === null) return;
    this.definirFimDescanso(fim + 15_000);
    this.totalDescanso.update(t => t + 15);
  }

  protected menosDescanso(): void {
    const fim = this.fimDescanso();
    if (fim === null) return;
    // Tirar 15 s de um descanso que tem menos que isso a correr encerra o descanso.
    if (fim - Date.now() <= 15_000) {
      this.definirFimDescanso(null);
      return;
    }
    this.definirFimDescanso(fim - 15_000);
    this.totalDescanso.update(t => Math.max(1, t - 15));
  }

  protected pularDescanso(): void {
    this.definirFimDescanso(null);
  }

  // --- encerrar ---

  protected abrirResumo(): void {
    this.previa.set(null);
    this.resumoAberto.set(true);
    void this.carregarPrevia();
  }

  /** Salva o treino e pede à API o XP exato; sem rede ou com erro, o XP fica como "—". */
  private async carregarPrevia(): Promise<void> {
    try {
      await this.store.sincronizar();
      const id = this.store.sessao()?.id;
      if (!id || this.store.status() === 'erro') return;
      this.previa.set(await firstValueFrom(this.api.obter(id)));
    } catch {
      this.previa.set(null);
    }
  }

  protected concluir(): void {
    this.encerrar('CONCLUIDA', '/historico', 'Treino salvo.');
  }

  protected abandonar(): void {
    this.dialogo
      .open(ConfirmarDialogo, {
        panelClass: 'dialogo-confirmar',
        data: {
          titulo: 'Abandonar treino',
          mensagem: 'O treino será encerrado sem avançar a rotação. As séries feitas ficam no histórico, sem XP.',
          confirmar: 'Abandonar',
          cancelar: 'Continuar treino',
        },
      })
      .afterClosed()
      .subscribe(ok => ok && this.encerrar('ABANDONADA', '/hoje', 'Treino abandonado.'));
  }

  private async encerrar(estado: 'CONCLUIDA' | 'ABANDONADA', destino: string, mensagem: string): Promise<void> {
    if (this.encerrando()) return;
    this.encerrando.set(true);
    try {
      const antes = this.gamificacao.dados();
      // Lido antes de encerrar: ao encerrar, o treino guardado no aparelho é apagado.
      const itensNoPlano = this.store.lerItensPlano();
      const resposta = await this.store.encerrar(estado);
      // O resumo abre ainda nesta tela: o descanso em curso acaba aqui, sem esperar a saída dela.
      this.definirFimDescanso(null);
      // Treinou hoje: o lembrete de hoje sai (o texto do próximo dia volta quando a tela Hoje falar com a API).
      if (estado === 'CONCLUIDA') atualizarContextoLembrete(null, true);
      if (resposta === 'offline') {
        this.aviso.open('Sem conexão: o treino ficou salvo no aparelho e vai para a nuvem quando a rede voltar.', 'OK', {
          duration: 6000,
        });
        await this.roteador.navigate(['/hoje']);
        return;
      }
      const depoisDoResultado = estado === 'CONCLUIDA' && resposta ? await this.mostrarResultado(resposta, antes, itensNoPlano) : null;
      if (depoisDoResultado) {
        await this.roteador.navigate([depoisDoResultado]);
        return;
      }
      this.gamificacao.atualizar();
      this.aviso.open(this.mensagemFinal(mensagem, resposta?.xpGanho ?? 0, resposta?.recordes?.length ?? 0), undefined, {
        duration: 5000,
      });
      await this.roteador.navigate([destino]);
    } catch (e) {
      this.aviso.open(mensagemErro(e), 'OK', { duration: 6000 });
    } finally {
      this.encerrando.set(false);
    }
  }

  /**
   * Para onde ir depois do resultado: "Ver histórico" leva ao Histórico; o voltar do Android, à Hoje, de onde o
   * treino começou. null: não deu para mostrar o resultado.
   */
  private async mostrarResultado(sessao: SessaoLocal, antes: Gamificacao | null, itensNoPlano: number | null): Promise<string | null> {
    try {
      const depois = await firstValueFrom(this.gamificacaoApi.resumo());
      this.gamificacao.dados.set(depois);
      // Sem o plano (rede, plano apagado), só não oferece levar as mudanças para ele.
      const plano = sessao.planoId ? await firstValueFrom(this.planosApi.obter(sessao.planoId)).catch(() => null) : null;
      const mudancas = plano ? mudancasPlano(sessao, plano, itensNoPlano) : null;
      const escolha = await firstValueFrom(
        this.dialogo
          .open<ResultadoTreinoDialogo, unknown, 'historico'>(ResultadoTreinoDialogo, {
            panelClass: 'dialogo-confirmar',
            maxWidth: '95vw',
            width: '480px',
            // Foco no diálogo, não no botão do fim: com o resultado longo ele abriria já rolado, escondendo o XP.
            autoFocus: 'dialog',
            data: { sessao, antes, depois, mudancas },
          })
          .afterClosed(),
        { defaultValue: undefined },
      );
      return escolha === 'historico' ? '/historico' : '/hoje';
    } catch {
      return null;
    }
  }

  private mensagemFinal(base: string, xp: number, recordes: number): string {
    if (xp === 0) return base;
    const pr = recordes > 0 ? ` · ${recordes} ${recordes === 1 ? 'recorde' : 'recordes'} 🏆` : '';
    return `${base} +${xp} XP${pr}`;
  }

  protected voltar(): void {
    this.roteador.navigate(['/hoje']);
  }
}
