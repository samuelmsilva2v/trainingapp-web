import { A11yModule } from '@angular/cdk/a11y';
import { Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { fecharAoVoltar } from '../core/android/voltar';
import { NavigationEnd, Router } from '@angular/router';
import { Passo, Tutorial, marcarVisto, passosVisiveis, tutorialPendente, tutoriaisVistos } from '../core/tutorial';

const elemento = (alvo: string) => document.querySelector<HTMLElement>(`[data-tour="${alvo}"]`);
const existe = (alvo: string) => elemento(alvo) !== null;
// Altura reservada para o balão (texto de até 4 linhas e os botões), com folga para a barra de status.
const ESPACO_BALAO = 300;
// Folha ou menu aberto: espera fechar (ex.: o seletor de exercício no editor) para não destacar por baixo dele.
const sobreposicaoAberta = () => !!document.querySelector('.cdk-overlay-pane .mat-mdc-dialog-container, .cdk-overlay-pane .mat-mdc-menu-panel');
// Esqueleto na tela (aria-busy): espera a carga, senão os passos de partes que ainda não chegaram seriam pulados.
const carregando = () => !!document.querySelector('[aria-busy="true"]');

interface Recorte {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Destaques da primeira visita (lista em `core/tutorial.ts`): escurece a tela, recorta o elemento do passo e mostra
 * um balão. Fica na raiz do app e observa o DOM: cada tela só marca os alvos com `data-tour`.
 */
@Component({
  selector: 'app-tutorial-guia',
  imports: [A11yModule],
  template: `
    @if (passo(); as p) {
      <div class="tutorial" role="dialog" aria-modal="true" aria-labelledby="tutorial-titulo" aria-describedby="tutorial-texto"
           cdkTrapFocus [cdkTrapFocusAutoCapture]="true" (keydown.escape)="fechar()">
        @if (recorte(); as r) {
          <div class="furo" [style.top.px]="r.top" [style.left.px]="r.left" [style.width.px]="r.width" [style.height.px]="r.height"></div>
        } @else {
          <div class="fundo"></div>
        }
        <div class="balao" [class.centro]="!recorte()" [class.preso]="balaoBase() === 16" [style.top.px]="balaoTopo()" [style.bottom.px]="balaoBase()">
          <p class="rotulo suave num">{{ indice() + 1 }} de {{ passos().length }}</p>
          <h2 id="tutorial-titulo" class="titulo-sm">{{ p.titulo }}</h2>
          <p id="tutorial-texto">{{ p.texto }}</p>
          <div class="acoes">
            @let ultimo = indice() === passos().length - 1;
            @if (!ultimo) {
              <button type="button" class="btn btn-secundario" (click)="fechar()">Pular</button>
            }
            <!-- Um botão só, que muda o texto: trocar de elemento perderia o foco no último passo. -->
            <button type="button" class="btn btn-primario" cdkFocusInitial (click)="ultimo ? fechar() : avancar()">
              {{ ultimo ? 'Entendi' : 'Próximo' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .tutorial {
      position: fixed;
      inset: 0;
      z-index: 2000; /* acima do overlay do CDK (1000) */
      touch-action: none; /* arrastar não rola a página por baixo */
    }
    .furo,
    .fundo {
      position: fixed;
      pointer-events: none;
    }
    .fundo {
      inset: 0;
      background: rgb(0 0 0 / 0.72);
    }
    .furo {
      border-radius: var(--r-md);
      box-shadow: 0 0 0 200vmax rgb(0 0 0 / 0.72);
      outline: 2px solid var(--c-primaria);
      transition: all 0.2s ease;
    }
    .balao {
      position: fixed;
      left: 1rem;
      right: 1rem;
      max-width: 400px;
      margin: 0 auto;
      padding: 1rem;
      border-radius: var(--r-lg);
      background: var(--c-sup-1);
      color: var(--c-texto);
      box-shadow: 0 8px 32px var(--c-sombra);
      display: grid;
      gap: 0.5rem;
    }
    .balao.preso {
      margin-bottom: var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px));
    }
    .balao.centro {
      top: 50%;
      transform: translateY(-50%);
    }
    h2,
    p {
      margin: 0;
    }
    .acoes {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
      margin-top: 0.5rem;
    }
    @media (prefers-reduced-motion: reduce) {
      .furo {
        transition: none;
      }
    }
  `,
})
export class TutorialGuia {
  private readonly roteador = inject(Router);

  private readonly tutorial = signal<Tutorial | null>(null);
  protected readonly passos = signal<Passo[]>([]);
  protected readonly indice = signal(0);
  protected readonly recorte = signal<Recorte | null>(null);
  protected readonly passo = computed(() => (this.tutorial() ? (this.passos()[this.indice()] ?? null) : null));

  // Balão abaixo do recorte se cabe, senão acima; sem espaço nos dois lados, preso no pé da tela por cima do alvo.
  private readonly lado = computed(() => {
    const r = this.recorte();
    if (!r) return null;
    // O limite segura o balão na tela mesmo se o alvo sair dela (rolagem, teclado).
    const limite = innerHeight - ESPACO_BALAO;
    if (innerHeight - r.top - r.height >= ESPACO_BALAO) return { topo: Math.max(r.top + r.height + 12, 16), base: null };
    if (r.top >= ESPACO_BALAO) return { topo: null, base: Math.max(Math.min(innerHeight - r.top + 12, limite), 16) };
    return { topo: null, base: 16 };
  });
  protected readonly balaoTopo = computed(() => this.lado()?.topo ?? null);
  protected readonly balaoBase = computed(() => this.lado()?.base ?? null);

  constructor() {
    fecharAoVoltar(() => {
      if (!this.tutorial()) return false;
      this.fechar();
      return true;
    }, 10);
    let quadro = 0;
    const verificar = () => {
      quadro = 0;
      if (this.tutorial() || sobreposicaoAberta() || carregando()) return;
      const t = tutorialPendente(this.roteador.url, tutoriaisVistos(), existe);
      if (t) this.iniciar(t);
    };
    const agendar = () => {
      if (!quadro) quadro = requestAnimationFrame(verificar);
    };
    const medir = () => this.medir();
    const observador = new MutationObserver(agendar);

    afterNextRender(() => {
      observador.observe(document.body, { childList: true, subtree: true });
      addEventListener('resize', medir);
      addEventListener('scroll', medir, true);
      agendar();
    });

    // Mudou de tela no meio (voltar do Android, link): o tutorial daquela tela acaba.
    const sub = this.roteador.events.subscribe(e => {
      const t = this.tutorial();
      if (e instanceof NavigationEnd && t && !t.rota.test(e.urlAfterRedirects.split(/[?#]/)[0])) this.fechar();
    });

    inject(DestroyRef).onDestroy(() => {
      observador.disconnect();
      cancelAnimationFrame(quadro);
      removeEventListener('resize', medir);
      removeEventListener('scroll', medir, true);
      sub.unsubscribe();
    });
  }

  private iniciar(t: Tutorial): void {
    const passos = passosVisiveis(t, existe);
    // Visto ao abrir: fechar, pular ou sair da tela não faz repetir.
    marcarVisto(t.id);
    if (!passos.length) return;
    this.passos.set(passos);
    this.indice.set(0);
    this.tutorial.set(t);
    this.mostrar();
  }

  protected avancar(): void {
    this.indice.update(i => i + 1);
    this.mostrar();
  }

  protected fechar(): void {
    this.tutorial.set(null);
    this.recorte.set(null);
  }

  private mostrar(): void {
    const alvo = this.passo()?.alvo;
    const el = alvo ? elemento(alvo) : null;
    if (el) {
      // Alvo alto (o card do exercício): no centro não sobra espaço para o balão; sobe o alvo e deixa o espaço em cima.
      const alto = el.getBoundingClientRect().height > innerHeight - 2 * ESPACO_BALAO;
      el.style.scrollMarginTop = alto ? `${ESPACO_BALAO + 20}px` : ''; // + folga do recorte
      el.scrollIntoView({ block: alto ? 'start' : 'center', behavior: 'instant' });
      el.style.scrollMarginTop = '';
    }
    this.medir();
  }

  private medir(): void {
    const alvo = this.passo()?.alvo;
    const el = alvo ? elemento(alvo) : null;
    if (!el) return this.recorte.set(null);
    const r = el.getBoundingClientRect();
    const folga = 6;
    this.recorte.set({ top: r.top - folga, left: r.left - folga, width: r.width + folga * 2, height: r.height + folga * 2 });
  }
}
