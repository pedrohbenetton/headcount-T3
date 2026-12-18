import type { ReactNode } from "react";

// Uma seção da ficha (RF11): título + lista de rótulo/valor.
export interface Campo {
  rotulo: string;
  valor: ReactNode;
}

export function SecaoFicha({ titulo, campos, children }: { titulo: string; campos: Campo[]; children?: ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{titulo}</h2>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {campos.map((c) => (
          <div key={c.rotulo} className="min-w-0">
            <dt className="text-xs text-slate-500">{c.rotulo}</dt>
            <dd className="text-sm [overflow-wrap:anywhere]">{c.valor}</dd>
          </div>
        ))}
      </dl>
      {children}
    </section>
  );
}
