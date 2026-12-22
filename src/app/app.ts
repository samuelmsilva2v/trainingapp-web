import { Component, effect, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { RouterOutlet } from '@angular/router';
import { AtualizacaoObrigatoria } from './atualizacao/atualizacao-obrigatoria';
import { abrirNovidades } from './atualizacao/novidades-dialogo';
import { TutorialGuia } from './compartilhado/tutorial-guia';
import { IntegracaoAndroid } from './core/android/integracao-android';

@Component({
  selector: 'app-root',
  imports: [AtualizacaoObrigatoria, RouterOutlet, TutorialGuia],
  template: `
    @if (android.atualizacao(); as release) {
      <app-atualizacao-obrigatoria [release]="release" />
    } @else {
      <router-outlet />
      <app-tutorial-guia />
    }
  `,
})
export class App {
  protected readonly android = inject(IntegracaoAndroid);
  private readonly dialogo = inject(MatDialog);

  constructor() {
    effect(() => {
      const release = this.android.novidades();
      if (!release) return;
      abrirNovidades(this.dialogo, release).afterClosed().subscribe(() => this.android.marcarNovidadesVistas(release.versao));
    });
  }
}
