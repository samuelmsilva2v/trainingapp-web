import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { PerfilApi } from '../core/api';
import { GamificacaoStore } from '../core/gamificacao-store';
import { aplicarTemaDaConta } from '../core/tema';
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
    { caminho: '/corpo', rotulo: 'Corpo', icone: 'accessibility_new' },
    { caminho: '/perfil', rotulo: 'Perfil', icone: 'person' },
  ];

  constructor() {
    // O Android guarda o app em segundo plano por dias: ao voltar, a sequência e o XP podem ter mudado (a sequência
    // morre sem treino). Vale também para a aba do navegador.
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') this.gamificacao.atualizar();
    };
    document.addEventListener('visibilitychange', aoVoltar);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('visibilitychange', aoVoltar));
  }

  ngOnInit(): void {
    this.gamificacao.atualizar();
    // Sem rede ou com erro, fica o tema do aparelho.
    this.perfil.obter().subscribe({ next: p => aplicarTemaDaConta(p.tema), error: () => undefined });
  }
}
