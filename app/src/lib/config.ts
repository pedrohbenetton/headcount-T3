/**
 * Data de referência dos cálculos (PROJETO.md, seção 8): DATA_REFERENCIA (AAAA-MM-DD), se definida;
 * senão, a data de hoje. Fixá-la torna idades, tempo de casa e KPIs determinísticos.
 */
export function dataReferencia(): string {
  const env = process.env.DATA_REFERENCIA;
  if (env && /^\d{4}-\d{2}-\d{2}$/.test(env)) return env;
  return new Date().toISOString().slice(0, 10);
}
