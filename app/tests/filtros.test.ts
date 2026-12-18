import { describe, expect, it } from "vitest";
import {
  FILTROS_PADRAO,
  hrefLimpar,
  hrefLista,
  hrefOrdenacao,
  hrefVoltar,
  lerFiltros,
  paraQueryString,
  temFiltrosAtivos,
} from "@/lib/filtros";

const deQs = (qs: string) => {
  const p: Record<string, string | string[]> = {};
  for (const [k, v] of new URLSearchParams(qs)) {
    const atual = p[k];
    p[k] = atual === undefined ? v : Array.isArray(atual) ? [...atual, v] : [atual, v];
  }
  return p;
};

describe("lerFiltros: valores padrão e validação", () => {
  it("URL vazia → padrão (ordenado por nome, 25 por página, página 1)", () => {
    expect(lerFiltros({})).toEqual(FILTROS_PADRAO);
  });

  it("lê filtros múltiplos (chave repetida) e remove duplicados", () => {
    const f = lerFiltros(deQs("departamento=1&departamento=3&departamento=1&contrato=CLT&contrato=PJ"));
    expect(f.departamento).toEqual([1, 3]);
    expect(f.contrato).toEqual(["CLT", "PJ"]);
  });

  it("ignora valores fora do domínio, ids inválidos e datas impossíveis", () => {
    const f = lerFiltros(deQs(
      "status=Ativo&status=Inexistente&departamento=abc&departamento=-2&departamento=0&uf=sp&uf=RJ" +
      "&admissao_de=2026-02-30&admissao_ate=2026-13-01&nivel=Pleno",
    ));
    expect(f.status).toEqual(["Ativo"]);
    expect(f.departamento).toEqual([]);
    expect(f.uf).toEqual(["RJ"]);
    expect(f.admissaoDe).toBeNull();
    expect(f.admissaoAte).toBeNull();
    expect(f.nivel).toEqual(["Pleno"]);
  });

  it("ordenação, direção, página e tamanho inválidos caem no padrão", () => {
    const f = lerFiltros(deQs("ordem=salario;drop&dir=lado&pagina=-3&por_pagina=1000"));
    expect(f.ordem).toBe("nome");
    expect(f.direcao).toBe("asc");
    expect(f.pagina).toBe(1);
    expect(f.porPagina).toBe(25);
  });

  it("página 0 vira 1; página grande é mantida (o ajuste ao total é feito na consulta)", () => {
    expect(lerFiltros({ pagina: "0" }).pagina).toBe(1);
    expect(lerFiltros({ pagina: "999" }).pagina).toBe(999);
  });

  it("busca: espaços nas pontas removidos; texto acima de 100 caracteres ignorado", () => {
    expect(lerFiltros({ q: "  joão " }).busca).toBe("joão");
    expect(lerFiltros({ q: "x".repeat(101) }).busca).toBe("");
  });
});

describe("paraQueryString / hrefLista (RF07)", () => {
  it("padrão gera URL limpa", () => {
    expect(paraQueryString(FILTROS_PADRAO)).toBe("");
    expect(hrefLista(FILTROS_PADRAO)).toBe("/colaboradores");
  });

  it("ida e volta: ler(serializar(f)) === f", () => {
    const qs = "q=Silva&departamento=2&departamento=5&status=Ativo&status=Desligado&cargo=Analista+de+RH" +
      "&admissao_de=2020-01-01&ordem=admissao&dir=desc&pagina=3&por_pagina=50";
    const f = lerFiltros(deQs(qs));
    expect(lerFiltros(deQs(paraQueryString(f)))).toEqual(f);
  });

  it("forma canônica independe da ordem dos parâmetros na URL", () => {
    const a = paraQueryString(lerFiltros(deQs("status=Ativo&q=ana&departamento=1")));
    const b = paraQueryString(lerFiltros(deQs("departamento=1&status=Ativo&q=ana")));
    expect(a).toBe(b);
  });

  it("caracteres especiais são codificados", () => {
    expect(paraQueryString({ ...FILTROS_PADRAO, busca: "a&b=c" })).toBe("q=a%26b%3Dc");
  });
});

describe("hrefOrdenacao (RF05)", () => {
  it("coluna nova começa ascendente e volta à página 1", () => {
    const f = { ...FILTROS_PADRAO, pagina: 4 };
    expect(hrefOrdenacao(f, "admissao")).toBe("/colaboradores?ordem=admissao");
  });
  it("segundo clique na mesma coluna inverte a direção", () => {
    const f = { ...FILTROS_PADRAO, ordem: "admissao" as const };
    expect(hrefOrdenacao(f, "admissao")).toBe("/colaboradores?ordem=admissao&dir=desc");
    const g = { ...f, direcao: "desc" as const };
    expect(hrefOrdenacao(g, "admissao")).toBe("/colaboradores?ordem=admissao");
  });
});

describe("filtros ativos / limpar (RF08)", () => {
  it("ordenação e paginação não contam como filtro", () => {
    expect(temFiltrosAtivos({ ...FILTROS_PADRAO, ordem: "status", pagina: 5, porPagina: 100 })).toBe(false);
  });
  it("qualquer filtro conta", () => {
    expect(temFiltrosAtivos({ ...FILTROS_PADRAO, busca: "x" })).toBe(true);
    expect(temFiltrosAtivos({ ...FILTROS_PADRAO, genero: ["Feminino"] })).toBe(true);
    expect(temFiltrosAtivos({ ...FILTROS_PADRAO, admissaoAte: "2020-01-01" })).toBe(true);
  });
  it("limpar remove filtros e página, mas mantém ordenação e tamanho", () => {
    const f = { ...FILTROS_PADRAO, busca: "x", status: ["Desligado" as const], ordem: "admissao" as const, pagina: 3, porPagina: 50 as const };
    expect(hrefLimpar(f)).toBe("/colaboradores?ordem=admissao&por_pagina=50");
  });
});

describe("hrefVoltar (RF17)", () => {
  it("sem parâmetro → lista padrão", () => {
    expect(hrefVoltar(undefined)).toBe("/colaboradores");
    expect(hrefVoltar("")).toBe("/colaboradores");
  });
  it("reconstrói a lista com os mesmos filtros", () => {
    expect(hrefVoltar("departamento=1&contrato=PJ&ordem=admissao&pagina=2"))
      .toBe("/colaboradores?departamento=1&contrato=PJ&ordem=admissao&pagina=2");
  });
  it("nunca gera link para fora de /colaboradores (sem redirecionamento aberto)", () => {
    for (const malicioso of ["//evil.example", "https://evil.example/x", "javascript:alert(1)", "../../etc"]) {
      expect(hrefVoltar(malicioso)).toMatch(/^\/colaboradores(\?|$)/);
    }
  });
  it("descarta valores inválidos do voltar", () => {
    expect(hrefVoltar("status=Hackeado&departamento=abc&q=ana")).toBe("/colaboradores?q=ana");
  });
});
