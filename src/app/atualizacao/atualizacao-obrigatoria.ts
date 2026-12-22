import { Component, input, signal } from '@angular/core';
import { Release, instalarAtualizacao } from '../core/android/atualizacao';
import { ListaNovidades } from './lista-novidades';

/** Ocupa a tela inteira no lugar do app: sem atualizar, não há como seguir. */
@Component({
  selector: 'app-atualizacao-obrigatoria',
  imports: [ListaNovidades],
  template: `
    <main class="tela">
      <span class="icone" aria-hidden="true">download</span>
      <h1 class="titulo-md">Atualize para continuar</h1>
      <p class="suave">A versão {{ release().versao }} está disponível. Seus treinos continuam salvos.</p>
      @if (release().nota.length) {
        <section class="novidades" aria-labelledby="titulo-o-que-ha-de-novo">
          <h2 id="titulo-o-que-ha-de-novo" class="titulo-sm">O que há de novo</h2>
          <app-lista-novidades [nota]="release().nota" />
        </section>
      }

      <div class="acoes">
        <p class="estado" role="status" [class.erro]="estado() === 'falha' || estado() === 'sem-permissao'">
          @switch (estado()) {
            @case ('baixando') { Baixando a atualização… }
            @case ('falha') { Não foi possível baixar. Confira a internet. }
            @case ('sem-permissao') { Para atualizar, permita que o TrainingApp instale apps. }
          }
        </p>
        <button type="button" class="btn btn-primario" [disabled]="estado() === 'baixando'" (click)="atualizar()">
          {{ estado() === 'falha' || estado() === 'sem-permissao' ? 'Tentar de novo' : 'Atualizar agora' }}
        </button>
        @if (estado() === 'falha' || estado() === 'sem-permissao') {
          <button type="button" class="btn btn-secundario" (click)="abrirNavegador()">Baixar pelo navegador</button>
        }
      </div>
    </main>
  `,
  styles: `
    .tela {
      position: fixed;
      inset: 0;
      z-index: 3000; /* acima dos diálogos (1000) e do tutorial (2000) */
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: calc(56px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px))) 24px
        calc(24px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
      background: var(--c-fundo);
    }
    .icone { font-size: 32px; color: var(--c-destaque); }
    /* Nota longa rola aqui dentro: o botão de atualizar nunca sai da tela. */
    .novidades {
      min-height: 0;
      overflow-y: auto;
      margin-top: 12px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      border-radius: var(--r-lg);
      background: var(--c-sup-2);
    }
    .acoes { margin-top: auto; display: flex; flex-direction: column; gap: 8px; }
    .estado { min-height: 20px; margin-bottom: 4px; color: var(--c-texto-2); }
    .erro { color: var(--c-erro); }
  `,
})
export class AtualizacaoObrigatoria {
  readonly release = input.required<Release>();
  protected readonly estado = signal<'pronto' | 'baixando' | 'falha' | 'sem-permissao'>('pronto');

  protected async atualizar(): Promise<void> {
    if (!this.release().url.endsWith('.apk')) {
      this.abrirNavegador();
      return;
    }
    this.estado.set('baixando');
    const resultado = await instalarAtualizacao(this.release().url);
    // Instalador aberto: se a pessoa cancelar nele, volta para cá e pode tentar de novo.
    this.estado.set(resultado === 'ok' ? 'pronto' : resultado);
  }

  protected abrirNavegador(): void {
    // Fora do host do app, o Capacitor abre o link no navegador do sistema.
    window.open(this.release().url, '_blank');
  }
}
