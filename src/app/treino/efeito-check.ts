/** Pulso no check ao concluir uma série (nada com "reduzir movimento" ou sem Web Animations): o destaque fica para o XP. */
export function efeitoCheck(check: HTMLElement): void {
  if (matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  check.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
}
