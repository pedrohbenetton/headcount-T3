import { describe, expect, it } from "vitest";
import {
  calcularPainel, contar, diferencaMeses, filtrosKpiPadrao, lerFiltrosKpi, mesesDoPeriodo, paraQueryStringKpi,
  rotuloMes, somarMeses, ultimoDiaDoMes, type PessoaAtiva,
} from "@/lib/kpis";

const REF = "2026-12-17";

describe("aritmética de meses", () => {
  it("somarMeses atravessa anos nos dois sentidos", () => {
    expect(somarMeses("2026-12", 1)).toBe("2027-01");
    expect(somarMeses("2026-01", -1)).toBe("2025-12");
    expect(somarMeses("2026-12", -11)).toBe("2026-01");
    expect(somarMeses("2026-03", -27)).toBe("2023-12");
  });
  it("diferencaMeses", () => {
    expect(diferencaMeses("2026-01", "2026-12")).toBe(11);
    expect(diferencaMeses("2025-11", "2026-02")).toBe(3);
  });
  it("último dia do mês, inclusive fevereiro bissexto", () => {
    expect(ultimoDiaDoMes("2026-02")).toBe("2026-02-28");
    expect(ultimoDiaDoMes("2024-02")).toBe("2024-02-29");
    expect(ultimoDiaDoMes("2026-04")).toBe("2026-04-30");
    expect(ultimoDiaDoMes("2026-12")).toBe("2026-12-31");
  });
  it("rótulo curto em pt-BR", () => {
    expect(rotuloMes("2026-01")).toBe("jan/26");
    expect(rotuloMes("2019-09")).toBe("set/19");
  });
});

describe("lerFiltrosKpi (RF18)", () => {
  it("padrão: últimos 12 meses terminando no mês da referência", () => {
    expect(lerFiltrosKpi({}, REF)).toEqual({ de: "2026-01", ate: "2026-12", departamento: null, unidade: null });
  });
  it("lê período, departamento e unidade", () => {
    expect(lerFiltrosKpi({ de: "2024-03", ate: "2025-02", departamento: "3", unidade: "2" }, REF))
      .toEqual({ de: "2024-03", ate: "2025-02", departamento: 3, unidade: 2 });
  });
  it("mês final no futuro é limitado ao mês da referência", () => {
    expect(lerFiltrosKpi({ de: "2026-06", ate: "2027-05" }, REF)).toMatchObject({ de: "2026-06", ate: "2026-12" });
  });
  it("período invertido volta ao padrão", () => {
    expect(lerFiltrosKpi({ de: "2026-05", ate: "2026-02" }, REF)).toMatchObject({ de: "2026-01", ate: "2026-12" });
  });
  it("só o 'até' informado: 12 meses terminando nele", () => {
    expect(lerFiltrosKpi({ ate: "2020-06" }, REF)).toMatchObject({ de: "2019-07", ate: "2020-06" });
  });
  it("período acima de 120 meses é encurtado mantendo o fim", () => {
    expect(lerFiltrosKpi({ de: "2000-01", ate: "2026-12" }, REF)).toMatchObject({ de: "2017-01", ate: "2026-12" });
  });
  it("valores inválidos são ignorados", () => {
    expect(lerFiltrosKpi({ de: "2026-13", ate: "abc", departamento: "x", unidade: "-1" }, REF))
      .toEqual(filtrosKpiPadrao(REF));
  });
  it("URL canônica: padrão vazio; ida e volta preserva os filtros", () => {
    expect(paraQueryStringKpi(filtrosKpiPadrao(REF), REF)).toBe("");
    const f = { de: "2024-03", ate: "2025-02", departamento: 3, unidade: null };
    const qs = paraQueryStringKpi(f, REF);
    expect(qs).toBe("de=2024-03&ate=2025-02&departamento=3");
    expect(lerFiltrosKpi(Object.fromEntries(new URLSearchParams(qs)), REF)).toEqual(f);
  });
});

