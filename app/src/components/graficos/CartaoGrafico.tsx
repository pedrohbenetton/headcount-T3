import type { ReactNode } from "react";

// Moldura de cada gráfico: título, subtítulo, estado vazio (RF20) e a tabela com os dados (acessibilidade).
export function CartaoGrafico({ titulo, subtitulo, vazio, tabela, children }: {
  titulo: string;
  subtitulo?: string;
  vazio: boolean;
  tabela: { colunas: string[]; linhas: (string | number)[][] };
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="font-medium">{titulo}</h2>
      {subtitulo && <p className="text-xs text-slate-500">{subtitulo}</p>}
      <div className="mt-3">
        {vazio ? (
          <p className="flex h-28 items-center justify-center rounded border border-dashed border-slate-200 text-sm text-slate-500">
            Sem dados para o período e os filtros selecionados.
          </p>
        ) : (
          children
        )}
      </div>
      {!vazio && (
        <details className="mt-2 text-xs">
          <summary className="cursor-pointer text-slate-500 hover:text-slate-800">Ver dados em tabela</summary>
          <table className="mt-2 w-full">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                {tabela.colunas.map((c, i) => (
                  <th key={c} className={`py-1 font-medium ${i > 0 ? "text-right" : ""}`}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tabela.linhas.map((l) => (
                <tr key={String(l[0])} className="border-b border-slate-100 last:border-0">
                  {l.map((v, i) => (
                    <td key={i} className={`py-1 ${i > 0 ? "text-right tabular-nums" : ""}`}>
                      {typeof v === "number" ? v.toLocaleString("pt-BR") : v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}
