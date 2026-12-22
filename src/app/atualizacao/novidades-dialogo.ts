import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Release } from '../core/android/atualizacao';
import { ListaNovidades } from './lista-novidades';

export function abrirNovidades(dialogo: MatDialog, release: Release): MatDialogRef<NovidadesDialogo> {
  return dialogo.open(NovidadesDialogo, {
    data: release,
    panelClass: 'dialogo-folha',
    position: { bottom: '0' },
    width: '512px',
    maxWidth: '100vw',
    ariaLabelledBy: 'titulo-novidades',
    autoFocus: 'dialog',
  });
}

@Component({
  selector: 'app-novidades-dialogo',
  imports: [ListaNovidades],
  template: `
    <section class="folha">
      <span class="chip versao">Atualizado para {{ release.versao }}</span>
      <h2 id="titulo-novidades" class="titulo-sm">O que há de novo</h2>
      <app-lista-novidades [nota]="release.nota" />
      <button type="button" class="btn btn-primario" (click)="ref.close()">Entendi</button>
    </section>
  `,
  styles: `
    .folha {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 28px 24px calc(24px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
      max-height: 85dvh;
      overflow-y: auto;
    }
    .versao { align-self: flex-start; color: var(--c-destaque); }
    app-lista-novidades { margin-bottom: 12px; }
  `,
})
export class NovidadesDialogo {
  protected readonly release = inject<Release>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef<NovidadesDialogo>);
}
