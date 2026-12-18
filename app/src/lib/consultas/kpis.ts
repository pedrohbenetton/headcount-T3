import "server-only";
import { consultar } from "@/lib/db";
import { calcularPainel, mesesDoPeriodo, type FiltrosKpi, type Painel, type PessoaAtiva, type PontoMensal } from "@/lib/kpis";

// Consultas da Tela 3 — Painel de KPIs (RF18–RF20).
// Headcount numa data d: data_admissao <= d AND (data_desligamento IS NULL OR data_desligamento > d) (PROJETO.md, seção 8).
// Departamento e unidade são os atuais (ou os últimos, para desligados): limitação documentada.

const FILTRO_ORG = `($1::int IS NULL OR c.departamento_id = $1) AND ($2::int IS NULL OR c.unidade_id = $2)`;

export async function calcularKpis(f: FiltrosKpi, ref: string): Promise<{ painel: Painel; inicio: string; fim: string }> {
  const meses = mesesDoPeriodo(f, ref);
  const inicio = meses[0].inicio;
  const fim = meses[meses.length - 1].fim;
  const org = [f.departamento, f.unidade];

  const [ativos, serie] = await Promise.all([
    consultar<PessoaAtiva>(
      `SELECT c.data_nascimento, c.data_admissao, c.salario, d.nome AS departamento,
              c.tipo_contrato::text, c.regime_trabalho::text, c.genero::text
       FROM colaboradores c JOIN departamentos d ON d.id = c.departamento_id
       WHERE ${FILTRO_ORG}
         AND c.data_admissao <= $3::date
         AND (c.data_desligamento IS NULL OR c.data_desligamento > $3::date)`,
      [...org, fim],
    ),
    // Um ponto por mês: headcount no fim do mês, admissões e desligamentos dentro do mês.
    consultar<PontoMensal>(
      `SELECT m.mes,
              count(*) FILTER (WHERE c.data_admissao <= m.fim
                                 AND (c.data_desligamento IS NULL OR c.data_desligamento > m.fim)) AS headcount,
              count(*) FILTER (WHERE c.data_admissao BETWEEN m.inicio AND m.fim) AS admissoes,
              count(*) FILTER (WHERE c.data_desligamento BETWEEN m.inicio AND m.fim) AS desligamentos
       FROM unnest($3::text[], $4::date[], $5::date[]) WITH ORDINALITY AS m(mes, inicio, fim, ordem)
       LEFT JOIN colaboradores c ON ${FILTRO_ORG}
       GROUP BY m.mes, m.ordem
       ORDER BY m.ordem`,
      [...org, meses.map((m) => m.mes), meses.map((m) => m.inicio), meses.map((m) => m.fim)],
    ),
  ]);

  return { painel: calcularPainel(ativos, serie, fim), inicio, fim };
}
