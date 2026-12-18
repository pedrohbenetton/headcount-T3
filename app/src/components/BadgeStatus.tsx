import type { Status } from "@/lib/dominios";

const CORES: Record<Status, string> = {
  Ativo: "bg-emerald-100 text-emerald-800",
  Férias: "bg-sky-100 text-sky-800",
  Afastado: "bg-amber-100 text-amber-800",
  Desligado: "bg-slate-200 text-slate-700",
};

export function BadgeStatus({ status }: { status: Status }) {
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${CORES[status]}`}>{status}</span>;
}
