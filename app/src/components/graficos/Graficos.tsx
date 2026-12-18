"use client";

// Gráficos do painel (RF20), com Recharts. Seguem as especificações de visualização adotadas:
// barras <= 24px com ponta arredondada (4px) e base reta; linha de 2px; grade e eixos discretos;
// textos nas cores de texto (nunca na cor da série); tooltip em todos os gráficos.

import {
  Bar, BarChart, CartesianGrid, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { marcasLimpas } from "@/lib/escalas";

// Paleta de referência (slots categóricos 1 e 2, já validados para daltonismo) e tinta do gráfico.
const COR = {
  serie1: "#257de0",
  serie2: "#f47230",
  texto: "#191919",
  textoSecundario: "#666666",
  grade: "#e7e7e7",
  eixo: "#c2c2c2",
};

const eixoProps = {
  stroke: COR.eixo,
  tick: { fill: COR.textoSecundario, fontSize: 12 },
  tickLine: false,
};

const numero = (v: unknown) => Number(v).toLocaleString("pt-BR");


function CaixaTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
      <p className="mb-1 font-medium text-slate-900">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-slate-700">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <span className="font-medium tabular-nums">{numero(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

/** (a) Evolução mensal do headcount: série única, sem legenda; valor só no último ponto. */
export function GraficoHeadcount({ dados }: { dados: { rotulo: string; headcount: number }[] }) {
  const ultimo = dados.length - 1;
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={dados} margin={{ top: 20, right: 36, bottom: 0, left: 0 }}>
        <CartesianGrid stroke={COR.grade} vertical={false} />
        <XAxis dataKey="rotulo" {...eixoProps} interval="preserveStartEnd" minTickGap={16} />
        <YAxis {...eixoProps} width={44} allowDecimals={false} tickFormatter={numero} domain={["auto", "auto"]} />
        <Tooltip content={<CaixaTooltip />} cursor={{ stroke: COR.eixo }} />
        <Line
          type="monotone" dataKey="headcount" name="Headcount" stroke={COR.serie1} strokeWidth={2}
          strokeLinecap="round" strokeLinejoin="round" isAnimationActive={false}
          dot={false} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }}
        >
          <LabelList
            dataKey="headcount"
            content={({ x, y, value, index }) =>
              index === ultimo ? (
                <text x={Number(x)} y={Number(y) - 10} textAnchor="middle" fontSize={12} fontWeight={600} fill={COR.texto}>
                  {numero(value)}
                </text>
              ) : null
            }
          />
        </Line>
      </LineChart>
    </ResponsiveContainer>
  );
}

/** (b) Admissões × desligamentos por mês: colunas agrupadas, 2 séries, com legenda. */
export function GraficoAdmissoesDesligamentos({ dados }: { dados: { rotulo: string; admissoes: number; desligamentos: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={dados} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2} barCategoryGap="25%">
        <CartesianGrid stroke={COR.grade} vertical={false} />
        <XAxis dataKey="rotulo" {...eixoProps} interval="preserveStartEnd" minTickGap={16} />
        <YAxis {...eixoProps} width={36} tickFormatter={numero}
          ticks={marcasLimpas(Math.max(...dados.map((d) => Math.max(d.admissoes, d.desligamentos))))}
          domain={[0, (max: number) => marcasLimpas(max).at(-1)!]} />
        <Tooltip content={<CaixaTooltip />} cursor={{ fill: "rgba(11,11,11,0.04)" }} />
        <Legend
          verticalAlign="top" align="right" iconType="circle" iconSize={8} height={28}
          formatter={(v) => <span style={{ color: COR.textoSecundario, fontSize: 12 }}>{v}</span>}
        />
        <Bar dataKey="admissoes" name="Admissões" fill={COR.serie1} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        <Bar dataKey="desligamentos" name="Desligamentos" fill={COR.serie2} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** (c)–(h) Distribuição: barras horizontais de um só tom, valor na ponta, na ordem recebida. */
export function GraficoDistribuicao({ dados, nomeSerie }: { dados: { rotulo: string; valor: number }[]; nomeSerie: string }) {
  const altura = Math.max(120, dados.length * 34 + 16);
  // largura do eixo pelo rótulo mais longo (~7,5px por caractere a 12px), para não cortar nem quebrar
  const larguraRotulo = Math.min(200, Math.max(80, ...dados.map((d) => Math.ceil(d.rotulo.length * 7.5) + 12)));
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <BarChart data={dados} layout="vertical" margin={{ top: 4, right: 40, bottom: 4, left: 0 }} barCategoryGap={6}>
        <CartesianGrid stroke={COR.grade} horizontal={false} />
        <XAxis type="number" {...eixoProps} tickFormatter={numero}
          ticks={marcasLimpas(Math.max(...dados.map((d) => d.valor)))} domain={[0, (max: number) => marcasLimpas(max).at(-1)!]} />
        <YAxis type="category" dataKey="rotulo" {...eixoProps} width={larguraRotulo} interval={0}
          tick={{ fill: COR.texto, fontSize: 12 }} />
        <Tooltip content={<CaixaTooltip />} cursor={{ fill: "rgba(11,11,11,0.04)" }} />
        <Bar dataKey="valor" name={nomeSerie} fill={COR.serie1} maxBarSize={24} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          <LabelList dataKey="valor" position="right" fill={COR.texto} fontSize={12} formatter={numero} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
