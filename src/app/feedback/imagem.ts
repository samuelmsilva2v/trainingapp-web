import { InjectionToken } from '@angular/core';

export const IMAGENS_MAX = 2;
/** Do arquivo escolhido; o que vai para a API é a versão reduzida. */
export const ARQUIVO_MAX_BYTES = 10 * 1024 * 1024;
/** O mesmo teto da API (`FeedbackService.TAMANHO_MAXIMO_IMAGEM`). */
export const IMAGEM_MAX_BYTES = 360_000;
/** Maior lado em px e qualidade do JPEG, do melhor para o menor: um print cabe na primeira; foto muito detalhada desce. */
const TENTATIVAS: [lado: number, qualidade: number][] = [[1600, 0.85], [1600, 0.7], [1600, 0.5], [1100, 0.5], [700, 0.5]];

/** A primeira tentativa que cabe no limite; `gerar` devolve um data URL. */
export function comprimir(gerar: (lado: number, qualidade: number) => string): string {
  for (const [lado, qualidade] of TENTATIVAS) {
    const url = gerar(lado, qualidade);
    if (base64(url).length * 0.75 <= IMAGEM_MAX_BYTES) return url;
  }
  throw new Error('A imagem não coube no limite');
}

export function base64(dataUrl: string): string {
  return dataUrl.slice(dataUrl.indexOf(',') + 1);
}

/** Lança se o aparelho não souber ler a imagem. */
export async function reduzirImagem(arquivo: Blob): Promise<string> {
  const imagem = await createImageBitmap(arquivo);
  const canvas = document.createElement('canvas');
  try {
    return comprimir((lado, qualidade) => {
      const escala = Math.min(1, lado / Math.max(imagem.width, imagem.height));
      canvas.width = Math.round(imagem.width * escala);
      canvas.height = Math.round(imagem.height * escala);
      canvas.getContext('2d')!.drawImage(imagem, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', qualidade);
    });
  } finally {
    imagem.close();
  }
}

/** Por injeção, para os testes trocarem (jsdom não tem canvas nem createImageBitmap). */
export const REDUZIR_IMAGEM = new InjectionToken<(arquivo: Blob) => Promise<string>>('REDUZIR_IMAGEM', {
  providedIn: 'root',
  factory: () => reduzirImagem,
});
