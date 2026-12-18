import "server-only";
import { consultar } from "@/lib/db";
import type { FiltrosLista, ColunaOrdenacao } from "@/lib/filtros";
import type { Nivel, Status, TipoContrato } from "@/lib/dominios";

// Consultas da Tela 1 (RF01–RF06). Filtros, ordenação e paginação são feitos no SQL (RNF04),
// sempre com parâmetros (RNF05). A ordenação usa uma lista fechada de expressões.

export interface LinhaColaborador {
  id: number;
  matricula: string;
  nome_completo: string;
  nome_social: string | null;
  cargo: string;
  nivel: Nivel;
  departamento: string;
  unidade: string;
  uf: string;
  tipo_contrato: TipoContrato;
  status: Status;
  data_admissao: string;
}

export interface ResultadoLista {
  linhas: LinhaColaborador[];
  total: number;
  pagina: number; // página efetivamente exibida (ajustada ao intervalo válido, RF06)
  totalPaginas: number;
}

// O banco ordena texto pelos bytes (collation "C" na imagem Alpine: "Zeca" < "Álvaro"),
// então as colunas de texto são ordenadas sem acento e em minúsculas.
const sem = (expr: string) => `f_unaccent(lower(${expr}))`;
const ORDEM_SQL: Record<ColunaOrdenacao, string> = {
  matricula: "c.matricula",
  nome: sem("coalesce(c.nome_social, c.nome_completo)"),
  cargo: sem("k.titulo"),
  departamento: sem("d.nome"),
  unidade: sem("u.nome"),
  contrato: "c.tipo_contrato",
  status: "c.status",
  admissao: "c.data_admissao",
};

const FROM = `
  FROM colaboradores c
  JOIN cargos k        ON k.id = c.cargo_id
  JOIN departamentos d ON d.id = c.departamento_id
  JOIN unidades u      ON u.id = c.unidade_id`;

/** Escapa os curingas do LIKE para que a busca seja literal. */
export function escaparLike(texto: string): string {
  return texto.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export function montarWhere(f: FiltrosLista): { where: string; params: unknown[] } {
  const params: unknown[] = [];
  const p = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  const cond: string[] = [];

  if (f.busca) {
    // RF02: nome (de registro ou social) e e-mail contêm o texto, sem diferenciar acentos/maiúsculas; matrícula exata.
    const like = p(`%${escaparLike(f.busca)}%`);
    cond.push(`(
      ${sem("c.nome_completo")} LIKE ${sem(like)}
      OR ${sem("coalesce(c.nome_social, '')")} LIKE ${sem(like)}
      OR lower(c.email_corporativo) LIKE lower(${like})
      OR c.matricula = ${p(f.busca)})`);
  }

  // RF04: sem filtro de status, desligados ficam de fora.
  if (f.status.length) cond.push(`c.status::text = ANY(${p(f.status)}::text[])`);
  else cond.push(`c.status <> 'Desligado'`);

  // RF03: E entre filtros diferentes; OU entre valores do mesmo filtro (= ANY).
  if (f.departamento.length) cond.push(`c.departamento_id = ANY(${p(f.departamento)}::int[])`);
  if (f.cargo.length) cond.push(`k.titulo = ANY(${p(f.cargo)}::text[])`);
  if (f.nivel.length) cond.push(`k.nivel::text = ANY(${p(f.nivel)}::text[])`);
  if (f.unidade.length) cond.push(`c.unidade_id = ANY(${p(f.unidade)}::int[])`);
  if (f.uf.length) cond.push(`u.uf = ANY(${p(f.uf)}::text[])`);
  if (f.gestor.length) cond.push(`c.gestor_id = ANY(${p(f.gestor)}::int[])`);
  if (f.contrato.length) cond.push(`c.tipo_contrato::text = ANY(${p(f.contrato)}::text[])`);
  if (f.regime.length) cond.push(`c.regime_trabalho::text = ANY(${p(f.regime)}::text[])`);
  if (f.genero.length) cond.push(`c.genero::text = ANY(${p(f.genero)}::text[])`);
  if (f.admissaoDe) cond.push(`c.data_admissao >= ${p(f.admissaoDe)}::date`);
  if (f.admissaoAte) cond.push(`c.data_admissao <= ${p(f.admissaoAte)}::date`);

  return { where: `WHERE ${cond.join("\n  AND ")}`, params };
}

export async function listarColaboradores(f: FiltrosLista): Promise<ResultadoLista> {
  const { where, params } = montarWhere(f);

  const [{ total }] = await consultar<{ total: number }>(`SELECT count(*) AS total ${FROM} ${where}`, params);
  const totalPaginas = Math.max(1, Math.ceil(total / f.porPagina));
  const pagina = Math.min(f.pagina, totalPaginas);

  const direcao = f.direcao === "desc" ? "DESC" : "ASC";
  const linhas = await consultar<LinhaColaborador>(
    `SELECT c.id, c.matricula, c.nome_completo, c.nome_social, k.titulo AS cargo, k.nivel,
            d.nome AS departamento, u.nome AS unidade, u.uf, c.tipo_contrato, c.status, c.data_admissao
     ${FROM} ${where}
     ORDER BY ${ORDEM_SQL[f.ordem]} ${direcao}, c.id ${direcao}
     LIMIT ${f.porPagina} OFFSET ${(pagina - 1) * f.porPagina}`,
    params,
  );

  return { linhas, total, pagina, totalPaginas };
}

export interface OpcoesFiltro {
  departamentos: { id: number; nome: string }[];
  cargos: string[];
  unidades: { id: number; nome: string; uf: string }[];
  ufs: string[];
  gestores: { id: number; nome: string }[];
}

/** Opções dos filtros, lidas do banco (departamentos, cargos, unidades, gestores). */
export async function opcoesDeFiltro(): Promise<OpcoesFiltro> {
  const [departamentos, cargos, unidades, gestores] = await Promise.all([
    consultar<{ id: number; nome: string }>(`SELECT id, nome FROM departamentos ORDER BY ${sem("nome")}`),
    consultar<{ titulo: string }>(`SELECT DISTINCT titulo, ${sem("titulo")} FROM cargos ORDER BY 2`),
    consultar<{ id: number; nome: string; uf: string }>(`SELECT id, nome, uf FROM unidades ORDER BY ${sem("nome")}`),
    consultar<{ id: number; nome: string }>(
      `SELECT g.id, coalesce(g.nome_social, g.nome_completo) AS nome
       FROM colaboradores g
       WHERE EXISTS (SELECT 1 FROM colaboradores s WHERE s.gestor_id = g.id)
       ORDER BY ${sem("coalesce(g.nome_social, g.nome_completo)")}`,
    ),
  ]);
  return {
    departamentos,
    cargos: cargos.map((c) => c.titulo),
    unidades,
    ufs: [...new Set(unidades.map((u) => u.uf))].sort(),
    gestores,
  };
}
