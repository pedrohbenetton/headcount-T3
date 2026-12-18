// Funções puras de exibição (RNF07: pt-BR). Sem dependência de banco, testadas em tests/formatacao.test.ts.

export const TRACO = "—";

/** RF12: mostra apenas os 6 dígitos centrais do CPF: ***.456.789-** */
export function mascararCpf(cpf: string | null | undefined): string {
  const digitos = (cpf ?? "").replace(/\D/g, "");
  if (digitos.length !== 11) return TRACO;
  return `***.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-**`;
}

/** 'AAAA-MM-DD' → 'dd/mm/aaaa'. Valores vazios ou inválidos → "—". */
export function formatarData(iso: string | null | undefined): string {
  if (!iso) return TRACO;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return TRACO;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** 1234.5 → 'R$ 1.234,50' */
export function formatarMoeda(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return TRACO;
  return moeda.format(valor);
}

/** Percentual com 1 casa decimal: 12.345 → '12,3%' */
export function formatarPercentual(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return TRACO;
  return `${valor.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

/** RF13: { anos: 6, meses: 11 } → '6 anos e 11 meses' (com singular e casos zero). */
export function formatarDuracao(d: { anos: number; meses: number } | null): string {
  if (!d) return TRACO;
  const partes: string[] = [];
  if (d.anos > 0) partes.push(`${d.anos} ${d.anos === 1 ? "ano" : "anos"}`);
  if (d.meses > 0) partes.push(`${d.meses} ${d.meses === 1 ? "mês" : "meses"}`);
  return partes.length ? partes.join(" e ") : "menos de 1 mês";
}

/** Texto vazio, null ou undefined → "—" (RF11). */
export function valorOuTraco(valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined) return TRACO;
  const texto = String(valor).trim();
  return texto === "" ? TRACO : texto;
}

/** true/false → 'Sim'/'Não' */
export function simNao(valor: boolean | null | undefined): string {
  if (valor === null || valor === undefined) return TRACO;
  return valor ? "Sim" : "Não";
}
