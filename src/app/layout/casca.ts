import { Component, DestroyRef, OnInit, effect, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TreinoStore } from '../core/dominio/treino-store';
import { PerfilApi } from '../core/api/api';
import { GamificacaoStore } from '../core/dominio/gamificacao-store';
import { aplicarTemaConta } from '../core/tema';
import { formatarKg } from '../core/formatos';

@Component({
  selector: 'app-casca',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './casca.html',
  styleUrl: './casca.scss',
})
export class Casca implements OnInit {
  protected readonly gamificacao = inject(GamificacaoStore);
  private readonly perfil = inject(PerfilApi);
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
    const aviso = inject(MatSnackBar);
    effect(() => {
      const recusado = treino.treinoRecusado();
      if (!recusado) return;
      aviso.open(recusado, 'OK', { duration: 15000 });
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
    this.perfil.obter().subscribe({ next: p => aplicarTemaConta(p.tema), error: () => undefined });
  }
}
