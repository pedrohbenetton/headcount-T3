// Converte os parâmetros da URL em filtros validados e vice-versa (RF03–RF08).
// Função pura: a URL é a única fonte do estado da lista (RF07). Testada em tests/filtros.test.ts.

import { GENEROS, NIVEIS, REGIMES, STATUS, TIPOS_CONTRATO } from "./dominios";
import type { Genero, Nivel, Regime, Status, TipoContrato } from "./dominios";

export type ParamsBrutos = Record<string, string | string[] | undefined>;

export const COLUNAS_ORDENACAO = [
  "matricula", "nome", "cargo", "departamento", "unidade", "contrato", "status", "admissao",
] as const;
export type ColunaOrdenacao = (typeof COLUNAS_ORDENACAO)[number];
export type Direcao = "asc" | "desc";

export const TAMANHOS_PAGINA = [25, 50, 100] as const;
export type TamanhoPagina = (typeof TAMANHOS_PAGINA)[number];

export interface FiltrosLista {
  busca: string;
  departamento: number[];
  cargo: string[]; // título do cargo (o nível é um filtro separado)
  nivel: Nivel[];
  unidade: number[];
  uf: string[];
  gestor: number[];
  status: Status[]; // vazio = todos exceto Desligado (RF04)
  contrato: TipoContrato[];
  regime: Regime[];
  genero: Genero[];
  admissaoDe: string | null;
  admissaoAte: string | null;
  ordem: ColunaOrdenacao;
  direcao: Direcao;
  pagina: number;
  porPagina: TamanhoPagina;
}

export const FILTROS_PADRAO: FiltrosLista = {
  busca: "", departamento: [], cargo: [], nivel: [], unidade: [], uf: [], gestor: [], status: [],
  contrato: [], regime: [], genero: [], admissaoDe: null, admissaoAte: null,
  ordem: "nome", direcao: "asc", pagina: 1, porPagina: 25,
};

// Nome de cada filtro na URL. A ordem define a forma canônica da query string.
const CHAVES = {
  busca: "q", departamento: "departamento", cargo: "cargo", nivel: "nivel", unidade: "unidade", uf: "uf",
  gestor: "gestor", status: "status", contrato: "contrato", regime: "regime", genero: "genero",
  admissaoDe: "admissao_de", admissaoAte: "admissao_ate", ordem: "ordem", direcao: "dir",
  pagina: "pagina", porPagina: "por_pagina",
} as const satisfies Record<keyof FiltrosLista, string>;

const MAX_TEXTO = 100;

function brutos(p: ParamsBrutos, chave: string): string[] {
  const v = p[chave];
  const lista = v === undefined ? [] : Array.isArray(v) ? v : [v];
  const limpos = lista.map((s) => s.trim()).filter((s) => s !== "" && s.length <= MAX_TEXTO);
  return [...new Set(limpos)];
}

function ids(p: ParamsBrutos, chave: string): number[] {
  return [...new Set(brutos(p, chave).filter((s) => /^\d{1,9}$/.test(s)).map(Number).filter((n) => n > 0))];
}

function doDominio<T extends string>(p: ParamsBrutos, chave: string, dominio: readonly T[]): T[] {
  return brutos(p, chave).filter((s): s is T => (dominio as readonly string[]).includes(s));
}

function dataValida(p: ParamsBrutos, chave: string): string | null {
  const [s] = brutos(p, chave);
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? s : null;
}

