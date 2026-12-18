-- Esquema do Sistema de Headcount (PROJETO.md, seção 8)
-- Executado automaticamente pelo container postgres na primeira inicialização do volume.

CREATE EXTENSION IF NOT EXISTS unaccent;

-- unaccent() é STABLE e não pode ser usada em índice; este wrapper IMMUTABLE permite
-- indexar a busca sem acentos (RF02).
CREATE OR REPLACE FUNCTION f_unaccent(texto text)
RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, texto) $$;

-- Domínios fechados ----------------------------------------------------------
CREATE TYPE nivel_cargo AS ENUM
  ('Estagiário', 'Júnior', 'Pleno', 'Sênior', 'Especialista', 'Coordenador', 'Gerente', 'Diretor');
CREATE TYPE genero AS ENUM
  ('Feminino', 'Masculino', 'Não-binário', 'Prefiro não informar');
CREATE TYPE escolaridade AS ENUM
  ('Ensino Médio', 'Técnico', 'Superior Incompleto', 'Superior Completo', 'Pós-graduação', 'Mestrado', 'Doutorado');
CREATE TYPE tipo_contrato AS ENUM
  ('CLT', 'PJ', 'Estágio', 'Temporário');
CREATE TYPE regime_trabalho AS ENUM
  ('Presencial', 'Híbrido', 'Remoto');
CREATE TYPE status_colaborador AS ENUM
  ('Ativo', 'Férias', 'Afastado', 'Desligado');
CREATE TYPE tipo_movimentacao AS ENUM
  ('Admissão', 'Promoção', 'Transferência', 'Reajuste', 'Desligamento');

-- Tabelas de apoio -----------------------------------------------------------
CREATE TABLE departamentos (
  id            serial PRIMARY KEY,
  nome          text NOT NULL UNIQUE,
  sigla         text NOT NULL UNIQUE,
  centro_custo  text NOT NULL
);

CREATE TABLE cargos (
  id           serial PRIMARY KEY,
  titulo       text NOT NULL,
  nivel        nivel_cargo NOT NULL,
  salario_min  numeric(12,2) NOT NULL CHECK (salario_min > 0),
  salario_max  numeric(12,2) NOT NULL,
  UNIQUE (titulo, nivel),
  CHECK (salario_max >= salario_min)
);

CREATE TABLE unidades (
  id      serial PRIMARY KEY,
  nome    text NOT NULL UNIQUE,
  cidade  text NOT NULL,
  uf      char(2) NOT NULL CHECK (uf ~ '^[A-Z]{2}$')
);

-- Colaboradores --------------------------------------------------------------
CREATE TABLE colaboradores (
  id                     serial PRIMARY KEY,
  matricula              text NOT NULL UNIQUE,
  nome_completo          text NOT NULL,
  nome_social            text,
  cpf                    char(11) NOT NULL UNIQUE CHECK (cpf ~ '^[0-9]{11}$'),
  data_nascimento        date NOT NULL,
  genero                 genero NOT NULL,
  escolaridade           escolaridade NOT NULL,
  pcd                    boolean NOT NULL DEFAULT false,
  email_corporativo      text NOT NULL UNIQUE,
  telefone               text NOT NULL,
  departamento_id        integer NOT NULL REFERENCES departamentos(id),
  cargo_id               integer NOT NULL REFERENCES cargos(id),
  unidade_id             integer NOT NULL REFERENCES unidades(id),
  gestor_id              integer REFERENCES colaboradores(id),
  tipo_contrato          tipo_contrato NOT NULL,
  regime_trabalho        regime_trabalho NOT NULL,
  jornada_semanal_horas  smallint NOT NULL CHECK (jornada_semanal_horas BETWEEN 1 AND 44),
  salario                numeric(12,2) NOT NULL CHECK (salario > 0),
  data_admissao          date NOT NULL,
  data_desligamento      date,
  motivo_desligamento    text,
  status                 status_colaborador NOT NULL,
  CHECK (data_admissao > data_nascimento),
  CHECK (data_desligamento IS NULL OR data_desligamento > data_admissao),
  CHECK ((status = 'Desligado') = (data_desligamento IS NOT NULL)),
  CHECK (motivo_desligamento IS NULL OR data_desligamento IS NOT NULL),
  CHECK (gestor_id IS NULL OR gestor_id <> id)
);

CREATE INDEX ix_colab_status        ON colaboradores (status);
CREATE INDEX ix_colab_departamento  ON colaboradores (departamento_id);
CREATE INDEX ix_colab_unidade       ON colaboradores (unidade_id);
CREATE INDEX ix_colab_cargo         ON colaboradores (cargo_id);
CREATE INDEX ix_colab_gestor        ON colaboradores (gestor_id);
CREATE INDEX ix_colab_admissao      ON colaboradores (data_admissao);
CREATE INDEX ix_colab_desligamento  ON colaboradores (data_desligamento);
CREATE INDEX ix_colab_nome_busca    ON colaboradores (f_unaccent(lower(nome_completo)));

-- Movimentações (histórico) --------------------------------------------------
CREATE TABLE movimentacoes (
  id                        serial PRIMARY KEY,
  colaborador_id            integer NOT NULL REFERENCES colaboradores(id) ON DELETE CASCADE,
  data                      date NOT NULL,
  tipo                      tipo_movimentacao NOT NULL,
  cargo_anterior_id         integer REFERENCES cargos(id),
  cargo_novo_id             integer REFERENCES cargos(id),
  departamento_anterior_id  integer REFERENCES departamentos(id),
  departamento_novo_id      integer REFERENCES departamentos(id),
  salario_anterior          numeric(12,2),
  salario_novo              numeric(12,2)
);

CREATE INDEX ix_mov_colab_data ON movimentacoes (colaborador_id, data);
