import Link from "next/link";
import { formatarData } from "@/lib/formatacao";
import { hrefLimpar, hrefLista, temFiltrosAtivos, type FiltrosLista } from "@/lib/filtros";
import type { OpcoesFiltro } from "@/lib/consultas/colaboradores";

// RF08: mostra cada filtro ativo como uma etiqueta removível, mais o atalho "Limpar filtros".

interface Etiqueta {
  rotulo: string;
  href: string;
}

export function FiltrosAtivos({ filtros: f, opcoes }: { filtros: FiltrosLista; opcoes: OpcoesFiltro }) {
  if (!temFiltrosAtivos(f)) return null;

  const nomeDepto = new Map(opcoes.departamentos.map((d) => [d.id, d.nome]));
  const nomeUnidade = new Map(opcoes.unidades.map((u) => [u.id, u.nome]));
  const nomeGestor = new Map(opcoes.gestores.map((g) => [g.id, g.nome]));

  const etiquetas: Etiqueta[] = [];
  function remover<K extends keyof FiltrosLista>(campo: K, valor: unknown, rotulo: string) {
    const atual = f[campo] as unknown[];
    etiquetas.push({ rotulo, href: hrefLista(f, { [campo]: atual.filter((v) => v !== valor), pagina: 1 }) });
  }

  if (f.busca) etiquetas.push({ rotulo: `Busca: “${f.busca}”`, href: hrefLista(f, { busca: "", pagina: 1 }) });
  f.status.forEach((v) => remover("status", v, `Status: ${v}`));
  f.departamento.forEach((v) => remover("departamento", v, `Departamento: ${nomeDepto.get(v) ?? v}`));
  f.cargo.forEach((v) => remover("cargo", v, `Cargo: ${v}`));
  f.nivel.forEach((v) => remover("nivel", v, `Nível: ${v}`));
  f.unidade.forEach((v) => remover("unidade", v, `Unidade: ${nomeUnidade.get(v) ?? v}`));
  f.uf.forEach((v) => remover("uf", v, `UF: ${v}`));
  f.gestor.forEach((v) => remover("gestor", v, `Gestor: ${nomeGestor.get(v) ?? v}`));
  f.contrato.forEach((v) => remover("contrato", v, `Contrato: ${v}`));
  f.regime.forEach((v) => remover("regime", v, `Regime: ${v}`));
  f.genero.forEach((v) => remover("genero", v, `Gênero: ${v}`));
  if (f.admissaoDe)
    etiquetas.push({ rotulo: `Admissão a partir de ${formatarData(f.admissaoDe)}`, href: hrefLista(f, { admissaoDe: null, pagina: 1 }) });
  if (f.admissaoAte)
    etiquetas.push({ rotulo: `Admissão até ${formatarData(f.admissaoAte)}`, href: hrefLista(f, { admissaoAte: null, pagina: 1 }) });

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Filtros ativos">
      {etiquetas.map((e) => (
        <Link key={e.rotulo} href={e.href} title="Remover filtro"
          className="rounded-full border border-slate-300 bg-white px-3 py-0.5 text-xs hover:border-slate-500">
          {e.rotulo} <span aria-hidden>×</span>
        </Link>
      ))}
      <Link href={hrefLimpar(f)} className="text-xs text-slate-600 underline">Limpar filtros</Link>
    </div>
  );
}
