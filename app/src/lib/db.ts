import "server-only";
import { Pool, types } from "pg";

// Conversões de tipo do PostgreSQL para JavaScript:
// - date (1082) fica como texto 'AAAA-MM-DD', evitando deslocamentos de fuso horário de um Date;
// - numeric (1700) e bigint (20, ex.: count(*)) viram number.
types.setTypeParser(1082, (v) => v);
types.setTypeParser(1700, (v) => parseFloat(v));
types.setTypeParser(20, (v) => parseInt(v, 10));

// A conexão vem das variáveis padrão da libpq: PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE.
// No Docker, o usuário é o de somente leitura (RNF02).
const globalParaPool = globalThis as unknown as { poolHeadcount?: Pool };

export const pool: Pool = globalParaPool.poolHeadcount ?? new Pool({ max: 10 });
if (process.env.NODE_ENV !== "production") globalParaPool.poolHeadcount = pool; // evita vários pools no hot reload

/** Executa uma consulta parametrizada ($1, $2, ...) e devolve as linhas (RNF05). */
export async function consultar<T>(sql: string, parametros: unknown[] = []): Promise<T[]> {
  const resultado = await pool.query(sql, parametros);
  return resultado.rows as T[];
}
