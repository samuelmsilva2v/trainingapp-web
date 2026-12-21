import { Component, ElementRef, computed, inject, input, output, signal } from '@angular/core';
import { fecharAoVoltar } from '../core/android/voltar';

export interface OpcaoLista<T extends string> {
  valor: T;
  rotulo: string;
}

let proximoId = 0;

/**
 * Lista suspensa no visual do app, no lugar do `<select>`: o nativo abre o diálogo padrão do Android (branco, fora do
 * tema). Tocar fora, Esc ou o voltar do Android fecham.
 */
@Component({
  selector: 'app-lista-suspensa',
  template: `
    <div class="dropdown" [class.compacta]="compacta()" (keydown.escape)="aberto.set(false)">
      <button type="button" class="gatilho" aria-haspopup="listbox" [attr.aria-expanded]="aberto()"
              [attr.aria-label]="rotulo() + ': ' + texto()" (click)="alternar()">
        <span class="valor" [class.suave]="!valor()">{{ texto() }}</span>
        <span class="icone" aria-hidden="true">{{ aberto() ? 'expand_less' : 'expand_more' }}</span>
      </button>
      @if (aberto()) {
        <div class="fundo" aria-hidden="true" (click)="aberto.set(false)"></div>
        <ul class="lista" role="listbox" [attr.aria-label]="rotulo()" [id]="id" [class.acima]="acima()"
            [style.max-height.px]="alturaMaxima()">
          @if (vazio(); as v) {
            <li>
              <button type="button" class="opcao" role="option" [attr.aria-selected]="!valor()" [class.sel]="!valor()"
                      (click)="escolher(null)">
                <span class="valor">{{ v }}</span>
                @if (!valor()) { <span class="icone" aria-hidden="true">check</span> }
              </button>
            </li>
          }
          @for (o of opcoes(); track o.valor) {
            <li>
              <button type="button" class="opcao" role="option" [attr.aria-selected]="valor() === o.valor"
                      [class.sel]="valor() === o.valor" [attr.data-valor]="o.valor" (click)="escolher(o.valor)">
                <span class="valor">{{ o.rotulo }}</span>
                @if (valor() === o.valor) { <span class="icone" aria-hidden="true">check</span> }
              </button>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .dropdown { position: relative; }
    .gatilho, .opcao {
      width: 100%;
      border: 0;
      display: flex;
      align-items: center;
      gap: 12px;
      text-align: left;
      font: 400 16px/24px var(--fonte-corpo);
      .valor { flex: 1; }
      .icone { font-size: 20px; color: var(--c-texto-2); }
    }
    .gatilho {
      height: 48px;
      padding: 0 12px 0 14px;
      border-radius: var(--r-sm);
      background: var(--lista-fundo, var(--c-sup-3));
      color: var(--c-texto);
      &:focus-visible, &[aria-expanded='true'] { outline: 2px solid var(--c-destaque); background: var(--c-sup-4); }
    }
    /* Versão de barra de filtros (seletor de exercício): mais baixa e da largura do texto. */
    .compacta {
      .gatilho { width: auto; height: 40px; padding: 0 8px 0 12px; gap: 6px; font-size: 14px; }
      .lista { right: auto; min-width: 220px; }
    }
    .fundo { position: fixed; inset: 0; z-index: 10; }
    .lista {
      position: absolute;
      inset: calc(100% + 6px) 0 auto 0;
      z-index: 11;
      max-height: 320px;
      overflow-y: auto;
      margin: 0;
      padding: 6px;
      list-style: none;
      border-radius: var(--r-md);
      background: var(--c-sup-4);
      box-shadow: 0 8px 24px color-mix(in srgb, var(--c-sombra) 50%, transparent);
    }
    /* Sem espaço embaixo (ex.: campo no pé de uma folha), a lista abre para cima. */
    .lista.acima { inset: auto 0 calc(100% + 6px) 0; }
    .compacta .lista.acima { right: auto; }
    .opcao {
      min-height: var(--alvo);
      padding: 0 10px;
      border-radius: var(--r-sm);
      background: transparent;
      color: var(--c-texto);
      &:hover, &:focus-visible { background: var(--c-sup-3); outline: none; }
      &.sel { color: var(--c-destaque); .icone { color: var(--c-destaque); } }
    }
  `,
})
export class ListaSuspensa<T extends string> {
  readonly opcoes = input.required<readonly OpcaoLista<T>[]>();
  readonly valor = input<T | null>(null);
  /** Nome do campo, para o leitor de tela. */
  readonly rotulo = input.required<string>();
  /** Texto sem escolha (ex.: "Selecione…"). */
  readonly placeholder = input('Selecione…');
  /** Se informado, vira a primeira opção e escolhê-la limpa o valor (ex.: "Equipamento: todos"). */
  readonly vazio = input<string | null>(null);
  /** Gatilho baixo e da largura do texto, para barras de filtro. */
  readonly compacta = input(false);
  readonly mudou = output<T | null>();

  protected readonly id = `lista-suspensa-${++proximoId}`;
  protected readonly aberto = signal(false);
  protected readonly acima = signal(false);
  protected readonly alturaMaxima = signal(320);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly texto = computed(() => {
    const v = this.valor();
    return this.opcoes().find(o => o.valor === v)?.rotulo ?? this.vazio() ?? this.placeholder();
  });

  constructor() {
    fecharAoVoltar(() => this.aberto() && (this.aberto.set(false), true));
  }

  /** Abre para o lado com mais espaço na tela, com a altura que couber (até 320px). */
  protected alternar(): void {
    if (this.aberto()) {
      this.aberto.set(false);
      return;
    }
    const caixa = this.elemento.nativeElement.getBoundingClientRect();
    const abaixo = innerHeight - caixa.bottom - 16;
    const emCima = caixa.top - 16;
    const paraCima = abaixo < 240 && emCima > abaixo;
    this.acima.set(paraCima);
    this.alturaMaxima.set(Math.max(120, Math.min(320, paraCima ? emCima : abaixo)));
    this.aberto.set(true);
  }

  protected escolher(valor: T | null): void {
    this.aberto.set(false);
    this.mudou.emit(valor);
  }
}
