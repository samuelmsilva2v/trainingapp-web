import { DestroyRef, inject } from '@angular/core';

/**
 * Folhas e menus feitos no próprio template (não são `MatDialog`) que o voltar do Android deve fechar antes de sair da
 * tela. Cada um devolve true se estava aberto e fechou. Maior prioridade primeiro (o tutorial fica por cima de tudo).
 */
interface Tratador {
  fechar: () => boolean;
  prioridade: number;
}

const tratadores: Tratador[] = [];

/** Registra o tratador enquanto o componente que chama existir (usar no construtor). */
export function fecharNoVoltar(fechar: () => boolean, prioridade = 0): void {
  const tratador = { fechar, prioridade };
  tratadores.push(tratador);
  inject(DestroyRef).onDestroy(() => tratadores.splice(tratadores.indexOf(tratador), 1));
}

/** Fecha a folha ou o menu aberto mais de cima; false se não havia nenhum. */
export function fecharAbertoNoVoltar(): boolean {
  return [...tratadores].sort((a, b) => b.prioridade - a.prioridade).some(t => t.fechar());
}
