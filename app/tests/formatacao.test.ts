import { describe, expect, it } from "vitest";
import {
  formatarData,
  formatarDuracao,
  formatarMoeda,
  formatarPercentual,
  mascararCpf,
  simNao,
  valorOuTraco,
} from "@/lib/formatacao";

// Intl usa espaço não separável entre "R$" e o valor.
const nbsp = " ";

describe("mascararCpf (RF12)", () => {
  it("mostra só os 6 dígitos centrais", () => {
    expect(mascararCpf("12345678901")).toBe("***.456.789-**");
  });
  it("aceita CPF já formatado", () => {
    expect(mascararCpf("123.456.789-01")).toBe("***.456.789-**");
  });
  it("nunca contém os dígitos inicial e final", () => {
    const r = mascararCpf("98765432100");
    expect(r).not.toContain("987");
    expect(r.endsWith("-**")).toBe(true);
  });
  it.each([null, undefined, "", "123", "123456789012"])("valor inválido %s → traço", (v) => {
    expect(mascararCpf(v)).toBe("—");
  });
});

describe("formatarData (RNF07)", () => {
  it("converte ISO para dd/mm/aaaa", () => {
    expect(formatarData("2020-01-15")).toBe("15/01/2020");
  });
  it("não sofre deslocamento de fuso (dia 1º continua dia 1º)", () => {
    expect(formatarData("2026-01-01")).toBe("01/01/2026");
  });
  it.each([null, undefined, "", "15/01/2020"])("vazio ou inválido %s → traço", (v) => {
    expect(formatarData(v)).toBe("—");
  });
});

describe("formatarMoeda / formatarPercentual", () => {
  it("formata em reais", () => {
    expect(formatarMoeda(1234.5)).toBe(`R$${nbsp}1.234,50`);
    expect(formatarMoeda(0)).toBe(`R$${nbsp}0,00`);
  });
  it("null → traço", () => {
    expect(formatarMoeda(null)).toBe("—");
  });
  it("percentual com 1 casa e vírgula", () => {
    expect(formatarPercentual(12.345)).toBe("12,3%");
    expect(formatarPercentual(0)).toBe("0,0%");
    expect(formatarPercentual(null)).toBe("—");
  });
});

describe("formatarDuracao (RF13)", () => {
  it("exemplo do critério de aceitação", () => {
    expect(formatarDuracao({ anos: 6, meses: 11 })).toBe("6 anos e 11 meses");
  });
  it("singular", () => {
    expect(formatarDuracao({ anos: 1, meses: 1 })).toBe("1 ano e 1 mês");
  });
  it("omite a parte zerada", () => {
    expect(formatarDuracao({ anos: 3, meses: 0 })).toBe("3 anos");
    expect(formatarDuracao({ anos: 0, meses: 5 })).toBe("5 meses");
  });
  it("menos de um mês", () => {
    expect(formatarDuracao({ anos: 0, meses: 0 })).toBe("menos de 1 mês");
  });
});

describe("valorOuTraco / simNao (RF11)", () => {
  it.each([null, undefined, "", "   "])("vazio %s → traço", (v) => {
    expect(valorOuTraco(v)).toBe("—");
  });
  it("mantém valores preenchidos, inclusive 0", () => {
    expect(valorOuTraco("Ana")).toBe("Ana");
    expect(valorOuTraco(0)).toBe("0");
  });
  it("booleanos", () => {
    expect(simNao(true)).toBe("Sim");
    expect(simNao(false)).toBe("Não");
    expect(simNao(null)).toBe("—");
  });
});
