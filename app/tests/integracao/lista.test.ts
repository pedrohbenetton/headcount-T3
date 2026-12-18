// Testes de integração da Tela 1 contra o banco do docker compose (seed=42, 1000 colaboradores).
// Oráculo independente: carrega todos os colaboradores e aplica os filtros em JavaScript,
// comparando com o resultado do SQL de listarColaboradores.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool, consultar } from "@/lib/db";
import { FILTROS_PADRAO, type FiltrosLista } from "@/lib/filtros";
import { listarColaboradores, opcoesDeFiltro } from "@/lib/consultas/colaboradores";
import { GENEROS, NIVEIS, REGIMES, STATUS, TIPOS_CONTRATO } from "@/lib/dominios";
import { bancoDisponivel } from "../apoio/banco";

interface Registro {
  id: number; matricula: string; nome_completo: string; nome_social: string | null; email_corporativo: string;
  departamento_id: number; titulo: string; nivel: string; unidade_id: number; uf: string; gestor_id: number | null;
  status: string; tipo_contrato: string; regime_trabalho: string; genero: string; data_admissao: string;
}

const disponivel = await bancoDisponivel();
let todos: Registro[] = [];

beforeAll(async () => {
  if (!disponivel) return;
  todos = await consultar<Registro>(`
    SELECT c.id, c.matricula, c.nome_completo, c.nome_social, c.email_corporativo, c.departamento_id, k.titulo,
           k.nivel::text, c.unidade_id, u.uf, c.gestor_id, c.status::text, c.tipo_contrato::text,
           c.regime_trabalho::text, c.genero::text, c.data_admissao
    FROM colaboradores c JOIN cargos k ON k.id = c.cargo_id JOIN unidades u ON u.id = c.unidade_id`);
});
afterAll(async () => {
  await pool.end();
});

const normalizar = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const f = (alt: Partial<FiltrosLista>): FiltrosLista => ({ ...FILTROS_PADRAO, ...alt });

/** Implementação de referência dos filtros, independente do SQL. */
function oraculo(x: FiltrosLista): Registro[] {
  const contem = <T>(lista: T[], v: T) => lista.length === 0 || lista.includes(v);
  return todos.filter((r) => {
    if (x.busca) {
      const b = normalizar(x.busca);
      const ok = normalizar(r.nome_completo).includes(b) || normalizar(r.nome_social ?? "").includes(b) ||
        r.email_corporativo.toLowerCase().includes(x.busca.toLowerCase()) || r.matricula === x.busca;
      if (!ok) return false;
    }
    if (x.status.length === 0 ? r.status === "Desligado" : !x.status.includes(r.status as never)) return false;
    return contem(x.departamento, r.departamento_id) && contem(x.cargo, r.titulo) && contem(x.nivel, r.nivel as never) &&
      contem(x.unidade, r.unidade_id) && contem(x.uf, r.uf) && contem(x.gestor, r.gestor_id as number) &&
      contem(x.contrato, r.tipo_contrato as never) && contem(x.regime, r.regime_trabalho as never) &&
      contem(x.genero, r.genero as never) &&
      (!x.admissaoDe || r.data_admissao >= x.admissaoDe) && (!x.admissaoAte || r.data_admissao <= x.admissaoAte);
  });
}

/** Busca todas as páginas e devolve os ids (com 100 por página). */
async function idsDoSql(x: FiltrosLista): Promise<number[]> {
  const ids: number[] = [];
  for (let pagina = 1; ; pagina++) {
    const r = await listarColaboradores({ ...x, porPagina: 100, pagina });
    ids.push(...r.linhas.map((l) => l.id));
    if (pagina >= r.totalPaginas) break;
  }
  return ids;
}

const ordenar = (l: number[]) => [...l].sort((a, b) => a - b);

