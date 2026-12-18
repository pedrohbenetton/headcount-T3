// Funções puras de cálculo (RF13, RF19, RF20). As datas são strings 'AAAA-MM-DD', a mesma forma que o banco devolve.
// Testadas em tests/calculos.test.ts.

export interface Duracao {
  anos: number;
  meses: number;
}

function partes(iso: string): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) throw new Error(`data inválida: ${iso}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** Meses completos entre duas datas (um mês só se completa quando o dia final alcança o dia inicial). */
export function mesesCompletos(inicio: string, fim: string): number {
  const [a1, m1, d1] = partes(inicio);
  const [a2, m2, d2] = partes(fim);
  let meses = (a2 - a1) * 12 + (m2 - m1);
  if (d2 < d1) meses -= 1;
  return Math.max(0, meses);
}

/** Anos e meses completos entre duas datas. */
export function duracaoEntre(inicio: string, fim: string): Duracao {
  const total = mesesCompletos(inicio, fim);
  return { anos: Math.floor(total / 12), meses: total % 12 };
}

/** RF13: tempo de casa até o desligamento ou, se ativo, até a data de referência. */
export function tempoDeCasa(admissao: string, desligamento: string | null, referencia: string): Duracao {
  return duracaoEntre(admissao, desligamento ?? referencia);
}

/** RF13: idade em anos completos na data de referência. */
export function idade(nascimento: string, referencia: string): number {
  return Math.floor(mesesCompletos(nascimento, referencia) / 12);
}

/**
 * RF19: turnover (%) = ((admissões + desligamentos) / 2) / headcount médio × 100.
 * Devolve null se o headcount médio for 0 (indicador indefinido).
 */
export function turnover(admissoes: number, desligamentos: number, headcountMedio: number): number | null {
  if (!(headcountMedio > 0)) return null;
  return (((admissoes + desligamentos) / 2) / headcountMedio) * 100;
}

/** RF19: média aritmética da série de headcount no fim de cada mês; série vazia → 0. */
export function media(valores: number[]): number {
  if (valores.length === 0) return 0;
  return valores.reduce((s, v) => s + v, 0) / valores.length;
}

export const FAIXAS_ETARIAS = ["até 24", "25–34", "35–44", "45–54", "55+"] as const;

/** RF20(g): faixa etária a partir da idade em anos. */
export function faixaEtaria(idadeAnos: number): (typeof FAIXAS_ETARIAS)[number] {
  if (idadeAnos <= 24) return "até 24";
  if (idadeAnos <= 34) return "25–34";
  if (idadeAnos <= 44) return "35–44";
  if (idadeAnos <= 54) return "45–54";
  return "55+";
}

export const FAIXAS_TEMPO_CASA = ["< 1 ano", "1–3 anos", "3–5 anos", "5–10 anos", "10+ anos"] as const;

/** RF20(h): faixa de tempo de casa a partir dos meses completos (intervalos fechados à esquerda: [1, 3) anos etc.). */
export function faixaTempoDeCasa(meses: number): (typeof FAIXAS_TEMPO_CASA)[number] {
  if (meses < 12) return "< 1 ano";
  if (meses < 36) return "1–3 anos";
  if (meses < 60) return "3–5 anos";
  if (meses < 120) return "5–10 anos";
  return "10+ anos";
}
