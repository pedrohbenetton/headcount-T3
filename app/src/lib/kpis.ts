// Lógica pura do painel de KPIs (RF18–RF20): período, meses e agregação.
// Sem acesso ao banco. Testada em tests/kpis.test.ts.

import { FAIXAS_ETARIAS, FAIXAS_TEMPO_CASA, faixaEtaria, faixaTempoDeCasa, idade, media, mesesCompletos, turnover } from "./calculos";
import { GENEROS, REGIMES, TIPOS_CONTRATO } from "./dominios";
import type { ParamsBrutos } from "./filtros";

// ---------------------------------------------------------------------------
// Meses ('AAAA-MM')
// ---------------------------------------------------------------------------

const RE_MES = /^(\d{4})-(0[1-9]|1[0-2])$/;
export const MAX_MESES = 120;

export function mesDe(iso: string): string {
  return iso.slice(0, 7);
}

export function somarMeses(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

export function diferencaMeses(de: string, ate: string): number {
  const [a1, m1] = de.split("-").map(Number);
  const [a2, m2] = ate.split("-").map(Number);
  return (a2 - a1) * 12 + (m2 - m1);
}

export function ultimoDiaDoMes(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  const dia = new Date(Date.UTC(a, m, 0)).getUTCDate(); // dia 0 do mês seguinte = último dia deste
  return `${mes}-${String(dia).padStart(2, "0")}`;
}

const NOMES_MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** '2026-01' → 'jan/26' */
export function rotuloMes(mes: string): string {
  const [a, m] = mes.split("-");
  return `${NOMES_MES[Number(m) - 1]}/${a.slice(2)}`;
}

// ---------------------------------------------------------------------------
// Filtros do painel (RF18)
// ---------------------------------------------------------------------------

export interface FiltrosKpi {
  de: string; // mês inicial 'AAAA-MM'
  ate: string; // mês final 'AAAA-MM'
  departamento: number | null;
  unidade: number | null;
}

/** Padrão: os 12 meses que terminam no mês da data de referência. */
export function filtrosKpiPadrao(ref: string): FiltrosKpi {
  const ate = mesDe(ref);
  return { de: somarMeses(ate, -11), ate, departamento: null, unidade: null };
}

function primeiro(p: ParamsBrutos, chave: string): string | undefined {
  const v = p[chave];
  return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
}

function idOuNulo(s: string | undefined): number | null {
  return s && /^\d{1,9}$/.test(s) && Number(s) > 0 ? Number(s) : null;
}

/**
 * Lê e valida os filtros da URL. Regras:
 * - meses inválidos são ignorados (usa-se o padrão);
 * - o mês final não passa do mês da data de referência;
 * - período invertido (de > até) volta ao padrão;
 * - períodos acima de 120 meses são encurtados, mantendo o mês final.
 */
export function lerFiltrosKpi(p: ParamsBrutos, ref: string): FiltrosKpi {
  const padrao = filtrosKpiPadrao(ref);
  const mesRef = mesDe(ref);
  const deTxt = primeiro(p, "de");
  const ateTxt = primeiro(p, "ate");

  let ate = ateTxt && RE_MES.test(ateTxt) ? ateTxt : padrao.ate;
  if (ate > mesRef) ate = mesRef;
  let de = deTxt && RE_MES.test(deTxt) ? deTxt : somarMeses(ate, -11);
  if (de > ate) {
    de = padrao.de;
    ate = padrao.ate;
  }
  if (diferencaMeses(de, ate) >= MAX_MESES) de = somarMeses(ate, -(MAX_MESES - 1));

  return {
    de,
    ate,
    departamento: idOuNulo(primeiro(p, "departamento")),
    unidade: idOuNulo(primeiro(p, "unidade")),
  };
}

/** Query string canônica (sem "?"), omitindo os valores padrão. */
export function paraQueryStringKpi(f: FiltrosKpi, ref: string): string {
  const padrao = filtrosKpiPadrao(ref);
  const qs = new URLSearchParams();
  if (f.de !== padrao.de || f.ate !== padrao.ate) {
    qs.set("de", f.de);
    qs.set("ate", f.ate);
  }
  if (f.departamento !== null) qs.set("departamento", String(f.departamento));
  if (f.unidade !== null) qs.set("unidade", String(f.unidade));
  return qs.toString();
}

export interface MesDoPeriodo {
  mes: string; // 'AAAA-MM'
  inicio: string; // primeiro dia
  fim: string; // último dia, limitado à data de referência
}

/** Meses do período, com o fim de cada um limitado à data de referência (não há dados "do futuro"). */
export function mesesDoPeriodo(f: FiltrosKpi, ref: string): MesDoPeriodo[] {
  const n = diferencaMeses(f.de, f.ate) + 1;
  return Array.from({ length: n }, (_, i) => {
    const mes = somarMeses(f.de, i);
    const ultimo = ultimoDiaDoMes(mes);
    return { mes, inicio: `${mes}-01`, fim: ultimo < ref ? ultimo : ref };
  });
}

// ---------------------------------------------------------------------------
// Agregação (RF19, RF20)
// ---------------------------------------------------------------------------

/** Pessoa ativa (headcount) na data final do período. */
export interface PessoaAtiva {
  data_nascimento: string;
  data_admissao: string;
  salario: number;
  departamento: string;
  tipo_contrato: string;
  regime_trabalho: string;
  genero: string;
}

export interface PontoMensal {
  mes: string;
  headcount: number; // no fim do mês
  admissoes: number;
  desligamentos: number;
}

export interface Fatia {
  rotulo: string;
  valor: number;
}

export interface Painel {
  cartoes: {
    headcount: number;
    admissoes: number;
    desligamentos: number;
    headcountMedio: number;
    turnover: number | null;
    tempoMedioCasaMeses: number | null;
    salarioMedio: number | null;
  };
  serie: PontoMensal[];
  distribuicoes: {
    departamento: Fatia[];
    contrato: Fatia[];
    regime: Fatia[];
    genero: Fatia[];
    faixaEtaria: Fatia[];
    tempoDeCasa: Fatia[];
  };
}

/** Conta por categoria. Com `ordem`, mantém essa ordem e inclui zeros; sem ela, ordena do maior para o menor. */
export function contar(rotulos: string[], ordem?: readonly string[]): Fatia[] {
  const mapa = new Map<string, number>();
  for (const r of rotulos) mapa.set(r, (mapa.get(r) ?? 0) + 1);
  if (ordem) return ordem.map((r) => ({ rotulo: r, valor: mapa.get(r) ?? 0 }));
  return [...mapa.entries()]
    .map(([rotulo, valor]) => ({ rotulo, valor }))
    .sort((a, b) => b.valor - a.valor || a.rotulo.localeCompare(b.rotulo, "pt-BR"));
}

/**
 * Monta os cartões (RF19) e as distribuições (RF20).
 * `ativos` = headcount na data final do período (`fim`); `serie` = pontos mensais do período.
 */
export function calcularPainel(ativos: PessoaAtiva[], serie: PontoMensal[], fim: string): Painel {
  const admissoes = serie.reduce((s, p) => s + p.admissoes, 0);
  const desligamentos = serie.reduce((s, p) => s + p.desligamentos, 0);
  const headcountMedio = media(serie.map((p) => p.headcount));
  const mesesCasa = ativos.map((a) => mesesCompletos(a.data_admissao, fim));

  return {
    cartoes: {
      headcount: ativos.length,
      admissoes,
      desligamentos,
      headcountMedio,
      turnover: turnover(admissoes, desligamentos, headcountMedio),
      tempoMedioCasaMeses: ativos.length ? media(mesesCasa) : null,
      salarioMedio: ativos.length ? media(ativos.map((a) => a.salario)) : null,
    },
    serie,
    distribuicoes: {
      departamento: contar(ativos.map((a) => a.departamento)),
      contrato: contar(ativos.map((a) => a.tipo_contrato), TIPOS_CONTRATO),
      regime: contar(ativos.map((a) => a.regime_trabalho), REGIMES),
      genero: contar(ativos.map((a) => a.genero), GENEROS),
      faixaEtaria: contar(ativos.map((a) => faixaEtaria(idade(a.data_nascimento, fim))), FAIXAS_ETARIAS),
      tempoDeCasa: contar(mesesCasa.map(faixaTempoDeCasa), FAIXAS_TEMPO_CASA),
    },
  };
}
