import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { listarColaboradores, opcoesDeFiltro } from "@/lib/consultas/colaboradores";
import { hrefLimpar, hrefLista, lerFiltros, paraQueryString, temFiltrosAtivos } from "@/lib/filtros";
import { PainelFiltros } from "@/components/PainelFiltros";
import { FiltrosAtivos } from "@/components/FiltrosAtivos";
import { TabelaColaboradores } from "@/components/TabelaColaboradores";
import { Paginacao } from "@/components/Paginacao";

export const metadata: Metadata = { title: "Colaboradores · Headcount" };

// Tela 1 — Lista de colaboradores (RF01–RF10). O estado vem todo da URL (RF07).
export default async function PaginaColaboradores({ searchParams }: PageProps<"/colaboradores">) {
  const brutos = await searchParams;
  const filtros = lerFiltros(brutos);

  // RF07: o formulário GET envia campos vazios (q=&admissao_de=...) e valores inválidos podem vir na URL.
  // Redireciona para a forma canônica, para que a URL copiada seja sempre limpa e equivalente.
  const qsRecebida = new URLSearchParams(
    Object.entries(brutos).flatMap(([k, v]) => (Array.isArray(v) ? v : v === undefined ? [] : [v]).map((x) => [k, x])),
  ).toString();
  const qsCanonica = paraQueryString(filtros);
  if (qsRecebida !== qsCanonica) redirect(hrefLista(filtros));

  const [resultado, opcoes] = await Promise.all([listarColaboradores(filtros), opcoesDeFiltro()]);

  // RF06: página fora do intervalo → redireciona para a última página válida (a URL continua fiel ao que é exibido).
  if (filtros.pagina !== resultado.pagina) redirect(hrefLista(filtros, { pagina: resultado.pagina }));

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
      <aside>
        <PainelFiltros filtros={filtros} opcoes={opcoes} />
      </aside>

      <section className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-semibold">Colaboradores</h1>
          <p className="text-sm text-slate-600">
            {resultado.total} {resultado.total === 1 ? "colaborador encontrado" : "colaboradores encontrados"}
            {filtros.status.length === 0 && " (desligados ocultos)"}
          </p>
        </div>

        <FiltrosAtivos filtros={filtros} opcoes={opcoes} />

        {resultado.total === 0 ? (
          // RF09: estado vazio com atalho para limpar os filtros
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="font-medium">Nenhum colaborador atende aos filtros selecionados.</p>
            {temFiltrosAtivos(filtros) && (
              <Link href={hrefLimpar(filtros)} className="mt-3 inline-block text-sm text-slate-700 underline">
                Limpar filtros
              </Link>
            )}
          </div>
        ) : (
          <>
            <TabelaColaboradores linhas={resultado.linhas} filtros={filtros} />
            <Paginacao filtros={filtros} pagina={resultado.pagina} totalPaginas={resultado.totalPaginas} total={resultado.total} />
          </>
        )}
      </section>
    </div>
  );
}
