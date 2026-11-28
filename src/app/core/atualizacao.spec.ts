import { vi } from 'vitest';
import { buscarAtualizacao, versaoMaior } from './atualizacao';

describe('atualização do app', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('compara versões número a número', () => {
    expect(versaoMaior('v0.10.0', '0.9.3')).toBe(true);
    expect(versaoMaior('0.15.1', '0.15.0')).toBe(true);
    expect(versaoMaior('v0.15.0', '0.15.0')).toBe(false);
    expect(versaoMaior('0.14.9', '0.15.0')).toBe(false);
  });

  it('devolve a versão nova com o link do APK', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        tag_name: 'v0.16.0',
        html_url: 'https://github.com/r/releases/tag/v0.16.0',
        assets: [{ name: 'trainingapp-0.16.0.apk', browser_download_url: 'https://github.com/r/app.apk' }],
      }),
    }));
    expect(await buscarAtualizacao('0.15.0')).toEqual({ versao: '0.16.0', url: 'https://github.com/r/app.apk' });
    expect(await buscarAtualizacao('0.16.0')).toBeNull();
  });

  it('não consulta em build de dev e rejeita sem rede', async () => {
    const busca = vi.fn().mockRejectedValue(new Error('sem rede'));
    vi.stubGlobal('fetch', busca);
    expect(await buscarAtualizacao('0.0.0-dev')).toBeNull();
    expect(busca).not.toHaveBeenCalled();
    await expect(buscarAtualizacao('0.15.0')).rejects.toThrow('sem rede');
  });
});
