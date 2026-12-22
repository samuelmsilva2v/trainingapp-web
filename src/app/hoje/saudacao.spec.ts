import { saudacao } from './saudacao';

describe('saudacao', () => {
  it('segue o gênero, e fica neutra com "Outro" ou sem resposta', () => {
    expect(saudacao('MASCULINO', 3)).toBe('Bem-vindo de volta');
    expect(saudacao('FEMININO', 3)).toBe('Bem-vinda de volta');
    expect(saudacao('OUTRO', 3)).toBe('Que bom te ver de novo');
    expect(saudacao(null, 3)).toBe('Que bom te ver de novo');
  });

  it('conta sem nenhum treino não ouve "de volta"', () => {
    expect([saudacao('MASCULINO', 0), saudacao('FEMININO', 0), saudacao(null, 0)]).toEqual(['Bem-vindo', 'Bem-vinda', 'Boas-vindas']);
    expect(saudacao('MASCULINO', undefined)).toBe('Bem-vindo de volta');
  });
});
