import Link from "next/link";
import { connection } from "next/server";
import { consultar } from "@/lib/db";
import { dataReferencia } from "@/lib/config";
import { formatarData } from "@/lib/formatacao";

// Página inicial: atalhos para as telas e uma verificação simples da conexão com o banco.
export default async function Inicio() {
  await connection(); // lê o banco a cada requisição (não pré-renderiza no build)
  const [totais] = await consultar<{ total: number; ativos: number }>(
    `SELECT count(*) AS total, count(*) FILTER (WHERE status <> 'Desligado') AS ativos FROM colaboradores`,
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Quadro de colaboradores</h1>
      <p className="text-slate-600">
        {totais.ativos} colaboradores não desligados de {totais.total} cadastrados · data de referência{" "}
        {formatarData(dataReferencia())}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/colaboradores" className="rounded-lg border border-slate-200 bg-white p-5 hover:border-slate-400">
          <h2 className="font-medium">Colaboradores</h2>
          <p className="text-sm text-slate-600">Lista com busca e filtros; ficha individual.</p>
        </Link>
        <Link href="/kpis" className="rounded-lg border border-slate-200 bg-white p-5 hover:border-slate-400">
          <h2 className="font-medium">Indicadores</h2>
          <p className="text-sm text-slate-600">Headcount, admissões, desligamentos e turnover.</p>
        </Link>
      </div>
    </div>
  );
}
