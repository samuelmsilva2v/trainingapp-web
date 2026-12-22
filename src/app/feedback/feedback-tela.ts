import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { App } from '@capacitor/app';
import { FeedbackApi } from '../core/api/api';
import { NO_APP } from '../core/auth/cofre-refresh';
import { CategoriaFeedback } from '../core/api/modelos';
import { fecharAoVoltar } from '../core/android/voltar';
import { ARQUIVO_MAX_BYTES, IMAGENS_MAX, REDUZIR_IMAGEM, base64 } from './imagem';

export const MENSAGEM_MIN = 10;
export const MENSAGEM_MAX = 2000;
const USER_AGENT_MAX = 500;

export const CATEGORIAS: { valor: CategoriaFeedback; rotulo: string; icone: string }[] = [
  { valor: 'BUG', rotulo: 'Reportar bug', icone: 'bug_report' },
  { valor: 'SUGESTAO', rotulo: 'Sugestão', icone: 'lightbulb' },
  { valor: 'EXERCICIO', rotulo: 'Exercício ou catálogo', icone: 'fitness_center' },
  { valor: 'OUTRO', rotulo: 'Outros', icone: 'chat' },
];

/** Mensagem de falha no envio; o texto continua no formulário em todos os casos. */
export function mensagemFalha(erro: unknown): string {
  if (erro instanceof HttpErrorResponse) {
    if (erro.status === 0) return 'Sem conexão. Tente de novo mais tarde.';
    if (erro.status === 429) return 'Limite de envios do dia atingido.';
  }
  return 'Não foi possível enviar. Tente de novo mais tarde.';
}

/** Reportar bug ou sugestão: vai por e-mail para a equipe, que só lê; não há resposta. */
@Component({
  selector: 'app-feedback-tela',
  templateUrl: './feedback-tela.html',
  styleUrl: './feedback-tela.scss',
})
export class FeedbackTela {
  private readonly api = inject(FeedbackApi);
  private readonly roteador = inject(Router);
  private readonly aviso = inject(MatSnackBar);
  private readonly reduzir = inject(REDUZIR_IMAGEM);

  protected readonly categorias = CATEGORIAS;
  protected readonly imagensMax = IMAGENS_MAX;
  protected readonly mensagemMax = MENSAGEM_MAX;

  protected readonly categoria = signal<CategoriaFeedback | null>(null);
  protected readonly mensagem = signal('');
  /** Data URLs já reduzidos: servem de miniatura e de conteúdo do envio. */
  protected readonly imagens = signal<string[]>([]);
  protected readonly lendoImagem = signal(false);
  protected readonly enviando = signal(false);
  protected readonly erro = signal<string | null>(null);
  /** A tela de onde a pessoa chegou ao Perfil (vem no state da navegação; some se a página for recarregada). */
  private readonly tela: string | null = (history.state?.tela as string | undefined) ?? null;

  protected readonly aberto = signal(false);
  private readonly fecharLista = fecharAoVoltar(() => this.aberto() && (this.aberto.set(false), true));
  private readonly escolhida = computed(() => CATEGORIAS.find(c => c.valor === this.categoria()));
  protected readonly icone = computed(() => this.escolhida()?.icone ?? 'chat');
  protected readonly rotuloCategoria = computed(() => this.escolhida()?.rotulo ?? 'Selecione…');
  protected readonly tamanho = computed(() => this.mensagem().trim().length);
  protected readonly mensagemValida = computed(() => this.tamanho() >= MENSAGEM_MIN && this.tamanho() <= MENSAGEM_MAX);
  /** O que falta para enviar; o botão fica habilitado e mostra isto no lugar de só ficar apagado. */
  protected readonly pendencia = computed((): string | null =>
    this.categoria() === null ? 'Escolha uma categoria.'
      : this.tamanho() < MENSAGEM_MIN ? `Escreva pelo menos ${MENSAGEM_MIN} caracteres na mensagem.`
      : !this.mensagemValida() ? `A mensagem passou de ${MENSAGEM_MAX} caracteres.`
      : null);

  protected escolherCategoria(valor: CategoriaFeedback): void {
    this.categoria.set(valor);
    this.aberto.set(false);
  }

  protected async anexar(evento: Event): Promise<void> {
    const campo = evento.target as HTMLInputElement;
    const arquivo = campo.files?.[0];
    // Sem limpar, escolher de novo a imagem que acabou de ser removida não dispara o change.
    campo.value = '';
    if (!arquivo || this.lendoImagem() || this.imagens().length >= IMAGENS_MAX) return;
    this.erro.set(null);
    if (arquivo.size > ARQUIVO_MAX_BYTES) {
      this.erro.set('Escolha uma imagem de até 10 MB.');
      return;
    }
    this.lendoImagem.set(true);
    try {
      const imagem = await this.reduzir(arquivo);
      this.imagens.update(atuais => [...atuais, imagem]);
    } catch (e) {
      console.warn('Relato: falha ao ler a imagem', e);
      this.erro.set('Não foi possível ler essa imagem. Tente outra.');
    } finally {
      this.lendoImagem.set(false);
    }
  }

  protected removerImagem(indice: number): void {
    this.imagens.update(atuais => atuais.filter((_, i) => i !== indice));
  }

  protected async enviar(): Promise<void> {
    const categoria = this.categoria();
    if (this.enviando() || this.lendoImagem()) return;
    const pendencia = this.pendencia();
    if (pendencia || !categoria) {
      this.erro.set(pendencia);
      return;
    }
    this.enviando.set(true);
    this.erro.set(null);
    const versaoApp = NO_APP ? (await App.getInfo()).version : null;
    this.api.enviar({
      categoria,
      mensagem: this.mensagem().trim(),
      plataforma: NO_APP ? 'android' : 'web',
      versaoApp,
      tela: this.tela,
      userAgent: navigator.userAgent.slice(0, USER_AGENT_MAX),
      imagens: this.imagens().map(base64),
    }).subscribe({
      next: () => {
        this.aviso.open('Obrigado! Recebemos sua mensagem.', undefined, { duration: 3000 });
        void this.roteador.navigate(['/configuracoes']);
      },
      error: e => {
        this.erro.set(mensagemFalha(e));
        this.enviando.set(false);
      },
    });
  }

  protected voltar(): void {
    void this.roteador.navigate(['/configuracoes']);
  }
}