describe("mesesDoPeriodo", () => {
  it("12 meses; o fim do último mês é limitado à data de referência", () => {
    const m = mesesDoPeriodo(filtrosKpiPadrao(REF), REF);
    expect(m).toHaveLength(12);
    expect(m[0]).toEqual({ mes: "2026-01", inicio: "2026-01-01", fim: "2026-01-31" });
    expect(m[11]).toEqual({ mes: "2026-12", inicio: "2026-12-01", fim: "2026-12-17" });
  });
});

describe("contar", () => {
  it("sem ordem: do maior para o menor", () => {
    expect(contar(["b", "a", "b", "c", "b", "a"])).toEqual([
      { rotulo: "b", valor: 3 }, { rotulo: "a", valor: 2 }, { rotulo: "c", valor: 1 },
    ]);
  });
  it("com ordem: mantém a ordem e inclui zeros", () => {
    expect(contar(["Remoto", "Remoto"], ["Presencial", "Híbrido", "Remoto"])).toEqual([
      { rotulo: "Presencial", valor: 0 }, { rotulo: "Híbrido", valor: 0 }, { rotulo: "Remoto", valor: 2 },
    ]);
  });
});

describe("calcularPainel (RF19/RF20) — exemplo calculado à mão", () => {
  const pessoa = (p: Partial<PessoaAtiva>): PessoaAtiva => ({
    data_nascimento: "1990-01-01", data_admissao: "2020-01-01", salario: 5000, departamento: "TI",
    tipo_contrato: "CLT", regime_trabalho: "Remoto", genero: "Feminino", ...p,
  });
  const ativos = [
    pessoa({ data_nascimento: "2004-06-01", data_admissao: "2026-06-01", salario: 2000, tipo_contrato: "Estágio" }), // 22 anos, 6 meses
    pessoa({ data_nascimento: "1990-01-01", data_admissao: "2016-12-31", salario: 9000, departamento: "RH" }), // 36 anos, 119 meses
    pessoa({ data_nascimento: "1970-12-31", data_admissao: "2023-12-31", salario: 7000, genero: "Masculino" }), // 55 anos, 35 meses
  ];
  const serie = [
    { mes: "2026-10", headcount: 10, admissoes: 2, desligamentos: 1 },
    { mes: "2026-11", headcount: 11, admissoes: 1, desligamentos: 0 },
    { mes: "2026-12", headcount: 12, admissoes: 1, desligamentos: 2 },
  ];
  const p = calcularPainel(ativos, serie, "2026-12-31");

  it("cartões", () => {
    expect(p.cartoes.headcount).toBe(3);
    expect(p.cartoes.admissoes).toBe(4);
    expect(p.cartoes.desligamentos).toBe(3);
    expect(p.cartoes.headcountMedio).toBe(11);
    expect(p.cartoes.turnover).toBeCloseTo(((4 + 3) / 2 / 11) * 100); // 31,8%
    expect(p.cartoes.tempoMedioCasaMeses).toBeCloseTo((6 + 120 + 36) / 3); // 31/12/2016 → 31/12/2026 = 120
    expect(p.cartoes.salarioMedio).toBe(6000);
  });

  it("distribuições somam o headcount", () => {
    for (const fatias of Object.values(p.distribuicoes)) {
      expect(fatias.reduce((s, f) => s + f.valor, 0)).toBe(3);
    }
  });

  it("faixas etária e de tempo de casa", () => {
    expect(p.distribuicoes.faixaEtaria.map((f) => f.valor)).toEqual([1, 0, 1, 0, 1]); // 22 | 36 | 56
    expect(p.distribuicoes.tempoDeCasa.map((f) => f.valor)).toEqual([1, 0, 1, 0, 1]); // 6 | 36 | 120 meses
  });

  it("sem ativos e sem série: indicadores indefinidos, não erro", () => {
    const vazio = calcularPainel([], [{ mes: "2010-01", headcount: 0, admissoes: 0, desligamentos: 0 }], "2010-01-31");
    expect(vazio.cartoes).toMatchObject({ headcount: 0, turnover: null, tempoMedioCasaMeses: null, salarioMedio: null });
  });
});
