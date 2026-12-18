import Link from "next/link";
import { hrefLista, type FiltrosLista } from "@/lib/filtros";

// RF06: navegação entre páginas. Mostra a primeira, a última e as vizinhas da página atual.
export function Paginacao({ filtros, pagina, totalPaginas, total }: {
  filtros: FiltrosLista;
  pagina: number;
  totalPaginas: number;
  total: number;
}) {
  if (total === 0) return null;
  const inicio = (pagina - 1) * filtros.porPagina + 1;
  const fim = Math.min(pagina * filtros.porPagina, total);

  const paginas = [...new Set([1, pagina - 1, pagina, pagina + 1, totalPaginas])]
    .filter((n) => n >= 1 && n <= totalPaginas)
    .sort((a, b) => a - b);

  const base = "rounded border px-2.5 py-1 text-sm";
  return (
    <nav className="flex flex-wrap items-center justify-between gap-2" aria-label="Paginação">
      <span className="text-sm text-slate-600">
        {inicio}–{fim} de {total}
      </span>
      <div className="flex items-center gap-1">
        {pagina > 1 ? (
          <Link href={hrefLista(filtros, { pagina: pagina - 1 })} className={`${base} border-slate-300 hover:bg-slate-100`}>
            ‹ Anterior
          </Link>
        ) : (
          <span className={`${base} border-slate-200 text-slate-300`}>‹ Anterior</span>
        )}
        {paginas.map((n, i) => (
          <span key={n} className="flex items-center gap-1">
            {i > 0 && n - paginas[i - 1] > 1 && <span className="px-1 text-slate-400">…</span>}
            {n === pagina ? (
              <span aria-current="page" className={`${base} border-slate-800 bg-slate-800 text-white`}>{n}</span>
            ) : (
              <Link href={hrefLista(filtros, { pagina: n })} className={`${base} border-slate-300 hover:bg-slate-100`}>{n}</Link>
            )}
          </span>
        ))}
        {pagina < totalPaginas ? (
          <Link href={hrefLista(filtros, { pagina: pagina + 1 })} className={`${base} border-slate-300 hover:bg-slate-100`}>
            Próxima ›
          </Link>
        ) : (
          <span className={`${base} border-slate-200 text-slate-300`}>Próxima ›</span>
        )}
      </div>
    </nav>
  );
}
