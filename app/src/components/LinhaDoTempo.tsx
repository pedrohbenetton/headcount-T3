import { formatarData, formatarMoeda, formatarPercentual } from "@/lib/formatacao";
import type { Movimentacao } from "@/lib/consultas/ficha";

// RF15: histórico de movimentações, da mais recente para a mais antiga.

const COR: Record<Movimentacao["tipo"], string> = {
  Admissão: "bg-emerald-500",
  Promoção: "bg-indigo-500",
  Transferência: "bg-sky-500",
  Reajuste: "bg-slate-400",
  Desligamento: "bg-rose-500",
};

function cargo(titulo: string | null, nivel: string | null) {
  if (!titulo) return "—";
  return nivel && !titulo.includes(nivel) ? `${titulo} (${nivel})` : titulo;
}

function variacao(ant: number | null, novo: number | null) {
  if (ant === null || novo === null || ant === 0) return null;
  return ((novo - ant) / ant) * 100;
}

function Descricao({ m, motivo }: { m: Movimentacao; motivo: string | null }) {
  const salario = (ant: number | null, novo: number | null) => {
    const v = variacao(ant, novo);
    return (
      <>
        {formatarMoeda(ant)} → {formatarMoeda(novo)}
        {v !== null && <span className="text-slate-500"> ({v >= 0 ? "+" : ""}{formatarPercentual(v)})</span>}
      </>
    );
  };
  switch (m.tipo) {
    case "Admissão":
      return <>Admissão como {cargo(m.cargo_novo, m.nivel_novo)} em {m.departamento_novo} · salário inicial {formatarMoeda(m.salario_novo)}</>;
    case "Promoção":
      return <>{cargo(m.cargo_anterior, m.nivel_anterior)} → {cargo(m.cargo_novo, m.nivel_novo)} · {salario(m.salario_anterior, m.salario_novo)}</>;
    case "Transferência":
      return <>{m.departamento_anterior} → {m.departamento_novo} ({cargo(m.cargo_novo, m.nivel_novo)}) · {salario(m.salario_anterior, m.salario_novo)}</>;
    case "Reajuste":
      return <>Reajuste salarial · {salario(m.salario_anterior, m.salario_novo)}</>;
    case "Desligamento":
      return <>Desligamento{motivo ? ` — ${motivo}` : ""} · último cargo {cargo(m.cargo_anterior, m.nivel_anterior)} em {m.departamento_anterior}</>;
  }
}

export function LinhaDoTempo({ movimentacoes, motivoDesligamento }: { movimentacoes: Movimentacao[]; motivoDesligamento: string | null }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Histórico de movimentações ({movimentacoes.length})
      </h2>
      <ol className="relative space-y-4 border-l border-slate-200 pl-5">
        {movimentacoes.map((m) => (
          <li key={m.id} className="relative">
            <span className={`absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ${COR[m.tipo]}`} />
            <p className="text-xs text-slate-500">
              <time dateTime={m.data}>{formatarData(m.data)}</time> · <span className="font-medium text-slate-700">{m.tipo}</span>
            </p>
            <p className="text-sm"><Descricao m={m} motivo={motivoDesligamento} /></p>
          </li>
        ))}
      </ol>
    </section>
  );
}
