// Valores dos ENUMs do banco (db/init/01_schema.sql), na mesma ordem.
// Usados para validar a URL (filtros) e montar as opções da tela.
// Um teste de integração confere que estão iguais aos do banco.

export const NIVEIS = ["Estagiário", "Júnior", "Pleno", "Sênior", "Especialista", "Coordenador", "Gerente", "Diretor"] as const;
export const GENEROS = ["Feminino", "Masculino", "Não-binário", "Prefiro não informar"] as const;
export const TIPOS_CONTRATO = ["CLT", "PJ", "Estágio", "Temporário"] as const;
export const REGIMES = ["Presencial", "Híbrido", "Remoto"] as const;
export const STATUS = ["Ativo", "Férias", "Afastado", "Desligado"] as const;

export type Nivel = (typeof NIVEIS)[number];
export type Genero = (typeof GENEROS)[number];
export type TipoContrato = (typeof TIPOS_CONTRATO)[number];
export type Regime = (typeof REGIMES)[number];
export type Status = (typeof STATUS)[number];
