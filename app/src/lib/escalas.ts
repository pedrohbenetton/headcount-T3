// Escalas de eixo para os gráficos (função pura, testada em tests/escalas.test.ts).

/**
 * Marcações "redondas" de 0 até cobrir o máximo, com passo 1, 2 ou 5 × 10^k (inteiro, >= 1),
 * mirando ~4 intervalos. Ex.: máximo 340 → 0, 100, 200, 300, 400.
 */
export function marcasLimpas(maximo: number, alvo = 4): number[] {
  if (!(maximo > 0)) return [0, 1];
  const bruto = maximo / alvo;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const passo = Math.max(1, [1, 2, 5, 10].map((m) => m * potencia).find((p) => p >= bruto)!);
  const n = Math.ceil(maximo / passo);
  return Array.from({ length: n + 1 }, (_, i) => i * passo);
}