describe.skipIf(!disponivel)("Tela 1 — lista (integração)", () => {
  it("RF01: padrão traz no máximo 25 linhas e o total", async () => {
    const r = await listarColaboradores(FILTROS_PADRAO);
    expect(r.linhas.length).toBe(25);
    expect(r.total).toBe(oraculo(FILTROS_PADRAO).length);
  });

  it("RF04: sem filtro de status, nenhum desligado; com 'Desligado', só desligados", async () => {
    const padrao = await idsDoSql(FILTROS_PADRAO);
    expect(padrao.length).toBe(todos.filter((r) => r.status !== "Desligado").length);
    const deslig = await listarColaboradores(f({ status: ["Desligado"], porPagina: 100 }));
    expect(deslig.linhas.every((l) => l.status === "Desligado")).toBe(true);
    expect(deslig.total).toBe(todos.filter((r) => r.status === "Desligado").length);
  });

  it("RF02: 'joao' encontra 'João' (sem acento e sem maiúscula)", async () => {
    const r = await listarColaboradores(f({ busca: "joao", status: [...STATUS], porPagina: 100 }));
    expect(r.total).toBeGreaterThan(0);
    expect(r.linhas.some((l) => /João/.test(l.nome_completo))).toBe(true);
    expect(ordenar(await idsDoSql(f({ busca: "joao", status: [...STATUS] }))))
      .toEqual(ordenar(oraculo(f({ busca: "joao", status: [...STATUS] })).map((r) => r.id)));
  });

  it("RF02: matrícula exata retorna somente aquela pessoa", async () => {
    const alvo = todos.find((r) => r.status !== "Desligado")!;
    const r = await listarColaboradores(f({ busca: alvo.matricula }));
    expect(r.linhas.map((l) => l.id)).toEqual([alvo.id]);
  });

  it("RF02: curingas do LIKE são tratados como texto literal", async () => {
    expect((await listarColaboradores(f({ busca: "%" }))).total).toBe(0);
    expect((await listarColaboradores(f({ busca: "_" }))).total).toBe(0);
  });

  it("RNF05: texto malicioso na busca não altera a consulta", async () => {
    const r = await listarColaboradores(f({ busca: "'; DROP TABLE colaboradores; --" }));
    expect(r.total).toBe(0);
    const [{ n }] = await consultar<{ n: number }>("SELECT count(*) AS n FROM colaboradores");
    expect(n).toBe(todos.length);
  });

  it("RF03: E entre filtros e OU dentro do mesmo filtro — confere com o oráculo em várias combinações", async () => {
    const opcoes = await opcoesDeFiltro();
    const [d1, d2] = opcoes.departamentos;
    const combinacoes: Partial<FiltrosLista>[] = [
      { departamento: [d1.id, d2.id], contrato: ["CLT"] },
      { regime: ["Remoto"], genero: ["Feminino", "Não-binário"] },
      { nivel: ["Sênior", "Especialista"], uf: ["SP"], status: ["Ativo", "Férias"] },
      { cargo: [opcoes.cargos[0], opcoes.cargos[1]], admissaoDe: "2020-01-01", admissaoAte: "2023-12-31" },
      { gestor: [opcoes.gestores[0].id, opcoes.gestores[1].id] },
      { unidade: [opcoes.unidades[0].id], status: ["Desligado"], contrato: ["Temporário", "Estágio"] },
      { status: [...STATUS], nivel: [...NIVEIS], genero: [...GENEROS], regime: [...REGIMES], contrato: [...TIPOS_CONTRATO] },
    ];
    for (const c of combinacoes) {
      const esperado = ordenar(oraculo(f(c)).map((r) => r.id));
      expect(ordenar(await idsDoSql(f(c))), JSON.stringify(c)).toEqual(esperado);
    }
  });

  it("RF05: ordenação por admissão ascendente e descendente", async () => {
    const asc = await listarColaboradores(f({ ordem: "admissao", porPagina: 100 }));
    const desc = await listarColaboradores(f({ ordem: "admissao", direcao: "desc", porPagina: 100 }));
    const datas = (l: { data_admissao: string }[]) => l.map((x) => x.data_admissao);
    expect(datas(asc.linhas)).toEqual([...datas(asc.linhas)].sort());
    expect(datas(desc.linhas)).toEqual([...datas(desc.linhas)].sort().reverse());
  });

  it("RF05: ordenação por nome ignora acentos e maiúsculas", async () => {
    const r = await listarColaboradores(f({ ordem: "nome", porPagina: 100, status: [...STATUS] }));
    const chaves = r.linhas.map((l) => normalizar(l.nome_social ?? l.nome_completo));
    expect(chaves).toEqual([...chaves].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  });

  it("RF06: páginas sem repetição nem lacuna; última página com as linhas restantes", async () => {
    const x = f({ porPagina: 25 });
    const total = oraculo(x).length;
    const ids: number[] = [];
    let ultima = 0;
    for (let pagina = 1; ; pagina++) {
      const r = await listarColaboradores({ ...x, pagina });
      ids.push(...r.linhas.map((l) => l.id));
      ultima = r.linhas.length;
      if (pagina >= r.totalPaginas) break;
    }
    expect(ids.length).toBe(total);
    expect(new Set(ids).size).toBe(total);
    expect(ultima).toBe(total - 25 * (Math.ceil(total / 25) - 1));
  });

  it("RF06: página além do fim é ajustada para a última válida", async () => {
    const r = await listarColaboradores(f({ pagina: 9999 }));
    expect(r.pagina).toBe(r.totalPaginas);
    expect(r.linhas.length).toBeGreaterThan(0);
  });

  it("RF09: filtro sem resultado devolve total 0 e página 1", async () => {
    const r = await listarColaboradores(f({ busca: "texto-que-nao-existe" }));
    expect(r).toMatchObject({ total: 0, pagina: 1, totalPaginas: 1, linhas: [] });
  });

  it("os valores de domínio em dominios.ts são iguais aos ENUMs do banco", async () => {
    const enumDoBanco = async (tipo: string) =>
      (await consultar<{ v: string }>(`SELECT unnest(enum_range(NULL::${tipo}))::text AS v`)).map((x) => x.v);
    expect(await enumDoBanco("nivel_cargo")).toEqual([...NIVEIS]);
    expect(await enumDoBanco("genero")).toEqual([...GENEROS]);
    expect(await enumDoBanco("tipo_contrato")).toEqual([...TIPOS_CONTRATO]);
    expect(await enumDoBanco("regime_trabalho")).toEqual([...REGIMES]);
    expect(await enumDoBanco("status_colaborador")).toEqual([...STATUS]);
  });
});
