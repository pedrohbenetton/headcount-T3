import "server-only";
import { consultar } from "@/lib/db";
import type { Genero, Nivel, Regime, Status, TipoContrato } from "@/lib/dominios";

// Consultas da Tela 2 — Ficha do colaborador (RF11–RF16).

export interface Colaborador {
  id: number;
  matricula: string;
  nome_completo: string;
  nome_social: string | null;
  cpf: string;
  data_nascimento: string;
  genero: Genero;
  escolaridade: string;
  pcd: boolean;
  email_corporativo: string;
  telefone: string;
  departamento: string;
  departamento_sigla: string;
  centro_custo: string;
  cargo: string;
  nivel: Nivel;
  salario_min: number;
  salario_max: number;
  unidade: string;
  cidade: string;
  uf: string;
  tipo_contrato: TipoContrato;
  regime_trabalho: Regime;
  jornada_semanal_horas: number;
  salario: number;
  data_admissao: string;
  data_desligamento: string | null;
  motivo_desligamento: string | null;
  status: Status;
  gestor_id: number | null;
  gestor_nome: string | null;
  gestor_cargo: string | null;
}

export interface Subordinado {
  id: number;
  nome: string;
  cargo: string;
  nivel: Nivel;
  status: Status;
}

export interface Movimentacao {
  id: number;
  data: string;
  tipo: "Admissão" | "Promoção" | "Transferência" | "Reajuste" | "Desligamento";
  cargo_anterior: string | null;
  nivel_anterior: Nivel | null;
  cargo_novo: string | null;
  nivel_novo: Nivel | null;
  departamento_anterior: string | null;
  departamento_novo: string | null;
  salario_anterior: number | null;
  salario_novo: number | null;
}

export interface Ficha {
  colaborador: Colaborador;
  subordinados: Subordinado[]; // subordinados diretos não desligados
  exSubordinadosDesligados: number;
  movimentacoes: Movimentacao[]; // da mais recente para a mais antiga (RF15)
}

/** Converte o segmento da URL em id válido (inteiro positivo que cabe em int4); senão, null (RF16). */
export function idDaUrl(segmento: string): number | null {
  if (!/^\d{1,9}$/.test(segmento)) return null;
  const id = Number(segmento);
  return id > 0 ? id : null;
}

const nome = (alias: string) => `coalesce(${alias}.nome_social, ${alias}.nome_completo)`;

/** Ficha completa, ou null se o colaborador não existir (RF16). */
export async function buscarFicha(id: number): Promise<Ficha | null> {
  const [colaborador] = await consultar<Colaborador>(
    `SELECT c.id, c.matricula, c.nome_completo, c.nome_social, c.cpf, c.data_nascimento, c.genero, c.escolaridade,
            c.pcd, c.email_corporativo, c.telefone,
            d.nome AS departamento, d.sigla AS departamento_sigla, d.centro_custo,
            k.titulo AS cargo, k.nivel, k.salario_min, k.salario_max,
            u.nome AS unidade, u.cidade, u.uf,
            c.tipo_contrato, c.regime_trabalho, c.jornada_semanal_horas, c.salario,
            c.data_admissao, c.data_desligamento, c.motivo_desligamento, c.status,
            g.id AS gestor_id, ${nome("g")} AS gestor_nome, gk.titulo AS gestor_cargo
     FROM colaboradores c
     JOIN departamentos d ON d.id = c.departamento_id
     JOIN cargos k        ON k.id = c.cargo_id
     JOIN unidades u      ON u.id = c.unidade_id
     LEFT JOIN colaboradores g ON g.id = c.gestor_id
     LEFT JOIN cargos gk       ON gk.id = g.cargo_id
     WHERE c.id = $1`,
    [id],
  );
  if (!colaborador) return null;

  const [subordinados, [{ desligados }], movimentacoes] = await Promise.all([
    consultar<Subordinado>(
      `SELECT s.id, ${nome("s")} AS nome, k.titulo AS cargo, k.nivel, s.status
       FROM colaboradores s JOIN cargos k ON k.id = s.cargo_id
       WHERE s.gestor_id = $1 AND s.status <> 'Desligado'
       ORDER BY f_unaccent(lower(${nome("s")})), s.id`,
      [id],
    ),
    consultar<{ desligados: number }>(
      `SELECT count(*) AS desligados FROM colaboradores WHERE gestor_id = $1 AND status = 'Desligado'`,
      [id],
    ),
    consultar<Movimentacao>(
      `SELECT m.id, m.data, m.tipo,
              ka.titulo AS cargo_anterior, ka.nivel AS nivel_anterior,
              kn.titulo AS cargo_novo, kn.nivel AS nivel_novo,
              da.nome AS departamento_anterior, dn.nome AS departamento_novo,
              m.salario_anterior, m.salario_novo
       FROM movimentacoes m
       LEFT JOIN cargos ka        ON ka.id = m.cargo_anterior_id
       LEFT JOIN cargos kn        ON kn.id = m.cargo_novo_id
       LEFT JOIN departamentos da ON da.id = m.departamento_anterior_id
       LEFT JOIN departamentos dn ON dn.id = m.departamento_novo_id
       WHERE m.colaborador_id = $1
       ORDER BY m.data DESC, m.id DESC`,
      [id],
    ),
  ]);

  return { colaborador, subordinados, exSubordinadosDesligados: desligados, movimentacoes };
}
