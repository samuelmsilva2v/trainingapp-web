import { vi } from 'vitest';
import { efeitoCheck } from './efeito-check';

describe('efeitoCheck', () => {
  let reduzir: boolean;
  const check = () => {
    const b = document.createElement('button');
    b.className = 'check ok';
    document.body.appendChild(b);
    return b;
  };

  beforeEach(() => {
    document.body.innerHTML = '';
    reduzir = false;
    vi.stubGlobal('matchMedia', () => ({ matches: reduzir }));
    // O jsdom não tem Web Animations.
    HTMLElement.prototype.animate = vi.fn(() => ({ onfinish: null }) as unknown as Animation);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  });

  it('anima o próprio check', () => {
    const b = check();
    efeitoCheck(b);
    expect(b.animate).toHaveBeenCalled();
  });

  it('não faz nada com "reduzir movimento"', () => {
    reduzir = true;
    const b = check();
    efeitoCheck(b);
    expect(b.animate).not.toHaveBeenCalled();
  });
});
