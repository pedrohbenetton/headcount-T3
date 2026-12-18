// Testes de integração da Tela 3 (KPIs) contra o banco do docker compose.
// Oráculo independente: a partir das datas brutas de todos os colaboradores, recalcula em JavaScript
// o headcount de cada fim de mês, as admissões e os desligamentos, e compara com calcularKpis (SQL).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool, consultar } from "@/lib/db";
import { calcularKpis } from "@/lib/consultas/kpis";
import { listarColaboradores } from "@/lib/consultas/colaboradores";
import { FILTROS_PADRAO } from "@/lib/filtros";
import { filtrosKpiPadrao, mesesDoPeriodo, type FiltrosKpi } from "@/lib/kpis";
import { bancoDisponivel } from "../apoio/banco";

const REF = process.env.DATA_REFERENCIA ?? "2026-12-17";
const disponivel = await bancoDisponivel();

interface Bruto {
  departamento_id: number;
  unidade_id: number;
  data_admissao: string;
  data_desligamento: string | null;
  salario: number;
}
let todos: Bruto[] = [];

beforeAll(async () => {
  if (!disponivel) return;
  todos = await consultar<Bruto>("SELECT departamento_id, unidade_id, data_admissao, data_desligamento, salario FROM colaboradores");
});
afterAll(async () => {
  await pool.end();
});

function oraculo(f: FiltrosKpi) {
  const pop = todos.filter((c) =>
    (f.departamento === null || c.departamento_id === f.departamento) && (f.unidade === null || c.unidade_id === f.unidade));
  const ativoEm = (c: Bruto, d: string) => c.data_admissao <= d && (c.data_desligamento === null || c.data_desligamento > d);
  const serie = mesesDoPeriodo(f, REF).map((m) => ({
    mes: m.mes,
    headcount: pop.filter((c) => ativoEm(c, m.fim)).length,
    admissoes: pop.filter((c) => c.data_admissao >= m.inicio && c.data_admissao <= m.fim).length,
    desligamentos: pop.filter((c) => c.data_desligamento !== null && c.data_desligamento >= m.inicio && c.data_desligamento <= m.fim).length,
  }));
  const fim = mesesDoPeriodo(f, REF).at(-1)!.fim;
  const ativos = pop.filter((c) => ativoEm(c, fim));
  const adm = serie.reduce((s, p) => s + p.admissoes, 0);
  const desl = serie.reduce((s, p) => s + p.desligamentos, 0);
  const hcMedio = serie.reduce((s, p) => s + p.headcount, 0) / serie.length;
  return {
    serie,
    headcount: ativos.length,
    turnover: hcMedio > 0 ? (((adm + desl) / 2) / hcMedio) * 100 : null,
    salarioMedio: ativos.length ? ativos.reduce((s, c) => s + c.salario, 0) / ativos.length : null,
  };
}

describe.skipIf(!disponivel)("Tela 3 — KPIs (integração)", () => {
  const casos: [string, () => FiltrosKpi][] = [
    ["padrão (12 meses, toda a empresa)", () => filtrosKpiPadrao(REF)],
    ["departamento 1", () => ({ ...filtrosKpiPadrao(REF), departamento: 1 })],
    ["unidade 2 + departamento 8", () => ({ ...filtrosKpiPadrao(REF), departamento: 8, unidade: 2 })],
    ["período passado (2018-01 a 2019-06)", () => ({ de: "2018-01", ate: "2019-06", departamento: null, unidade: null })],
    ["período de 1 mês", () => ({ de: "2022-02", ate: "2022-02", departamento: null, unidade: null })],
  ];

  it.each(casos)("RF19/RF20 conferem com o oráculo: %s", async (_, filtros) => {
    const f = filtros();
    const { painel } = await calcularKpis(f, REF);
    const o = oraculo(f);
    expect(painel.serie).toEqual(o.serie);
    expect(painel.cartoes.headcount).toBe(o.headcount);
    if (o.turnover === null) expect(painel.cartoes.turnover).toBeNull();
    else expect(painel.cartoes.turnover).toBeCloseTo(o.turnover, 10);
    expect(painel.cartoes.salarioMedio ?? 0).toBeCloseTo(o.salarioMedio ?? 0, 6);
    // o último ponto da série é o headcount ativo do cartão
    expect(painel.serie.at(-1)!.headcount).toBe(painel.cartoes.headcount);
    // RF20: cada distribuição soma o headcount ativo
    for (const fatias of Object.values(painel.distribuicoes)) {
      expect(fatias.reduce((s, x) => s + x.valor, 0)).toBe(painel.cartoes.headcount);
    }
  });

  it("RF18: headcount ativo bate com a lista (mesmo departamento, período terminando na referência)", async () => {
    for (const departamento of [1, 3, 7]) {
      const { painel } = await calcularKpis({ ...filtrosKpiPadrao(REF), departamento }, REF);
      const lista = await listarColaboradores({ ...FILTROS_PADRAO, departamento: [departamento] });
      expect(painel.cartoes.headcount).toBe(lista.total);
    }
  });

  it("RF20: período antes da fundação → zeros, turnover indefinido, sem erro", async () => {
    const { painel } = await calcularKpis({ de: "2010-01", ate: "2010-12", departamento: null, unidade: null }, REF);
    expect(painel.cartoes).toMatchObject({ headcount: 0, admissoes: 0, desligamentos: 0, turnover: null, salarioMedio: null });
    expect(painel.serie).toHaveLength(12);
  });

  it("departamento inexistente → zeros, sem erro", async () => {
    const { painel } = await calcularKpis({ ...filtrosKpiPadrao(REF), departamento: 999 }, REF);
    expect(painel.cartoes.headcount).toBe(0);
    expect(painel.serie.every((p) => p.headcount === 0 && p.admissoes === 0)).toBe(true);
  });
});
