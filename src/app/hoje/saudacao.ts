import { Genero } from '../core/api/modelos';

/** Quem nunca treinou não ouve "de volta"; sem gênero (ou "Outro"), a frase é neutra. */
export function saudacao(genero: Genero | null | undefined, treinos: number | undefined): string {
  const novo = treinos === 0;
  if (genero === 'MASCULINO') return novo ? 'Bem-vindo' : 'Bem-vindo de volta';
  if (genero === 'FEMININO') return novo ? 'Bem-vinda' : 'Bem-vinda de volta';
  return novo ? 'Boas-vindas' : 'Que bom te ver de novo';
}
