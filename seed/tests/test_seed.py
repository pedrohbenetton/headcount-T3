"""Testes do gerador de dados (PROJETO.md, seção 9: RF-S01 a RF-S04).

- Testes "puros" (sem banco): determinismo e validação de parâmetros.
- Testes "de banco": carregam os dados no PostgreSQL e verificam as regras de consistência
  com SQL. São pulados se o banco não estiver acessível (variáveis PG*).

Execução:  docker compose run --rm seed pytest -v
"""

from datetime import date
import os

import pytest

import gerar_dados as g

REF = date.fromisoformat(os.environ.get("DATA_REFERENCIA") or "2026-12-17")
QTD = int(os.environ.get("QTD_COLABORADORES", 1000))
SEED = int(os.environ.get("SEED", 42))


# ---------------------------------------------------------------------------
# Testes puros
# ---------------------------------------------------------------------------

def test_rf_s03_mesma_seed_gera_dados_identicos():
    assert g.gerar(300, 7, REF) == g.gerar(300, 7, REF)


def test_rf_s03_seeds_diferentes_geram_dados_diferentes():
    assert g.gerar(300, 7, REF).colaboradores != g.gerar(300, 8, REF).colaboradores


def test_rf_s01_quantidade_exata_em_varios_tamanhos():
    for qtd in (50, 137, 1000):
        assert len(g.gerar(qtd, 1, REF).colaboradores) == qtd


def test_quantidade_minima_rejeitada():
    with pytest.raises(ValueError):
        g.gerar(49, 1, REF)


def test_proporcao_de_desligados_plausivel():
    dados = g.gerar(1000, SEED, REF)
    proporcao = sum(c["status"] == "Desligado" for c in dados.colaboradores) / len(dados.colaboradores)
    assert 0.10 <= proporcao <= 0.40, proporcao


# ---------------------------------------------------------------------------
# Testes de banco
# ---------------------------------------------------------------------------

@pytest.fixture(scope="module")
def conn():
    psycopg = pytest.importorskip("psycopg")
    try:
        c = psycopg.connect("", connect_timeout=3)
    except psycopg.OperationalError as e:
        pytest.skip(f"banco indisponível: {e}")
    g.inserir(c, g.gerar(QTD, SEED, REF))
    yield c
    c.close()


def _um(conn, sql, *params):
    with conn.cursor() as cur:
        cur.execute(sql, params)
        return cur.fetchone()[0]


def test_rf_s01_contagem_no_banco(conn):
    assert _um(conn, "SELECT count(*) FROM colaboradores") == QTD


CHECKSUM = """
SELECT md5(
  (SELECT string_agg(c::text, '|' ORDER BY id) FROM colaboradores c) ||
  (SELECT string_agg(m::text, '|' ORDER BY id) FROM movimentacoes m))
"""


def test_rf_s04_idempotente_e_rf_s03_deterministico_no_banco(conn):
    antes = _um(conn, CHECKSUM)
    g.inserir(conn, g.gerar(QTD, SEED, REF))  # segunda carga
    assert _um(conn, "SELECT count(*) FROM colaboradores") == QTD
    assert _um(conn, CHECKSUM) == antes


# Cada consulta conta violações de uma regra (RF-S02): todas devem retornar 0.
VIOLACOES = {
    "idade mínima na admissão (16 estágio / 18 demais)": """
        SELECT count(*) FROM colaboradores
        WHERE data_admissao < data_nascimento + CASE WHEN tipo_contrato = 'Estágio'
                                                     THEN interval '16 years' ELSE interval '18 years' END""",
    "salário fora da faixa do cargo": """
        SELECT count(*) FROM colaboradores c JOIN cargos k ON k.id = c.cargo_id
        WHERE c.salario NOT BETWEEN k.salario_min AND k.salario_max""",
    "gestor sem nível superior (exceto diretores sob o CEO)": """
        SELECT count(*) FROM colaboradores c
        JOIN cargos kc ON kc.id = c.cargo_id
        JOIN colaboradores ge ON ge.id = c.gestor_id
        JOIN cargos kg ON kg.id = ge.cargo_id
        WHERE NOT (kg.nivel > kc.nivel OR (ge.gestor_id IS NULL AND kc.nivel = 'Diretor'))""",
    "ciclo na hierarquia de gestores": """
        WITH RECURSIVE cadeia(id, gestor_id, passos) AS (
            SELECT id, gestor_id, 1 FROM colaboradores
            UNION ALL
            SELECT c.id, g.gestor_id, c.passos + 1
            FROM cadeia c JOIN colaboradores g ON g.id = c.gestor_id
            WHERE c.passos < 50)
        SELECT count(*) FROM cadeia WHERE gestor_id = id OR passos >= 50""",
    "mais de uma raiz (pessoa sem gestor)": """
        SELECT count(*) - 1 FROM colaboradores WHERE gestor_id IS NULL""",
    "não desligado com gestor desligado": """
        SELECT count(*) FROM colaboradores c JOIN colaboradores g ON g.id = c.gestor_id
        WHERE c.status <> 'Desligado' AND g.status = 'Desligado'""",
    "primeira movimentação não é Admissão na data de admissão": """
        SELECT count(*) FROM colaboradores c
        WHERE NOT EXISTS (
            SELECT 1 FROM movimentacoes m
            WHERE m.colaborador_id = c.id AND m.tipo = 'Admissão' AND m.data = c.data_admissao
              AND m.data = (SELECT min(data) FROM movimentacoes WHERE colaborador_id = c.id))""",
    "desligado sem movimentação de Desligamento final (ou vice-versa)": """
        SELECT count(*) FROM colaboradores c
        WHERE (c.status = 'Desligado') <> EXISTS (
            SELECT 1 FROM movimentacoes m
            WHERE m.colaborador_id = c.id AND m.tipo = 'Desligamento' AND m.data = c.data_desligamento
              AND m.data = (SELECT max(data) FROM movimentacoes WHERE colaborador_id = c.id))""",
    "movimentação fora do período de vínculo": """
        SELECT count(*) FROM movimentacoes m JOIN colaboradores c ON c.id = m.colaborador_id
        WHERE m.data < c.data_admissao OR m.data > coalesce(c.data_desligamento, %(ref)s::date)""",
    "contrato de estágio ⇔ cargo de nível Estagiário": """
        SELECT count(*) FROM colaboradores c JOIN cargos k ON k.id = c.cargo_id
        WHERE (c.tipo_contrato = 'Estágio') <> (k.nivel = 'Estagiário')""",
    "situação atual difere da última movimentação": """
        SELECT count(*) FROM colaboradores c
        JOIN LATERAL (
            SELECT * FROM movimentacoes m
            WHERE m.colaborador_id = c.id AND m.cargo_novo_id IS NOT NULL
            ORDER BY m.data DESC, m.id DESC LIMIT 1) u ON true
        WHERE u.cargo_novo_id <> c.cargo_id OR u.departamento_novo_id <> c.departamento_id
           OR u.salario_novo <> c.salario""",
    "datas após a data de referência": """
        SELECT count(*) FROM colaboradores
        WHERE data_admissao > %(ref)s::date OR data_desligamento > %(ref)s::date""",
}


@pytest.mark.parametrize("regra", list(VIOLACOES))
def test_rf_s02_regras_de_consistencia(conn, regra):
    with conn.cursor() as cur:
        cur.execute(VIOLACOES[regra], {"ref": REF})
        assert cur.fetchone()[0] == 0, regra
