import Link from "next/link";
import { BadgeStatus } from "./BadgeStatus";
import { formatarData } from "@/lib/formatacao";
import { hrefOrdenacao, paraQueryString, type ColunaOrdenacao, type FiltrosLista } from "@/lib/filtros";
import type { LinhaColaborador } from "@/lib/consultas/colaboradores";

const COLUNAS: { chave: ColunaOrdenacao; titulo: string }[] = [
  { chave: "matricula", titulo: "Matrícula" },
  { chave: "nome", titulo: "Nome" },
  { chave: "cargo", titulo: "Cargo" },
  { chave: "departamento", titulo: "Departamento" },
  { chave: "unidade", titulo: "Unidade" },
  { chave: "contrato", titulo: "Contrato" },
  { chave: "status", titulo: "Status" },
  { chave: "admissao", titulo: "Admissão" },
];

export function TabelaColaboradores({ linhas, filtros }: { linhas: LinhaColaborador[]; filtros: FiltrosLista }) {
  // RF17: a ficha recebe a URL da lista para o link "Voltar" restaurar os mesmos filtros.
  const qsLista = paraQueryString(filtros);
  const hrefFicha = (id: number) =>
    qsLista ? `/colaboradores/${id}?voltar=${encodeURIComponent(qsLista)}` : `/colaboradores/${id}`;

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            {COLUNAS.map((c) => {
              const ativa = filtros.ordem === c.chave;
              const seta = ativa ? (filtros.direcao === "asc" ? "▲" : "▼") : "";
              return (
                <th key={c.chave} className="whitespace-nowrap px-3 py-2 font-medium"
                  aria-sort={ativa ? (filtros.direcao === "asc" ? "ascending" : "descending") : undefined}>
                  <Link href={hrefOrdenacao(filtros, c.chave)} className="hover:text-slate-900">
                    {c.titulo} <span className="text-[10px]">{seta}</span>
                  </Link>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            // RF10: a linha inteira é clicável (o link do nome se estende sobre a linha).
            <tr key={l.id} className="relative border-b border-slate-100 last:border-0 hover:bg-slate-50">
              <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-slate-600">{l.matricula}</td>
              <td className="px-3 py-2">
                <Link href={hrefFicha(l.id)} className="font-medium after:absolute after:inset-0">
                  {l.nome_social ?? l.nome_completo}
                </Link>
              </td>
              <td className="px-3 py-2">
                {l.cargo}
                <span className="block text-xs text-slate-500">{l.nivel}</span>
              </td>
              <td className="px-3 py-2">{l.departamento}</td>
              <td className="whitespace-nowrap px-3 py-2">{l.unidade} <span className="text-xs text-slate-500">{l.uf}</span></td>
              <td className="whitespace-nowrap px-3 py-2">{l.tipo_contrato}</td>
              <td className="whitespace-nowrap px-3 py-2"><BadgeStatus status={l.status} /></td>
              <td className="whitespace-nowrap px-3 py-2 tabular-nums">{formatarData(l.data_admissao)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
