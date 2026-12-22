import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { NO_APP } from './auth/cofre-refresh';
import { guardar, lerArmazenado } from './armazenamento';

export const TEMAS = ['escuro', 'claro'] as const;
export type Tema = (typeof TEMAS)[number];
export const TEMA_PADRAO: Tema = 'escuro';

/** O script do index.html lê a mesma chave antes da primeira pintura (sem piscar o tema escuro). */
const CHAVE_TEMA = 'trainingapp.tema';
/** --c-fundo de cada tema, para a barra do navegador (meta theme-color). */
const FUNDO: Record<Tema, string> = { escuro: '#121416', claro: '#f4f5f2' };

/** Guardado só no aparelho; valor estranho ou sem armazenamento volta ao padrão. */
export function lerTema(): Tema {
  const guardado = lerArmazenado(CHAVE_TEMA);
  return TEMAS.find(t => t === guardado) ?? TEMA_PADRAO;
}

export function salvarTema(tema: Tema): void {
  guardar(CHAVE_TEMA, tema);
  aplicarTema(tema);
}

/**
 * O `data-tema` do <html> escolhe o `color-scheme`, e os tokens (light-dark) e o Angular Material seguem sozinhos.
 * A barra do navegador e as barras do Android não leem CSS: recebem o tema efetivo aqui.
 */
export function aplicarTema(tema: Tema = lerTema()): void {
  document.documentElement.dataset['tema'] = tema;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', FUNDO[tema]);
  // Light = ícones escuros, para fundo claro.
  if (NO_APP) void SystemBars.setStyle({ style: tema === 'claro' ? SystemBarsStyle.Light : SystemBarsStyle.Dark }).catch(() => undefined);
}

/**
 * Quando o perfil chega: o tema da conta vence o do aparelho. A cópia no aparelho continua servindo para pintar
 * a tela antes do login (script do index.html). Conta que nunca escolheu (null) fica com o tema do aparelho.
 */
export function aplicarTemaConta(tema: string | null | undefined): Tema {
  // O Perfil grava a escolha sem esperar: um perfil que chegue antes da resposta traria o tema antigo.
  if (gravando) return lerTema();
  const daConta = TEMAS.find(t => t === tema);
  if (daConta && daConta !== lerTema()) salvarTema(daConta);
  return lerTema();
}

export function iniciarTema(): void {
  aplicarTema();
}

let gravando = false;
/** Marca a gravação do tema na conta em andamento (ver `aplicarTemaConta`). */
export function gravandoTema(ativo: boolean): void {
  gravando = ativo;
}
