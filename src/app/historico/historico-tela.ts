import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CorpoPainel } from './corpo/corpo-painel';
import { ConfirmarDialogo } from '../compartilhado/confirmar-dialogo';
import { SessoesApi, mensagemErro } from '../core/api/api';
import { TEXTOS_FALHA, Falha, falhaDe } from '../core/api/falha';
import { EstadoErro } from '../compartilhado/estado-erro';
import { IlustracaoVazio, textoVazioTema } from '../compartilhado/ilustracao-vazio';
import { Carregando } from '../compartilhado/carregando';
import { GamificacaoStore } from '../core/dominio/gamificacao-store';
import { duracaoMinutos, formatarCarga, formatarDataRelativa, formatarKg } from '../core/formatos';
import { SessaoLocal, SessaoResumo } from '../core/api/modelos';
import { blocos, ehPesoCorporal, xpTreino } from '../core/dominio/series';
import { Periodo, inicioCobertura, partesTempo, resumirPeriodo, rotuloPeriodo } from './resumo';

const TAMANHO_PAGINA = 20;

interface Mes {
  chave: string;
  rotulo: string;
  sessoes: SessaoResumo[];
  concluidas: number;
}

@Component({
  selector: 'app-historico-tela',
  imports: [RouterLink, EstadoErro, Carregando, IlustracaoVazio, CorpoPainel],
  templateUrl: './historico-tela.html',
  styleUrl: './historico-tela.scss',
})
export class HistoricoTela implements OnInit {
  private readonly api = inject(SessoesApi);
  private readonly dialogo = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  protected readonly textoVazio = textoVazioTema();
  private readonly gamificacao = inject(GamificacaoStore);

  protected readonly sessoes = signal<SessaoResumo[]>([]);
  protected readonly carregando = signal(true);
  protected readonly carregandoMais = signal(false);
  protected readonly temMais = signal(false);
  protected readonly erro = signal<Falha | null>(null);
  protected readonly abertas = signal<ReadonlySet<string>>(new Set());
  protected readonly detalhes = signal<ReadonlyMap<string, SessaoLocal>>(new Map());
  protected readonly erroDetalhe = signal<string | null>(null);
  protected readonly periodo = signal<Periodo>('SEMANA');
  private readonly roteador = inject(Router);
  /** Sessões (a lista) ou Corpo; vem da URL para o card da Hoje abrir direto no Corpo. */
  protected readonly visao = signal<'sessoes' | 'corpo'>(
    inject(ActivatedRoute).snapshot.queryParamMap.get('visao') === 'corpo' ? 'corpo' : 'sessoes',
  );

  protected readonly duracaoMinutos = duracaoMinutos;
  protected readonly formatarKg = formatarKg;
  protected readonly xpTreino = xpTreino;
  protected readonly textos = TEXTOS_FALHA;
  protected readonly formatarCarga = formatarCarga;
  protected readonly blocos = blocos;
  protected readonly pesoCorporal = ehPesoCorporal;
  protected readonly formatarDataRelativa = formatarDataRelativa;
  protected readonly partesTempo = partesTempo;

  private pagina = 0;
  private readonly hoje = new Date();
  /** O resumo da semana e do mês só fica certo com o histórico carregado até aqui. */
  private readonly cobertura = inicioCobertura(this.hoje).getTime();

  protected readonly resumo = computed(() => resumirPeriodo(this.sessoes(), this.periodo(), this.hoje));
  protected readonly rotuloPeriodo = computed(() => rotuloPeriodo(this.periodo(), this.hoje));

  protected readonly meses = computed<Mes[]>(() => {
    const porMes = new Map<string, Mes>();
    for (const s of this.sessoes()) {
      const data = new Date(s.iniciadoEm);
      const chave = `${data.getFullYear()}-${data.getMonth()}`;
      let mes = porMes.get(chave);
      if (!mes) {
        const rotulo = data.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
        mes = { chave, rotulo, sessoes: [], concluidas: 0 };
        porMes.set(chave, mes);
      }
      mes.sessoes.push(s);
      if (s.estado === 'CONCLUIDA') mes.concluidas++;
    }
    return [...porMes.values()];
  });