/** Lê e valida os parâmetros da URL; valores inválidos são ignorados (caem no padrão). */
export function lerFiltros(p: ParamsBrutos): FiltrosLista {
  const [busca = ""] = brutos(p, CHAVES.busca);
  const [ordem] = doDominio(p, CHAVES.ordem, COLUNAS_ORDENACAO);
  const [direcao] = doDominio(p, CHAVES.direcao, ["asc", "desc"] as const);
  const [paginaTxt] = brutos(p, CHAVES.pagina);
  const pagina = /^\d{1,6}$/.test(paginaTxt ?? "") ? Math.max(1, Number(paginaTxt)) : 1;
  const [porPaginaTxt] = brutos(p, CHAVES.porPagina);
  const porPagina = (TAMANHOS_PAGINA as readonly number[]).includes(Number(porPaginaTxt))
    ? (Number(porPaginaTxt) as TamanhoPagina)
    : FILTROS_PADRAO.porPagina;

  return {
    busca,
    departamento: ids(p, CHAVES.departamento),
    cargo: brutos(p, CHAVES.cargo),
    nivel: doDominio(p, CHAVES.nivel, NIVEIS),
    unidade: ids(p, CHAVES.unidade),
    uf: brutos(p, CHAVES.uf).filter((s) => /^[A-Z]{2}$/.test(s)),
    gestor: ids(p, CHAVES.gestor),
    status: doDominio(p, CHAVES.status, STATUS),
    contrato: doDominio(p, CHAVES.contrato, TIPOS_CONTRATO),
    regime: doDominio(p, CHAVES.regime, REGIMES),
    genero: doDominio(p, CHAVES.genero, GENEROS),
    admissaoDe: dataValida(p, CHAVES.admissaoDe),
    admissaoAte: dataValida(p, CHAVES.admissaoAte),
    ordem: ordem ?? FILTROS_PADRAO.ordem,
    direcao: direcao ?? FILTROS_PADRAO.direcao,
    pagina,
    porPagina,
  };
}

/** Query string canônica (sem "?"), omitindo os valores padrão. */
export function paraQueryString(f: FiltrosLista): string {
  const qs = new URLSearchParams();
  for (const [campo, chave] of Object.entries(CHAVES) as [keyof FiltrosLista, string][]) {
    const valor = f[campo];
    if (Array.isArray(valor)) {
      for (const v of valor) qs.append(chave, String(v));
    } else if (valor !== null && valor !== "" && valor !== FILTROS_PADRAO[campo]) {
      qs.append(chave, String(valor));
    }
  }
  return qs.toString();
}

/** Link para a lista com alterações aplicadas sobre os filtros atuais. */
export function hrefLista(f: FiltrosLista, alteracoes: Partial<FiltrosLista> = {}): string {
  const qs = paraQueryString({ ...f, ...alteracoes });
  return qs ? `/colaboradores?${qs}` : "/colaboradores";
}

/** RF05: clicar na coluna já ordenada inverte a direção; numa coluna nova, começa ascendente. Volta à página 1. */
export function hrefOrdenacao(f: FiltrosLista, coluna: ColunaOrdenacao): string {
  const direcao: Direcao = f.ordem === coluna && f.direcao === "asc" ? "desc" : "asc";
  return hrefLista(f, { ordem: coluna, direcao, pagina: 1 });
}

/** Há algum filtro (ou busca) aplicado? Ordenação, página e tamanho não contam (RF08). */
export function temFiltrosAtivos(f: FiltrosLista): boolean {
  return (
    f.busca !== "" || f.admissaoDe !== null || f.admissaoAte !== null ||
    [f.departamento, f.cargo, f.nivel, f.unidade, f.uf, f.gestor, f.status, f.contrato, f.regime, f.genero]
      .some((l) => l.length > 0)
  );
}

/**
 * RF17: link "Voltar para a lista" a partir do parâmetro `voltar` da ficha (a query string da lista).
 * O valor é relido e revalidado como filtros, então só pode gerar um link para /colaboradores
 * (não há redirecionamento aberto para outro site).
 */
export function hrefVoltar(voltar: string | string[] | undefined): string {
  const bruto = Array.isArray(voltar) ? voltar[0] : voltar;
  if (!bruto) return "/colaboradores";
  const p: ParamsBrutos = {};
  for (const [k, v] of new URLSearchParams(bruto)) {
    const atual = p[k];
    p[k] = atual === undefined ? v : Array.isArray(atual) ? [...atual, v] : [atual, v];
  }
  return hrefLista(lerFiltros(p));
}

/** Mantém ordenação e tamanho de página, mas remove todos os filtros (botão "Limpar filtros"). */
export function hrefLimpar(f: FiltrosLista): string {
  return hrefLista({ ...FILTROS_PADRAO, ordem: f.ordem, direcao: f.direcao, porPagina: f.porPagina });
}
