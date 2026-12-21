/** Conta logada (o `sub` do token), para guardar no aparelho coisas que são de cada conta, como os tutoriais vistos. */
let conta: string | null = null;

export function definirConta(id: string | null): void {
  conta = id;
}

export function contaAtual(): string | null {
  return conta;
}