  protected mudarVisao(visao: 'sessoes' | 'corpo'): void {
    this.visao.set(visao);
    void this.roteador.navigate([], { queryParams: { visao: visao === 'corpo' ? 'corpo' : null }, replaceUrl: true });
  }

  ngOnInit(): void {
    this.carregarPagina();
  }

  protected carregarPagina(): void {
    const primeira = this.pagina === 0;
    (primeira ? this.carregando : this.carregandoMais).set(true);
    this.erro.set(null);
    this.api.historico(this.pagina, TAMANHO_PAGINA).subscribe({
      next: lista => {
        this.sessoes.update(atual => [...atual, ...lista]);
        this.temMais.set(lista.length === TAMANHO_PAGINA);
        this.pagina++;
        this.carregando.set(false);
        this.carregandoMais.set(false);
        // Segue buscando enquanto a página mais antiga ainda cai dentro do período do resumo.
        const maisAntiga = lista.at(-1);
        if (this.temMais() && maisAntiga && new Date(maisAntiga.iniciadoEm).getTime() >= this.cobertura) this.carregarPagina();
      },
      error: e => {
        this.erro.set(falhaDe(e));
        this.carregando.set(false);
        this.carregandoMais.set(false);
      },
    });
  }

  /** Apagado o treino que rendeu o XP do dia, a API passa o XP a outro treino do mesmo dia: relê a primeira página. */
  private atualizarXpSessoes(): void {
    this.api.historico(0, TAMANHO_PAGINA).subscribe({
      next: lista => {
        const novas = new Map(lista.map(s => [s.id, s]));
        this.sessoes.update(atual => atual.map(s => novas.get(s.id) ?? s));
      },
      error: () => undefined,
    });
  }

  protected alternar(sessao: SessaoResumo): void {
    const abertas = new Set(this.abertas());
    if (abertas.delete(sessao.id)) {
      this.abertas.set(abertas);
      return;
    }
    abertas.add(sessao.id);
    this.abertas.set(abertas);
    this.erroDetalhe.set(null);
    if (this.detalhes().has(sessao.id)) return;
    this.api.obter(sessao.id).subscribe({
      next: detalhe => this.detalhes.update(m => new Map(m).set(sessao.id, detalhe)),
      error: e => this.erroDetalhe.set(mensagemErro(e)),
    });
  }

  protected apagar(sessao: SessaoResumo): void {
    const xp = xpEstornado(sessao);
    const estorno = [
      xp > 0 ? `${xp} XP` : '',
      sessao.recordes > 0 ? `${sessao.recordes} ${sessao.recordes === 1 ? 'recorde' : 'recordes'}` : '',
    ].filter(Boolean).join(' e ');
    this.dialogo
      .open(ConfirmarDialogo, {
        panelClass: 'dialogo-confirmar',
        data: {
          titulo: 'Apagar treino',
          mensagem: `"${sessao.diaNome}" sai do histórico${estorno ? ` e ${estorno} serão estornados` : ''}. Isso não pode ser desfeito.`,
          confirmar: 'Apagar',
        },
      })
      .afterClosed()
      .subscribe(ok => ok && this.excluir(sessao));
  }

  private excluir(sessao: SessaoResumo): void {
    this.api.excluir(sessao.id).subscribe({
      next: () => {
        this.sessoes.update(lista => lista.filter(s => s.id !== sessao.id));
        this.gamificacao.atualizar();
        this.atualizarXpSessoes();
        const xp = xpEstornado(sessao);
        this.aviso.open(`Treino apagado${xp > 0 ? ` · −${xp} XP` : ''}`, undefined, { duration: 4000 });
      },
      error: e => this.aviso.open(mensagemErro(e), 'OK', { duration: 6000 }),
    });
  }

  protected diaSemana(iso: string): string {
    return new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  }
}

/** Conquistas e desafios ficam com o usuário ao apagar o treino: só o XP do treino (séries, recordes e sequência) sai. */
function xpEstornado(sessao: SessaoResumo): number {
  return sessao.xpGanho - (sessao.xpConquistas ?? 0) - (sessao.xpDesafios ?? 0);
}
