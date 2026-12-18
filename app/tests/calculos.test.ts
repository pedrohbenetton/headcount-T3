import { describe, expect, it } from "vitest";
import {
  duracaoEntre,
  faixaEtaria,
  faixaTempoDeCasa,
  idade,
  media,
  mesesCompletos,
  tempoDeCasa,
  turnover,
} from "@/lib/calculos";

describe("tempoDeCasa (RF13)", () => {
  it("exemplo do critério: admitido 2020-01-15, consultado 2026-12-17 → 6 anos e 11 meses", () => {
    expect(tempoDeCasa("2020-01-15", null, "2026-12-17")).toEqual({ anos: 6, meses: 11 });
  });
  it("desligado: o cálculo para na data de desligamento", () => {
    expect(tempoDeCasa("2020-01-15", "2021-03-20", "2026-12-17")).toEqual({ anos: 1, meses: 2 });
  });
  it("mês só se completa quando o dia final alcança o inicial", () => {
    expect(mesesCompletos("2026-01-15", "2026-02-14")).toBe(0);
    expect(mesesCompletos("2026-01-15", "2026-02-15")).toBe(1);
  });
  it("virada de ano", () => {
    expect(duracaoEntre("2025-11-30", "2026-01-30")).toEqual({ anos: 0, meses: 2 });
  });
  it("fim de mês curto: 31/01 → 28/02 ainda não completa 1 mês (convenção adotada)", () => {
    expect(mesesCompletos("2026-01-31", "2026-02-28")).toBe(0);
  });
  it("mesma data → zero", () => {
    expect(duracaoEntre("2026-12-17", "2026-12-17")).toEqual({ anos: 0, meses: 0 });
  });
  it("data inválida lança erro", () => {
    expect(() => mesesCompletos("17/12/2026", "2026-12-17")).toThrow();
  });
});

describe("idade (RF13)", () => {
  it("véspera e dia do aniversário", () => {
    expect(idade("1990-12-18", "2026-12-17")).toBe(35);
    expect(idade("1990-12-17", "2026-12-17")).toBe(36);
  });
});

describe("turnover e media (RF19)", () => {
  it("((adm + desl) / 2) / headcount médio × 100", () => {
    expect(turnover(10, 20, 100)).toBeCloseTo(15);
    expect(turnover(0, 0, 50)).toBe(0);
  });
  it("headcount médio zero → indefinido (null)", () => {
    expect(turnover(3, 1, 0)).toBeNull();
  });
  it("média da série mensal", () => {
    expect(media([100, 110, 120])).toBe(110);
    expect(media([])).toBe(0);
  });
});

describe("faixas (RF20 g/h)", () => {
  it.each([
    [18, "até 24"], [24, "até 24"], [25, "25–34"], [34, "25–34"], [35, "35–44"],
    [44, "35–44"], [45, "45–54"], [54, "45–54"], [55, "55+"], [70, "55+"],
  ] as const)("idade %i → %s", (i, faixa) => {
    expect(faixaEtaria(i)).toBe(faixa);
  });
  it.each([
    [0, "< 1 ano"], [11, "< 1 ano"], [12, "1–3 anos"], [35, "1–3 anos"], [36, "3–5 anos"],
    [59, "3–5 anos"], [60, "5–10 anos"], [119, "5–10 anos"], [120, "10+ anos"],
  ] as const)("%i meses → %s", (m, faixa) => {
    expect(faixaTempoDeCasa(m)).toBe(faixa);
  });
});
