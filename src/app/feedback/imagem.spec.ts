import { IMAGEM_MAX_BYTES, base64, comprimir } from './imagem';

const PREFIXO = 'data:image/jpeg;base64,';
const comBytes = (bytes: number) => PREFIXO + 'A'.repeat(Math.ceil(bytes / 3) * 4);

describe('imagem do relato', () => {
  it('baixa a qualidade e depois o tamanho até caber no limite', () => {
    const usadas: number[][] = [];
    const url = comprimir((lado, qualidade) => {
      usadas.push([lado, qualidade]);
      return comBytes(lado > 1100 ? IMAGEM_MAX_BYTES + 3 : IMAGEM_MAX_BYTES);
    });
    expect(usadas).toEqual([[1600, 0.85], [1600, 0.7], [1600, 0.5], [1100, 0.5]]);
    expect(base64(url)).not.toContain(',');
  });

  it('lança se nem a menor tentativa couber', () => {
    expect(() => comprimir(() => comBytes(IMAGEM_MAX_BYTES + 3))).toThrow();
  });
});
