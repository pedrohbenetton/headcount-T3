import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { dataReferencia } from "@/lib/config";
import { calcularKpis } from "@/lib/consultas/kpis";
import { opcoesDeFiltro } from "@/lib/consultas/colaboradores";
import { lerFiltrosKpi, paraQueryStringKpi, rotuloMes, type Fatia } from "@/lib/kpis";
import { formatarData, formatarDuracao, formatarMoeda, formatarPercentual } from "@/lib/formatacao";
import { CartaoGrafico } from "@/components/graficos/CartaoGrafico";
import { GraficoAdmissoesDesligamentos, GraficoDistribuicao, GraficoHeadcount } from "@/components/graficos/Graficos";

export const metadata: Metadata = { title: "Indicadores · Headcount" };

function Cartao({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs text-slate-500">{rotulo}</p>
      <p className="mt-1 text-2xl font-semibold">{valor}</p>
      {detalhe && <p className="mt-0.5 text-xs text-slate-500">{detalhe}</p>}
    </div>
  );
}

const tabelaFatias = (titulo: string, f: Fatia[]) => ({ colunas: [titulo, "Pessoas"], linhas: f.map((x) => [x.rotulo, x.valor]) });

// Tela 3 — Painel de KPIs (RF18–RF20). O estado vem da URL, como na lista.
export default async function PaginaKpis({ searchParams }: PageProps<"/kpis">) {
  const ref = dataReferencia();
  const brutos = await searchParams;
  const filtros = lerFiltrosKpi(brutos, ref);

  // URL canônica (sem campos vazios ou valores inválidos)
  const qsRecebida = new URLSearchParams(
    Object.entries(brutos).flatMap(([k, v]) => (Array.isArray(v) ? v : v === undefined ? [] : [v]).map((x) => [k, x])),
  ).toString();
  const qsCanonica = paraQueryStringKpi(filtros, ref);
  if (qsRecebida !== qsCanonica) redirect(qsCanonica ? `/kpis?${qsCanonica}` : "/kpis");

  const [{ painel, inicio, fim }, opcoes] = await Promise.all([calcularKpis(filtros, ref), opcoesDeFiltro()]);
  const { cartoes: c, serie, distribuicoes: d } = painel;
  const tempoMedio = c.tempoMedioCasaMeses === null ? null : Math.round(c.tempoMedioCasaMeses);
  const semAtivos = c.headcount === 0;
  const serieRotulada = serie.map((p) => ({ ...p, rotulo: rotuloMes(p.mes) }));

  const nomeDepto = opcoes.departamentos.find((x) => x.id === filtros.departamento)?.nome;
  const nomeUnidade = opcoes.unidades.find((x) => x.id === filtros.unidade)?.nome;
  const recorte = [nomeDepto, nomeUnidade].filter(Boolean).join(" · ") || "Toda a empresa";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Indicadores de headcount</h1>
        <p className="text-sm text-slate-600">
          {recorte} · período de {formatarData(inicio)} a {formatarData(fim)}
        </p>
      </div>

      {/* RF18: filtros globais, numa linha acima dos gráficos (formulário GET → URL) */}
      <form method="get" action="/kpis" className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-slate-500">De (mês)</span>
          <input type="month" name="de" defaultValue={filtros.de} max={filtros.ate} className="rounded border border-slate-300 px-2 py-1" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-slate-500">Até (mês)</span>
          <input type="month" name="ate" defaultValue={filtros.ate} max={ref.slice(0, 7)} className="rounded border border-slate-300 px-2 py-1" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-slate-500">Departamento</span>
          <select name="departamento" defaultValue={filtros.departamento ?? ""} className="rounded border border-slate-300 px-2 py-1">
            <option value="">Todos</option>
            {opcoes.departamentos.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-slate-500">Unidade</span>
          <select name="unidade" defaultValue={filtros.unidade ?? ""} className="rounded border border-slate-300 px-2 py-1">
            <option value="">Todas</option>
            {opcoes.unidades.map((o) => <option key={o.id} value={o.id}>{o.nome} ({o.uf})</option>)}
          </select>
        </label>
        <button type="submit" className="rounded bg-slate-800 px-3 py-1.5 font-medium text-white hover:bg-slate-700">Aplicar</button>
        <Link href="/kpis" className="rounded border border-slate-300 px-3 py-1.5 hover:bg-slate-100">Últimos 12 meses, toda a empresa</Link>
      </form>

      {/* RF19: cartões */}
      <div className="grid gap-3 sm:grid-cols-3 2xl:grid-cols-6">
        <Cartao rotulo="Headcount ativo" valor={c.headcount.toLocaleString("pt-BR")} detalhe={`em ${formatarData(fim)}`} />
        <Cartao rotulo="Admissões" valor={c.admissoes.toLocaleString("pt-BR")} detalhe="no período" />
        <Cartao rotulo="Desligamentos" valor={c.desligamentos.toLocaleString("pt-BR")} detalhe="no período" />
        <Cartao rotulo="Turnover" valor={formatarPercentual(c.turnover)}
          detalhe={`headcount médio ${c.headcountMedio.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}`} />
        <Cartao rotulo="Tempo médio de casa" valor={tempoMedio === null ? "—" : formatarDuracao({ anos: Math.floor(tempoMedio / 12), meses: tempoMedio % 12 })}
          detalhe="dos ativos" />
        <Cartao rotulo="Salário médio" valor={formatarMoeda(c.salarioMedio)} detalhe="dos ativos" />
      </div>

      {/* RF20: gráficos */}
      <div className="grid gap-4 lg:grid-cols-2">
        <CartaoGrafico titulo="Evolução do headcount" subtitulo="Pessoas no fim de cada mês" vazio={serie.every((p) => p.headcount === 0)}
          tabela={{ colunas: ["Mês", "Headcount"], linhas: serieRotulada.map((p) => [p.rotulo, p.headcount]) }}>
          <GraficoHeadcount dados={serieRotulada} />
        </CartaoGrafico>
        <CartaoGrafico titulo="Admissões e desligamentos" subtitulo="Por mês" vazio={c.admissoes + c.desligamentos === 0}
          tabela={{ colunas: ["Mês", "Admissões", "Desligamentos"], linhas: serieRotulada.map((p) => [p.rotulo, p.admissoes, p.desligamentos]) }}>
          <GraficoAdmissoesDesligamentos dados={serieRotulada} />
        </CartaoGrafico>

        {([
          ["Headcount por departamento", "Departamento", d.departamento],
          ["Tipo de contrato", "Contrato", d.contrato],
          ["Regime de trabalho", "Regime", d.regime],
          ["Gênero", "Gênero", d.genero],
          ["Faixa etária", "Faixa", d.faixaEtaria],
          ["Tempo de casa", "Faixa", d.tempoDeCasa],
        ] as const).map(([titulo, coluna, fatias]) => (
          <CartaoGrafico key={titulo} titulo={titulo} subtitulo={`Headcount ativo em ${formatarData(fim)}`} vazio={semAtivos}
            tabela={tabelaFatias(coluna, fatias)}>
            <GraficoDistribuicao dados={fatias} nomeSerie="Pessoas" />
          </CartaoGrafico>
        ))}
      </div>

      <p className="text-xs text-slate-500">
        Turnover = ((admissões + desligamentos) ÷ 2) ÷ headcount médio dos fins de mês × 100. Os recortes por departamento e
        unidade usam o departamento e a unidade atuais (ou os últimos, para desligados). Salário médio usa o salário atual (ou o último).
      </p>
    </div>
  );
}
