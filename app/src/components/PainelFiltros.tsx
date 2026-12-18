import Link from "next/link";
import { GENEROS, NIVEIS, REGIMES, STATUS, TIPOS_CONTRATO } from "@/lib/dominios";
import { FILTROS_PADRAO, TAMANHOS_PAGINA, hrefLimpar, type FiltrosLista } from "@/lib/filtros";
import type { OpcoesFiltro } from "@/lib/consultas/colaboradores";

// Formulário GET: ao enviar, o navegador monta a URL com os filtros (RF07), e a página é renderizada
// no servidor com a nova consulta. Não há estado de filtros no cliente. Enviar volta à página 1.

interface Opcao {
  valor: string | number;
  rotulo: string;
}

function GrupoCheckbox({ titulo, nome, opcoes, marcados, ajuda }: {
  titulo: string;
  nome: string;
  opcoes: Opcao[];
  marcados: (string | number)[];
  ajuda?: string;
}) {
  const qtd = marcados.length;
  return (
    <details className="group border-b border-slate-200 py-2" open={qtd > 0}>
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
        <span>{titulo}</span>
        {qtd > 0 && <span className="rounded-full bg-slate-800 px-2 text-xs text-white">{qtd}</span>}
      </summary>
      {ajuda && <p className="mt-1 text-xs text-slate-500">{ajuda}</p>}
      <div className="mt-2 max-h-48 space-y-1 overflow-y-auto pr-1">
        {opcoes.map((o) => (
          <label key={String(o.valor)} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name={nome} value={o.valor} defaultChecked={marcados.includes(o.valor)} />
            <span>{o.rotulo}</span>
          </label>
        ))}
      </div>
    </details>
  );
}

const deLista = (l: readonly string[]): Opcao[] => l.map((v) => ({ valor: v, rotulo: v }));

export function PainelFiltros({ filtros, opcoes }: { filtros: FiltrosLista; opcoes: OpcoesFiltro }) {
  return (
    <form method="get" action="/colaboradores" className="space-y-3" id="form-filtros">
      {/* Mantém a ordenação atual ao aplicar filtros */}
      {filtros.ordem !== FILTROS_PADRAO.ordem && <input type="hidden" name="ordem" value={filtros.ordem} />}
      {filtros.direcao !== FILTROS_PADRAO.direcao && <input type="hidden" name="dir" value={filtros.direcao} />}

      <div>
        <label htmlFor="busca" className="text-sm font-medium">Buscar</label>
        <input
          id="busca"
          name="q"
          type="search"
          defaultValue={filtros.busca}
          maxLength={100}
          placeholder="Nome, matrícula ou e-mail"
          className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
        />
      </div>

      <div>
        <GrupoCheckbox titulo="Status" nome="status" opcoes={deLista(STATUS)} marcados={filtros.status}
          ajuda="Sem seleção: todos, exceto desligados." />
        <GrupoCheckbox titulo="Departamento" nome="departamento"
          opcoes={opcoes.departamentos.map((d) => ({ valor: d.id, rotulo: d.nome }))} marcados={filtros.departamento} />
        <GrupoCheckbox titulo="Cargo" nome="cargo" opcoes={deLista(opcoes.cargos)} marcados={filtros.cargo} />
        <GrupoCheckbox titulo="Nível" nome="nivel" opcoes={deLista(NIVEIS)} marcados={filtros.nivel} />
        <GrupoCheckbox titulo="Unidade" nome="unidade"
          opcoes={opcoes.unidades.map((u) => ({ valor: u.id, rotulo: `${u.nome} (${u.uf})` }))} marcados={filtros.unidade} />
        <GrupoCheckbox titulo="UF" nome="uf" opcoes={deLista(opcoes.ufs)} marcados={filtros.uf} />
        <GrupoCheckbox titulo="Gestor" nome="gestor"
          opcoes={opcoes.gestores.map((g) => ({ valor: g.id, rotulo: g.nome }))} marcados={filtros.gestor} />
        <GrupoCheckbox titulo="Tipo de contrato" nome="contrato" opcoes={deLista(TIPOS_CONTRATO)} marcados={filtros.contrato} />
        <GrupoCheckbox titulo="Regime de trabalho" nome="regime" opcoes={deLista(REGIMES)} marcados={filtros.regime} />
        <GrupoCheckbox titulo="Gênero" nome="genero" opcoes={deLista(GENEROS)} marcados={filtros.genero} />

        <details className="border-b border-slate-200 py-2" open={!!(filtros.admissaoDe || filtros.admissaoAte)}>
          <summary className="cursor-pointer list-none text-sm font-medium">Data de admissão</summary>
          <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
            <label>
              De
              <input type="date" name="admissao_de" defaultValue={filtros.admissaoDe ?? ""}
                className="mt-1 w-full rounded border border-slate-300 px-1 py-1" />
            </label>
            <label>
              Até
              <input type="date" name="admissao_ate" defaultValue={filtros.admissaoAte ?? ""}
                className="mt-1 w-full rounded border border-slate-300 px-1 py-1" />
            </label>
          </div>
        </details>
      </div>

      <div>
        <label htmlFor="por_pagina" className="text-sm font-medium">Linhas por página</label>
        <select id="por_pagina" name="por_pagina" defaultValue={filtros.porPagina}
          className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm">
          {TAMANHOS_PAGINA.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      <div className="flex gap-2">
        <button type="submit" className="flex-1 rounded bg-slate-800 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700">
          Aplicar filtros
        </button>
        <Link href={hrefLimpar(filtros)} className="rounded border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100">
          Limpar filtros
        </Link>
      </div>
    </form>
  );
}
