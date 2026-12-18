import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buscarFicha, idDaUrl } from "@/lib/consultas/ficha";
import { dataReferencia } from "@/lib/config";
import { hrefVoltar } from "@/lib/filtros";
import { idade, tempoDeCasa } from "@/lib/calculos";
import {
  formatarData, formatarDuracao, formatarMoeda, mascararCpf, simNao, valorOuTraco, TRACO,
} from "@/lib/formatacao";
import { BadgeStatus } from "@/components/BadgeStatus";
import { SecaoFicha } from "@/components/SecaoFicha";
import { LinhaDoTempo } from "@/components/LinhaDoTempo";

export const metadata: Metadata = { title: "Ficha do colaborador · Headcount" };

// Tela 2 — Ficha do colaborador (RF11–RF17).
export default async function PaginaFicha({ params, searchParams }: PageProps<"/colaboradores/[id]">) {
  const { id: segmento } = await params;
  const { voltar } = await searchParams;

  const id = idDaUrl(segmento);
  const ficha = id === null ? null : await buscarFicha(id);
  if (!ficha) notFound(); // RF16: HTTP 404 (cacheComponents desligado, ver next.config.ts)

  const { colaborador: c, subordinados, exSubordinadosDesligados, movimentacoes } = ficha;
  const ref = dataReferencia();

  // RF17: o link de volta reconstrói a lista; os links para outras fichas preservam o mesmo "voltar".
  const linkLista = hrefVoltar(voltar);
  const qsVoltar = linkLista.split("?")[1];
  const hrefFicha = (outro: number) =>
    qsVoltar ? `/colaboradores/${outro}?voltar=${encodeURIComponent(qsVoltar)}` : `/colaboradores/${outro}`;

  const nomeExibido = c.nome_social ?? c.nome_completo;
  const fimVinculo = c.data_desligamento ?? ref;

  return (
    <div className="space-y-5">
      <Link href={linkLista} className="text-sm text-slate-600 hover:text-slate-900">← Voltar para a lista</Link>

      <header className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white p-5">
        <div>
          <h1 className="text-2xl font-semibold">{nomeExibido}</h1>
          <p className="text-slate-600">{c.cargo} · {c.departamento}</p>
          <p className="mt-1 font-mono text-xs text-slate-500">Matrícula {c.matricula}</p>
        </div>
        <BadgeStatus status={c.status} />
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        <SecaoFicha titulo="Dados pessoais" campos={[
          { rotulo: "Nome completo (registro)", valor: c.nome_completo },
          { rotulo: "Nome social", valor: valorOuTraco(c.nome_social) },
          { rotulo: "CPF", valor: <span className="font-mono">{mascararCpf(c.cpf)}</span> },
          { rotulo: "Data de nascimento", valor: formatarData(c.data_nascimento) },
          { rotulo: "Idade", valor: `${idade(c.data_nascimento, ref)} anos` },
          { rotulo: "Gênero", valor: c.genero },
          { rotulo: "Escolaridade", valor: c.escolaridade },
          { rotulo: "Pessoa com deficiência (PcD)", valor: simNao(c.pcd) },
        ]} />

        <div className="space-y-5">
          <SecaoFicha titulo="Contato" campos={[
            { rotulo: "E-mail corporativo", valor: c.email_corporativo },
            { rotulo: "Telefone", valor: c.telefone },
          ]} />
          <SecaoFicha titulo="Remuneração" campos={[
            { rotulo: "Salário mensal", valor: formatarMoeda(c.salario) },
            { rotulo: "Faixa salarial do cargo", valor: `${formatarMoeda(c.salario_min)} a ${formatarMoeda(c.salario_max)}` },
          ]} />
        </div>

        <SecaoFicha titulo="Dados contratuais" campos={[
          { rotulo: "Matrícula", valor: <span className="font-mono">{c.matricula}</span> },
          { rotulo: "Status", valor: <BadgeStatus status={c.status} /> },
          { rotulo: "Tipo de contrato", valor: c.tipo_contrato },
          { rotulo: "Regime de trabalho", valor: c.regime_trabalho },
          { rotulo: "Jornada semanal", valor: `${c.jornada_semanal_horas} horas` },
          { rotulo: "Data de admissão", valor: formatarData(c.data_admissao) },
          {
            rotulo: c.data_desligamento ? "Tempo de casa (até o desligamento)" : "Tempo de casa",
            valor: formatarDuracao(tempoDeCasa(c.data_admissao, c.data_desligamento, fimVinculo)),
          },
          { rotulo: "Data de desligamento", valor: formatarData(c.data_desligamento) },
          { rotulo: "Motivo do desligamento", valor: valorOuTraco(c.motivo_desligamento) },
        ]} />

        <SecaoFicha titulo="Organização" campos={[
          { rotulo: "Departamento", valor: `${c.departamento} (${c.departamento_sigla})` },
          { rotulo: "Centro de custo", valor: c.centro_custo },
          { rotulo: "Cargo", valor: c.cargo },
          { rotulo: "Nível", valor: c.nivel },
          { rotulo: "Unidade", valor: `${c.unidade} — ${c.cidade}/${c.uf}` },
          {
            rotulo: "Gestor imediato",
            valor: c.gestor_id ? (
              <Link href={hrefFicha(c.gestor_id)} className="text-indigo-700 hover:underline">
                {c.gestor_nome}
                <span className="block text-xs text-slate-500">{c.gestor_cargo}</span>
              </Link>
            ) : TRACO,
          },
        ]}>
          <div className="mt-4">
            <h3 className="text-xs text-slate-500">Subordinados diretos ({subordinados.length})</h3>
            {subordinados.length === 0 ? (
              <p className="text-sm">{TRACO}</p>
            ) : (
              <ul className="mt-1 max-h-64 space-y-1 overflow-y-auto pr-1 text-sm">
                {subordinados.map((s) => (
                  <li key={s.id}>
                    <Link href={hrefFicha(s.id)} className="text-indigo-700 hover:underline">{s.nome}</Link>
                    <span className="text-xs text-slate-500"> · {s.cargo}{s.status !== "Ativo" ? ` · ${s.status}` : ""}</span>
                  </li>
                ))}
              </ul>
            )}
            {exSubordinadosDesligados > 0 && (
              <p className="mt-1 text-xs text-slate-500">
                + {exSubordinadosDesligados} ex-subordinado(s) já desligado(s), não listado(s).
              </p>
            )}
          </div>
        </SecaoFicha>
      </div>

      <LinhaDoTempo movimentacoes={movimentacoes} motivoDesligamento={c.motivo_desligamento} />
    </div>
  );
}
