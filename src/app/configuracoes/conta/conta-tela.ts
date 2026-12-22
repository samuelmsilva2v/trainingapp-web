import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { ConfirmarDialogo } from '../../compartilhado/confirmar-dialogo';
import { EstadoErro } from '../../compartilhado/estado-erro';
import { ForcaSenha } from '../../compartilhado/forca-senha';
import { AuthApi, ProvaIdentidade, mensagemErro } from '../../core/api/api';
import { Falha, falhaDe } from '../../core/api/falha';
import { AuthStore } from '../../core/auth/auth-store';
import { CofreRefresh } from '../../core/auth/cofre-refresh';
import { GoogleNativo } from '../../core/auth/google-nativo';
import { senhaForte } from '../../core/auth/senha';
import { PerfilStore } from '../../core/dominio/perfil-store';
import { TreinoStore } from '../../core/dominio/treino-store';

/** E-mail, senha, sair e excluir. Sem rede o Sair continua disponível. */
@Component({
  selector: 'app-conta-tela',
  imports: [EstadoErro, ForcaSenha],
  templateUrl: './conta-tela.html',
  styleUrls: ['../../compartilhado/cartoes.scss', '../configuracoes-tela.scss', './conta-tela.scss'],
})
export class ContaTela implements OnInit {
  private readonly auth = inject(AuthStore);
  private readonly authApi = inject(AuthApi);
  private readonly aviso = inject(MatSnackBar);
  private readonly dialogo = inject(MatDialog);
  private readonly google = inject(GoogleNativo);
  private readonly noApp = inject(CofreRefresh).noApp;
  private readonly roteador = inject(Router);
  private readonly treino = inject(TreinoStore);
  protected readonly perfil = inject(PerfilStore);

  protected readonly erro = signal<Falha | null>(null);
  protected readonly salvando = signal(false);
  protected readonly trocandoSenha = signal(false);
  protected readonly senhaAtual = signal('');
  protected readonly novaSenha = signal('');
  protected readonly confirmacaoSenha = signal('');
  protected readonly mostrarSenhas = signal(false);
  protected readonly senhaValida = computed(
    () => this.senhaAtual().length > 0 && senhaForte(this.novaSenha()) && this.confirmacaoSenha() === this.novaSenha(),
  );
  protected readonly excluindo = signal(false);
  protected readonly senhaExclusao = signal('');
  /** Conta só do Google: o botão de confirmar só habilita quando o login do Google está pronto. */
  protected readonly googlePronto = signal(false);
  /** Só no app: o client id web que o Credential Manager usa. */
  private webClientId: string | null = null;

  ngOnInit(): void {
    document.documentElement.scrollTop = 0; // a rolagem da tela anterior ficaria
    if (!this.perfil.dados()) this.carregar();
  }

  protected carregar(): void {
    this.erro.set(null);
    this.perfil.carregar().subscribe({ error: e => this.erro.set(falhaDe(e)) });
  }

  protected voltar(): void {
    void this.roteador.navigate(['/configuracoes']);
  }

  protected trocarSenha(): void {
    if (!this.senhaValida() || this.salvando()) return;
    this.salvando.set(true);
    this.authApi.trocarSenha(this.senhaAtual(), this.novaSenha()).subscribe({
      next: () => {
        this.salvando.set(false);
        this.trocandoSenha.set(false);
        this.senhaAtual.set('');
        this.novaSenha.set('');
        this.confirmacaoSenha.set('');
        this.aviso.open('Senha alterada. Os outros aparelhos foram desconectados.', undefined, { duration: 4000 });
      },
      error: e => {
        this.salvando.set(false);
        this.aviso.open(mensagemErro(e), 'OK', { duration: 6000 });
      },
    });
  }

  /** Abre a confirmação. Na conta só do Google a prova é um login novo pelo Credential Manager (só no app). */
  protected abrirExclusao(): void {
    this.excluindo.set(true);
    if (this.perfil.dados()?.temSenha || this.webClientId || !this.noApp) return;
    this.authApi.config().subscribe({
      next: ({ googleClientId }) => {
        if (!googleClientId) return;
        this.webClientId = googleClientId;
        this.googlePronto.set(true);
      },
      error: () => undefined,
    });
  }

  protected cancelarExclusao(): void {
    this.excluindo.set(false);
    this.senhaExclusao.set('');
  }

  protected excluirComSenha(): void {
    if (!this.senhaExclusao() || this.salvando()) return;
    this.excluir({ senha: this.senhaExclusao() });
  }

  protected confirmarComGoogle(): void {
    if (this.webClientId) void this.confirmarComGoogleNativo(this.webClientId);
  }

  private async confirmarComGoogleNativo(webClientId: string): Promise<void> {
    const idToken = await this.google.idToken(webClientId).catch(() => null);
    if (!idToken) {
      this.aviso.open('O Google não autorizou a confirmação. Tente de novo.', 'OK', { duration: 6000 });
      return;
    }
    this.excluir({ idToken });
  }

  private excluir(prova: ProvaIdentidade): void {
    this.salvando.set(true);
    // Deu certo: o app recarrega na tela de login e nada da conta fica na memória.
    this.auth.excluirConta(prova).subscribe({
      error: e => {
        this.salvando.set(false);
        this.aviso.open(mensagemErro(e), 'OK', { duration: 6000 });
      },
    });
  }

  /** Sair apaga o treino guardado no aparelho: se ele ainda não chegou à API, pergunta antes. */
  protected sair(): void {
    if (!this.treino.temTreinoNaoEnviado()) {
      this.auth.sair().subscribe();
      return;
    }
    this.dialogo
      .open(ConfirmarDialogo, {
        panelClass: 'dialogo-confirmar',
        data: {
          titulo: 'Sair e perder o treino?',
          mensagem: 'Há um treino que ainda não foi enviado. Se sair agora, ele se perde. Conecte à internet e espere ele ser enviado.',
          confirmar: 'Sair e perder',
          cancelar: 'Ficar',
        },
      })
      .afterClosed()
      .subscribe(ok => ok && this.auth.sair().subscribe());
  }
}
