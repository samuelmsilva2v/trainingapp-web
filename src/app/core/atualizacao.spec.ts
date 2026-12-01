import { vi } from 'vitest';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { baixarAtualizacao, buscarAtualizacao, versaoMaior } from './atualizacao';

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

  describe('baixar', () => {
    const nova = { versao: '0.19.0', url: 'https://github.com/r/app.apk' };
    let acao: Subject<void>;
    let aviso: { open: ReturnType<typeof vi.fn>; dismiss: ReturnType<typeof vi.fn> };
    beforeEach(() => {
      acao = new Subject<void>();
      const ref = { dismiss: vi.fn(), onAction: () => acao };
      aviso = { open: vi.fn().mockReturnValue(ref), dismiss: ref.dismiss };
      vi.stubGlobal('open', vi.fn());
    });
    const snack = () => aviso as unknown as MatSnackBar;

    it('baixa e instala pelo app e fecha o "Baixando"', async () => {
      const instalar = vi.fn().mockResolvedValue(undefined);
      await baixarAtualizacao(nova, snack(), { instalar });
      expect(instalar).toHaveBeenCalledWith({ url: nova.url });
      expect(aviso.open).toHaveBeenCalledWith('Baixando a versão 0.19.0…');
      expect(aviso.dismiss).toHaveBeenCalled();
      expect(window.open).not.toHaveBeenCalled();
    });

    it('sem permissão de instalar só avisa', async () => {
      await baixarAtualizacao(nova, snack(), { instalar: vi.fn().mockRejectedValue({ code: 'SEM_PERMISSAO' }) });
      expect(aviso.open).toHaveBeenLastCalledWith('Para atualizar pelo app, permita instalar apps do TrainingApp.', 'OK', { duration: 6000 });
    });

    it('falha no download oferece o navegador', async () => {
      await baixarAtualizacao(nova, snack(), { instalar: vi.fn().mockRejectedValue({ code: 'FALHA_DOWNLOAD' }) });
      expect(aviso.open).toHaveBeenLastCalledWith('Não foi possível baixar a atualização.', 'Navegador', { duration: 8000 });
      acao.next();
      expect(window.open).toHaveBeenCalledWith(nova.url, '_blank');
    });

    it('release sem APK abre no navegador', async () => {
      const instalar = vi.fn();
      await baixarAtualizacao({ versao: '0.19.0', url: 'https://github.com/r/releases/tag/v0.19.0' }, snack(), { instalar });
      expect(instalar).not.toHaveBeenCalled();
      expect(window.open).toHaveBeenCalled();
    });
  });
});
