import { describe, expect, it } from "vitest";
import { marcasLimpas } from "@/lib/escalas";

describe("marcasLimpas (eixos com números redondos)", () => {
  it.each([
    [340, [0, 100, 200, 300, 400]],
    [260, [0, 100, 200, 300]],
    [17, [0, 5, 10, 15, 20]],
    [4, [0, 1, 2, 3, 4]],
    [1, [0, 1]],
    [610, [0, 200, 400, 600, 800]],
  ])("máximo %i → %j", (max, esperado) => {
    expect(marcasLimpas(max)).toEqual(esperado);
  });
  it("sempre começa em 0, cobre o máximo e usa passo inteiro constante", () => {
    for (let max = 1; max <= 5000; max += 7) {
      const m = marcasLimpas(max);
      expect(m[0]).toBe(0);
      expect(m.at(-1)!).toBeGreaterThanOrEqual(max);
      const passo = m[1] - m[0];
      expect(Number.isInteger(passo)).toBe(true);
      expect(m.every((v, i) => v === i * passo)).toBe(true);
      expect(m.length).toBeLessThanOrEqual(6);
    }
  });
  it("máximo zero ou inválido → eixo mínimo", () => {
    expect(marcasLimpas(0)).toEqual([0, 1]);
    expect(marcasLimpas(NaN)).toEqual([0, 1]);
  });
});
