import { Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { TreinoStore } from '../core/dominio/treino-store';
import { IntegracaoAndroid } from '../core/android/integracao-android';
import { mensagemErro } from '../core/api/api';
import { Genero, Perfil } from '../core/api/modelos';
import { GamificacaoStore } from '../core/dominio/gamificacao-store';
import { PerfilStore } from '../core/dominio/perfil-store';
import { formatarKg } from '../core/formatos';
import { GeneroDialogo, generoPerguntado, marcarGeneroPerguntado } from './genero-dialogo';

@Component({
  selector: 'app-casca',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './casca.html',
  styleUrl: './casca.scss',
})
export class Casca implements OnInit {
  protected readonly gamificacao = inject(GamificacaoStore);
  protected readonly perfil = inject(PerfilStore);
  private readonly dialogo = inject(MatDialog);
  private readonly android = inject(IntegracaoAndroid);
  private readonly aviso = inject(MatSnackBar);
  private readonly roteador = inject(Router);
  /** Sem rede ou com erro: o topo mostra um ícone no lugar da foto. */
  protected readonly semPerfil = signal(false);
  private readonly url = toSignal(
    this.roteador.events.pipe(filter(e => e instanceof NavigationEnd), map(e => e.urlAfterRedirects)),
    { initialValue: this.roteador.url },
  );
  protected readonly noPerfil = computed(() => this.url().split(/[?#]/)[0] === '/perfil');
  protected readonly formatar = formatarKg;

  protected readonly abas = [
    { caminho: '/hoje', rotulo: 'Hoje', icone: 'fitness_center' },
    { caminho: '/planos', rotulo: 'Planos', icone: 'assignment' },
    { caminho: '/historico', rotulo: 'Histórico', icone: 'history' },
    { caminho: '/perfil', rotulo: 'Perfil', icone: 'person' },
  ];

  constructor() {
    // O Android guarda o app em segundo plano por dias: ao voltar, a sequência e o XP podem ter mudado (a sequência
    // morre sem treino). Vale também para a aba do navegador.
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') this.gamificacao.atualizar();
    };
    document.addEventListener('visibilitychange', aoVoltar);
    // O envio do treino feito sem rede roda ao abrir o app ou quando a rede volta, em qualquer aba: o aviso fica aqui.
    const treino = inject(TreinoStore);
    effect(() => {
      const recusado = treino.treinoRecusado();
      if (!recusado) return;
      this.aviso.open(recusado, 'OK', { duration: 15000 });
      treino.treinoRecusado.set(null);
    });
    // Com a barra de abas na tela, os avisos (snackbar) sobem acima dela para não cobrir as abas (styles.scss).
    document.body.classList.add('com-abas');
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('visibilitychange', aoVoltar);
      document.body.classList.remove('com-abas');
    });
  }

  ngOnInit(): void {
    this.gamificacao.atualizar();
    // Sem rede ou com erro, fica o tema do aparelho.
    this.perfil.carregar().subscribe({ next: p => this.perguntarGenero(p), error: () => this.semPerfil.set(true) });
  }

  /** Uma vez por conta neste aparelho; se não der para salvar, pergunta de novo na próxima abertura. */
  private perguntarGenero(perfil: Perfil): void {
    if (perfil.genero !== null || generoPerguntado()) return;
    this.dialogo
      .open<GeneroDialogo, void, Genero>(GeneroDialogo, {
        panelClass: 'dialogo-folha',
        position: { bottom: '0' },
        width: '512px',
        maxWidth: '100vw',
        disableClose: true,
        ariaLabel: 'Como você se identifica?',
      })
      .afterClosed()
      .subscribe(genero => {
        if (this.android.atualizacao()) return; // fechada pela atualização obrigatória, não pela pessoa
        if (!genero) return marcarGeneroPerguntado();
        this.perfil.informarGenero(genero).subscribe({
          next: () => marcarGeneroPerguntado(),
          error: e => this.aviso.open(mensagemErro(e), 'OK', { duration: 6000 }),
        });
      });
  }

  /** Leva junto a tela de onde a pessoa veio para o Perfil, que vai no contexto do relato. */
  protected abrirConfiguracoes(): void {
    const tela = this.roteador.lastSuccessfulNavigation()?.previousNavigation?.finalUrl?.toString() ?? null;
    void this.roteador.navigate(['/configuracoes'], { state: { tela } });
  }
}
