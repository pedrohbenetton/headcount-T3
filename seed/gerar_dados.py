"""Gera colaboradores fictícios e popula o banco do Sistema de Headcount.

Requisitos atendidos (PROJETO.md, seção 9):
  RF-S01  gera QTD_COLABORADORES pessoas, com departamentos, cargos, unidades e movimentações
  RF-S02  respeita as regras de consistência (idade mínima, faixa salarial, hierarquia, movimentações)
  RF-S03  determinístico: mesma SEED + DATA_REFERENCIA => mesmos dados
  RF-S04  idempotente: TRUNCATE + carga dentro de uma única transação

Uso:
  python gerar_dados.py [--qtd N] [--seed S] [--data-referencia AAAA-MM-DD]
A conexão usa as variáveis padrão da libpq (PGHOST, PGUSER, PGPASSWORD, PGDATABASE).
"""

from __future__ import annotations

import argparse
import math
import os
import random
import re
import sys
import unicodedata
from dataclasses import dataclass, field
from datetime import date, timedelta

from faker import Faker

# ---------------------------------------------------------------------------
# Parâmetros do "mundo" fictício
# ---------------------------------------------------------------------------

NIVEIS_IC = ["Estagiário", "Júnior", "Pleno", "Sênior", "Especialista"]

# Faixa salarial base por nível (R$), multiplicada pelo fator do departamento.
FAIXA_BASE = {
    "Estagiário": (1500, 2500),
    "Júnior": (3000, 5000),
    "Pleno": (5000, 8500),
    "Sênior": (8500, 14000),
    "Especialista": (13000, 20000),
    "Coordenador": (12000, 18000),
    "Gerente": (17000, 28000),
    "Diretor": (28000, 45000),
}

# nome, sigla, peso no quadro, cargos de contribuição individual, fator salarial, perfil operacional
DEPARTAMENTOS = [
    ("Tecnologia", "TEC", 0.25, ["Desenvolvedor(a) de Software", "Analista de Dados"], 1.25, False),
    ("Produto", "PRD", 0.07, ["Analista de Produto", "Designer UX"], 1.15, False),
    ("Comercial", "COM", 0.14, ["Executivo(a) de Vendas"], 1.00, False),
    ("Marketing", "MKT", 0.07, ["Analista de Marketing"], 0.95, False),
    ("Financeiro", "FIN", 0.08, ["Analista Financeiro(a)"], 1.00, False),
    ("Recursos Humanos", "RH", 0.06, ["Analista de RH"], 0.90, False),
    ("Jurídico", "JUR", 0.04, ["Advogado(a)"], 1.15, False),
    ("Operações", "OPE", 0.15, ["Analista de Operações", "Assistente de Logística"], 0.80, True),
    ("Atendimento ao Cliente", "ATE", 0.14, ["Analista de Atendimento"], 0.70, True),
]
DEPTO_EXECUTIVO = ("Diretoria Executiva", "DIR")

UNIDADES = [
    ("Matriz São Paulo", "São Paulo", "SP", 0.35),
    ("Filial São Carlos", "São Carlos", "SP", 0.15),
    ("Filial Campinas", "Campinas", "SP", 0.10),
    ("Filial Rio de Janeiro", "Rio de Janeiro", "RJ", 0.12),
    ("Filial Belo Horizonte", "Belo Horizonte", "MG", 0.10),
    ("Filial Curitiba", "Curitiba", "PR", 0.08),
    ("Filial Recife", "Recife", "PE", 0.05),
    ("Filial Porto Alegre", "Porto Alegre", "RS", 0.05),
]

IDADE_NA_ADMISSAO = {
    "Estagiário": (18, 24),
    "Júnior": (20, 32),
    "Pleno": (24, 42),
    "Sênior": (27, 50),
    "Especialista": (30, 55),
    "Coordenador": (29, 52),
    "Gerente": (32, 55),
    "Diretor": (38, 58),
}

MOTIVOS_DESLIGAMENTO = [
    ("Pedido de demissão", 0.45),
    ("Dispensa sem justa causa", 0.35),
    ("Acordo entre as partes", 0.15),
    ("Dispensa por justa causa", 0.05),
]

ANOS_DE_EMPRESA = 12
CRESCIMENTO_CONTRATACOES = 4.0  # taxa de admissões hoje / taxa na fundação
DOMINIO_EMAIL = "empresa.example"  # domínio reservado (RFC 2606): não pertence a ninguém


# ---------------------------------------------------------------------------
# Estrutura de saída
# ---------------------------------------------------------------------------

@dataclass
class Dados:
    departamentos: list[dict] = field(default_factory=list)
    cargos: list[dict] = field(default_factory=list)
    unidades: list[dict] = field(default_factory=list)
    colaboradores: list[dict] = field(default_factory=list)
    movimentacoes: list[dict] = field(default_factory=list)


# ---------------------------------------------------------------------------
# Utilitários
# ---------------------------------------------------------------------------

def _escolher(rng: random.Random, opcoes_pesos):
    opcoes = [o for o, _ in opcoes_pesos]
    pesos = [p for _, p in opcoes_pesos]
    return rng.choices(opcoes, weights=pesos, k=1)[0]


def _slug(texto: str) -> str:
    sem_acento = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z]", "", sem_acento.lower())


def _somar_anos(d: date, anos: int) -> date:
    try:
        return d.replace(year=d.year + anos)
    except ValueError:  # 29/02
        return d.replace(year=d.year + anos, day=28)


def _telefone(bruto: str) -> str:
    """Normaliza qualquer formato do Faker para (DD) 9XXXX-XXXX."""
    d = re.sub(r"\D", "", bruto)[-11:]
    return f"({d[:2]}) {d[2:7]}-{d[7:]}"


def _arred(valor: float) -> float:
    return round(valor, 2)


# ---------------------------------------------------------------------------
# Geração (função pura: não acessa o banco)
# ---------------------------------------------------------------------------

def gerar(qtd: int, seed: int, data_ref: date) -> Dados:
    if qtd < 50:
        raise ValueError("QTD_COLABORADORES deve ser >= 50 para formar a hierarquia mínima")

    rng = random.Random(seed)
    fake = Faker("pt_BR")
    fake.seed_instance(seed)

    dados = Dados()
    fundacao = _somar_anos(data_ref, -ANOS_DE_EMPRESA)

    # --- departamentos -----------------------------------------------------
    deptos = {}  # sigla -> dict auxiliar
    for i, (nome, sigla, peso, titulos, fator, operacional) in enumerate(DEPARTAMENTOS, start=1):
        dados.departamentos.append({"id": i, "nome": nome, "sigla": sigla, "centro_custo": f"CC-{100 + i}"})
        deptos[sigla] = {"id": i, "nome": nome, "peso": peso, "titulos": titulos,
                         "fator": fator, "operacional": operacional}
    id_exec = len(DEPARTAMENTOS) + 1
    dados.departamentos.append({"id": id_exec, "nome": DEPTO_EXECUTIVO[0], "sigla": DEPTO_EXECUTIVO[1],
                                "centro_custo": f"CC-{100 + id_exec}"})

    # --- unidades ----------------------------------------------------------
    for i, (nome, cidade, uf, _) in enumerate(UNIDADES, start=1):
        dados.unidades.append({"id": i, "nome": nome, "cidade": cidade, "uf": uf})
    pesos_unidade = [(i, u[3]) for i, u in enumerate(UNIDADES, start=1)]

    # --- cargos ------------------------------------------------------------
    cargos_por_chave = {}  # (sigla, titulo, nivel) -> cargo

    def novo_cargo(chave, titulo, nivel, fator):
        lo, hi = FAIXA_BASE[nivel]
        cargo = {"id": len(dados.cargos) + 1, "titulo": titulo, "nivel": nivel,
                 "salario_min": _arred(lo * fator), "salario_max": _arred(hi * fator)}
        dados.cargos.append(cargo)
        cargos_por_chave[chave] = cargo

    for sigla, d in deptos.items():
        for titulo in d["titulos"]:
            for nivel in NIVEIS_IC:
                novo_cargo((sigla, titulo, nivel), titulo, nivel, d["fator"])
        novo_cargo((sigla, "COORD", "Coordenador"), f"Coordenador(a) de {d['nome']}", "Coordenador", d["fator"])
        novo_cargo((sigla, "GER", "Gerente"), f"Gerente de {d['nome']}", "Gerente", d["fator"])
        novo_cargo((sigla, "DIR", "Diretor"), f"Diretor(a) de {d['nome']}", "Diretor", d["fator"])
    novo_cargo(("DIR", "CEO", "Diretor"), "Diretor(a) Executivo(a) (CEO)", "Diretor", 1.3)

    # --- pessoas -----------------------------------------------------------
    cpfs_usados: set[str] = set()
    emails_usados: set[str] = set()

    def nova_pessoa(nivel_inicial: str, data_adm: date) -> dict:
        r = rng.random()
        genero = ("Feminino" if r < 0.47 else "Masculino" if r < 0.96
                  else "Não-binário" if r < 0.98 else "Prefiro não informar")
        feminino = genero == "Feminino" or (genero not in ("Feminino", "Masculino") and rng.random() < 0.5)
        primeiro = fake.first_name_female() if feminino else fake.first_name_male()
        sobrenomes = [fake.last_name() for _ in range(rng.choice([1, 2]))]
        nome = " ".join([primeiro, *sobrenomes])

        nome_social = None
        chance_social = 0.40 if genero == "Não-binário" else 0.01
        if rng.random() < chance_social:
            outro = fake.first_name_male() if feminino else fake.first_name_female()
            nome_social = " ".join([outro, *sobrenomes])

        lo, hi = IDADE_NA_ADMISSAO[nivel_inicial]
        idade = rng.randint(lo, hi)
        nascimento = _somar_anos(data_adm, -idade) - timedelta(days=rng.randint(0, 364))

        while True:
            cpf = re.sub(r"\D", "", fake.cpf())
            if cpf not in cpfs_usados:
                cpfs_usados.add(cpf)
                break

        base_email = f"{_slug(primeiro)}.{_slug(sobrenomes[-1])}"
        email, n = f"{base_email}@{DOMINIO_EMAIL}", 2
        while email in emails_usados:
            email, n = f"{base_email}{n}@{DOMINIO_EMAIL}", n + 1
        emails_usados.add(email)

        return {
            "nome_completo": nome, "nome_social": nome_social, "cpf": cpf,
            "data_nascimento": nascimento, "genero": genero,
            "pcd": rng.random() < 0.05,
            "email_corporativo": email, "telefone": _telefone(fake.cellphone_number()),
        }

    colaboradores: list[dict] = []
    movimentacoes: list[dict] = []

    def registrar(pessoa: dict) -> dict:
        pessoa["id"] = len(colaboradores) + 1
        colaboradores.append(pessoa)
        return pessoa

    def mov(colab_id, data_mov, tipo, **kw):
        movimentacoes.append({
            "colaborador_id": colab_id, "data": data_mov, "tipo": tipo,
            "cargo_anterior_id": kw.get("cargo_ant"), "cargo_novo_id": kw.get("cargo_novo"),
            "departamento_anterior_id": kw.get("dep_ant"), "departamento_novo_id": kw.get("dep_novo"),
            "salario_anterior": kw.get("sal_ant"), "salario_novo": kw.get("sal_novo"),
        })

    def salario_inicial(cargo):
        return _arred(rng.uniform(cargo["salario_min"], cargo["salario_min"] + 0.6 *
                                  (cargo["salario_max"] - cargo["salario_min"])))

    def escolaridade(nivel, operacional):
        if nivel == "Estagiário":
            return "Superior Incompleto" if rng.random() < 0.9 else "Técnico"
        if nivel in ("Coordenador", "Gerente", "Diretor"):
            return _escolher(rng, [("Superior Completo", 0.35), ("Pós-graduação", 0.45),
                                   ("Mestrado", 0.15), ("Doutorado", 0.05)])
        if operacional:
            return _escolher(rng, [("Ensino Médio", 0.35), ("Técnico", 0.25), ("Superior Incompleto", 0.15),
                                   ("Superior Completo", 0.20), ("Pós-graduação", 0.05)])
        return _escolher(rng, [("Técnico", 0.05), ("Superior Incompleto", 0.10), ("Superior Completo", 0.45),
                               ("Pós-graduação", 0.25), ("Mestrado", 0.12), ("Doutorado", 0.03)])

    def regime(operacional):
        if operacional:
            return _escolher(rng, [("Presencial", 0.60), ("Híbrido", 0.30), ("Remoto", 0.10)])
        return _escolher(rng, [("Presencial", 0.20), ("Híbrido", 0.50), ("Remoto", 0.30)])

    def status_ativo():
        r = rng.random()
        return "Ativo" if r < 0.93 else "Férias" if r < 0.98 else "Afastado"

    def criar_gestor(nivel, chave_cargo, dep_id, gestor_id, adm_min: date, adm_max: date, operacional):
        cargo = cargos_por_chave[chave_cargo]
        adm_max = min(adm_max, data_ref)
        adm = adm_min + timedelta(days=rng.randint(0, max(0, (adm_max - adm_min).days)))
        p = nova_pessoa(nivel, adm)
        sal = salario_inicial(cargo)
        p.update({
            "escolaridade": escolaridade(nivel, False), "departamento_id": dep_id, "cargo_id": cargo["id"],
            "unidade_id": 1 if nivel == "Diretor" else _escolher(rng, pesos_unidade),
            "gestor_id": gestor_id, "tipo_contrato": "CLT", "regime_trabalho": regime(operacional),
            "jornada_semanal_horas": 40, "data_admissao": adm, "data_desligamento": None,
            "motivo_desligamento": None, "status": status_ativo(),
        })
        registrar(p)
        mov(p["id"], adm, "Admissão", cargo_novo=cargo["id"], dep_novo=dep_id, sal_novo=sal)
        # reajustes anuais (sem mudança de cargo), sempre dentro da faixa
        t = adm
        while True:
            t += timedelta(days=rng.randint(330, 420))
            if t >= data_ref:
                break
            novo = _arred(min(cargo["salario_max"], sal * rng.uniform(1.03, 1.08)))
            if novo > sal:
                mov(p["id"], t, "Reajuste", cargo_ant=cargo["id"], cargo_novo=cargo["id"],
                    dep_ant=dep_id, dep_novo=dep_id, sal_ant=sal, sal_novo=novo)
                sal = novo
        p["salario"] = sal
        return p

    # Hierarquia: CEO -> diretores -> gerentes -> coordenadores -> contribuidores individuais
    ceo = criar_gestor("Diretor", ("DIR", "CEO", "Diretor"), id_exec, None,
                       fundacao, fundacao, False)

    coordenadores_por_depto: dict[str, list[dict]] = {}
    qtd_gestao = 1
    planos = []
    for sigla, d in deptos.items():
        cota = max(6, round(qtd * d["peso"]))
        n_ger = max(1, round(cota / 60))
        n_coord = max(1, round(cota / 12))
        planos.append((sigla, d, cota, n_ger, n_coord))
        qtd_gestao += 1 + n_ger + n_coord

    qtd_ic = qtd - qtd_gestao
    if qtd_ic < len(deptos):
        raise ValueError("QTD_COLABORADORES pequena demais para a hierarquia")

    for sigla, d, cota, n_ger, n_coord in planos:
        diretor = criar_gestor("Diretor", (sigla, "DIR", "Diretor"), d["id"], ceo["id"],
                               fundacao, _somar_anos(fundacao, 3), d["operacional"])
        gerentes = [criar_gestor("Gerente", (sigla, "GER", "Gerente"), d["id"], diretor["id"],
                                 fundacao, _somar_anos(fundacao, 6), d["operacional"]) for _ in range(n_ger)]
        coordenadores_por_depto[sigla] = [
            criar_gestor("Coordenador", (sigla, "COORD", "Coordenador"), d["id"], rng.choice(gerentes)["id"],
                         _somar_anos(fundacao, 1), _somar_anos(fundacao, 9), d["operacional"])
            for _ in range(n_coord)
        ]

    # Distribui os contribuidores individuais pelos departamentos conforme o peso.
    siglas = list(deptos.keys())
    pesos_depto = [deptos[s]["peso"] for s in siglas]
    destino_ic = rng.choices(siglas, weights=pesos_depto, k=qtd_ic)

    dias_empresa = (data_ref - fundacao).days
    for sigla in destino_ic:
        d = deptos[sigla]
        titulo = rng.choice(d["titulos"])
        nivel_idx = NIVEIS_IC.index(_escolher(rng, [("Estagiário", 0.15), ("Júnior", 0.35), ("Pleno", 0.30),
                                                    ("Sênior", 0.15), ("Especialista", 0.05)]))
        # Admissões com taxa crescendo exponencialmente (empresa em crescimento): a taxa atual é
        # CRESCIMENTO_CONTRATACOES vezes a da fundação. Amostragem pela inversa da distribuição acumulada.
        # (A versão anterior, ref - D·u^1.6, concentrava admissões demais no último mês: visto no painel de KPIs.)
        fracao = math.log(1 + rng.random() * (CRESCIMENTO_CONTRATACOES - 1)) / math.log(CRESCIMENTO_CONTRATACOES)
        adm = fundacao + timedelta(days=int(dias_empresa * fracao))
        if adm >= data_ref:
            adm = data_ref - timedelta(days=1)

        p = nova_pessoa(NIVEIS_IC[nivel_idx], adm)
        cargo = cargos_por_chave[(sigla, titulo, NIVEIS_IC[nivel_idx])]
        sal = salario_inicial(cargo)
        dep_id = d["id"]
        mov_tmp = [("Admissão", adm, {"cargo_novo": cargo["id"], "dep_novo": dep_id, "sal_novo": sal})]

        if NIVEIS_IC[nivel_idx] == "Estagiário":
            contrato = "Estágio"
        else:
            contrato = _escolher(rng, [("CLT", 0.80), ("PJ", 0.15), ("Temporário", 0.05)])

        # Data de desligamento (se houver)
        desligamento, motivo = None, None
        if contrato == "Estágio":
            fim_estagio = adm + timedelta(days=rng.randint(180, 720))
            if fim_estagio < data_ref and rng.random() < 0.4:
                desligamento, motivo = fim_estagio, "Término de contrato de estágio"
        elif contrato == "Temporário":
            fim = adm + timedelta(days=rng.randint(90, 270))
            if fim < data_ref:
                desligamento, motivo = fim, "Término de contrato"
        if desligamento is None and rng.random() < 0.30:
            fim = adm + timedelta(days=30 + int(rng.expovariate(1 / 700)))
            if fim < data_ref:
                desligamento, motivo = fim, _escolher(rng, MOTIVOS_DESLIGAMENTO)

        limite = desligamento or data_ref

        # Estagiário que não saiu é efetivado como Júnior (CLT) em até 24 meses
        t = adm
        if contrato == "Estágio" and motivo != "Término de contrato de estágio":
            efetivacao = adm + timedelta(days=rng.randint(180, 720))
            if efetivacao < limite:
                novo_cargo_ = cargos_por_chave[(sigla, titulo, "Júnior")]
                novo_sal = _arred(max(novo_cargo_["salario_min"], sal * 1.15))
                mov_tmp.append(("Promoção", efetivacao, {"cargo_ant": cargo["id"], "cargo_novo": novo_cargo_["id"],
                                                         "dep_ant": dep_id, "dep_novo": dep_id,
                                                         "sal_ant": sal, "sal_novo": novo_sal}))
                cargo, sal, nivel_idx, contrato, t = novo_cargo_, novo_sal, 1, "CLT", efetivacao

        # Promoções, transferências e reajustes ao longo do tempo
        if contrato != "Estágio":
            while True:
                t += timedelta(days=rng.randint(300, 600))
                if t >= limite:
                    break
                r = rng.random()
                if r < 0.06:  # transferência de departamento, mesmo nível
                    outras = [s for s in siglas if s != sigla]
                    nova_sigla = rng.choices(outras, weights=[deptos[s]["peso"] for s in outras], k=1)[0]
                    novo_titulo = rng.choice(deptos[nova_sigla]["titulos"])
                    novo_cargo_ = cargos_por_chave[(nova_sigla, novo_titulo, NIVEIS_IC[nivel_idx])]
                    novo_dep = deptos[nova_sigla]["id"]
                    novo_sal = _arred(min(novo_cargo_["salario_max"], max(novo_cargo_["salario_min"], sal)))
                    mov_tmp.append(("Transferência", t, {"cargo_ant": cargo["id"], "cargo_novo": novo_cargo_["id"],
                                                         "dep_ant": dep_id, "dep_novo": novo_dep,
                                                         "sal_ant": sal, "sal_novo": novo_sal}))
                    sigla, titulo, cargo, dep_id, sal = nova_sigla, novo_titulo, novo_cargo_, novo_dep, novo_sal
                elif r < 0.40 and nivel_idx < len(NIVEIS_IC) - 1:  # promoção
                    nivel_idx += 1
                    novo_cargo_ = cargos_por_chave[(sigla, titulo, NIVEIS_IC[nivel_idx])]
                    novo_sal = _arred(min(novo_cargo_["salario_max"],
                                          max(novo_cargo_["salario_min"], sal * rng.uniform(1.10, 1.20))))
                    mov_tmp.append(("Promoção", t, {"cargo_ant": cargo["id"], "cargo_novo": novo_cargo_["id"],
                                                    "dep_ant": dep_id, "dep_novo": dep_id,
                                                    "sal_ant": sal, "sal_novo": novo_sal}))
                    cargo, sal = novo_cargo_, novo_sal
                else:  # reajuste
                    novo_sal = _arred(min(cargo["salario_max"], sal * rng.uniform(1.03, 1.08)))
                    if novo_sal > sal:
                        mov_tmp.append(("Reajuste", t, {"cargo_ant": cargo["id"], "cargo_novo": cargo["id"],
                                                        "dep_ant": dep_id, "dep_novo": dep_id,
                                                        "sal_ant": sal, "sal_novo": novo_sal}))
                        sal = novo_sal

        if desligamento:
            mov_tmp.append(("Desligamento", desligamento, {"cargo_ant": cargo["id"], "dep_ant": dep_id,
                                                           "sal_ant": sal}))

        operacional = deptos[sigla]["operacional"]
        if contrato == "Estágio":
            jornada = rng.choice([20, 30])
        elif operacional and contrato in ("CLT", "Temporário"):
            jornada = 44
        else:
            jornada = 40

        # gestor: coordenador do departamento final que já estava na empresa na data limite
        candidatos = [c for c in coordenadores_por_depto[sigla] if c["data_admissao"] <= limite]
        gestor = rng.choice(candidatos or coordenadores_por_depto[sigla])

        p.update({
            "escolaridade": escolaridade(NIVEIS_IC[nivel_idx], operacional),
            "departamento_id": dep_id, "cargo_id": cargo["id"],
            "unidade_id": _escolher(rng, pesos_unidade),
            "gestor_id": gestor["id"],
            "tipo_contrato": contrato, "regime_trabalho": regime(operacional),
            "jornada_semanal_horas": jornada, "salario": sal,
            "data_admissao": adm, "data_desligamento": desligamento,
            "motivo_desligamento": motivo,
            "status": "Desligado" if desligamento else status_ativo(),
        })
        registrar(p)
        for tipo, data_mov, kw in mov_tmp:
            mov(p["id"], data_mov, tipo, **kw)

    # Matrícula sequencial pela ordem de admissão (empates resolvidos pelo id)
    for seq, c in enumerate(sorted(colaboradores, key=lambda c: (c["data_admissao"], c["id"])), start=1):
        c["matricula"] = f"{seq:06d}"

    for i, m in enumerate(sorted(movimentacoes, key=lambda m: (m["colaborador_id"], m["data"])), start=1):
        m["id"] = i
    movimentacoes.sort(key=lambda m: m["id"])

    dados.colaboradores = colaboradores
    dados.movimentacoes = movimentacoes
    return dados


# ---------------------------------------------------------------------------
# Carga no banco
# ---------------------------------------------------------------------------

COLUNAS = {
    "departamentos": ["id", "nome", "sigla", "centro_custo"],
    "cargos": ["id", "titulo", "nivel", "salario_min", "salario_max"],
    "unidades": ["id", "nome", "cidade", "uf"],
    "colaboradores": ["id", "matricula", "nome_completo", "nome_social", "cpf", "data_nascimento", "genero",
                      "escolaridade", "pcd", "email_corporativo", "telefone", "departamento_id", "cargo_id",
                      "unidade_id", "gestor_id", "tipo_contrato", "regime_trabalho", "jornada_semanal_horas",
                      "salario", "data_admissao", "data_desligamento", "motivo_desligamento", "status"],
    "movimentacoes": ["id", "colaborador_id", "data", "tipo", "cargo_anterior_id", "cargo_novo_id",
                      "departamento_anterior_id", "departamento_novo_id", "salario_anterior", "salario_novo"],
}


def inserir(conn, dados: Dados) -> None:
    """Substitui todo o conteúdo do banco pelos dados gerados, em uma única transação."""
    with conn.transaction(), conn.cursor() as cur:
        cur.execute("TRUNCATE movimentacoes, colaboradores, cargos, unidades, departamentos "
                    "RESTART IDENTITY CASCADE")
        for tabela, colunas in COLUNAS.items():
            linhas = getattr(dados, tabela)
            # COPY em um único comando: a FK auto-referente (gestor_id) é verificada ao fim do comando
            with cur.copy(f"COPY {tabela} ({', '.join(colunas)}) FROM STDIN") as copia:
                for linha in linhas:
                    copia.write_row([linha[c] for c in colunas])
            cur.execute(f"SELECT setval(pg_get_serial_sequence('{tabela}', 'id'), "
                        f"GREATEST((SELECT max(id) FROM {tabela}), 1))")


def configuracao(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--qtd", type=int, default=int(os.environ.get("QTD_COLABORADORES", 1000)))
    p.add_argument("--seed", type=int, default=int(os.environ.get("SEED", 42)))
    p.add_argument("--data-referencia", type=date.fromisoformat,
                   default=date.fromisoformat(os.environ.get("DATA_REFERENCIA") or date.today().isoformat()))
    return p.parse_args(argv)


def main(argv=None) -> int:
    import psycopg

    cfg = configuracao(argv)
    dados = gerar(cfg.qtd, cfg.seed, cfg.data_referencia)
    with psycopg.connect("") as conn:  # parâmetros via PGHOST, PGUSER, PGPASSWORD, PGDATABASE
        inserir(conn, dados)
    desligados = sum(1 for c in dados.colaboradores if c["status"] == "Desligado")
    print(f"Seed concluído: {len(dados.colaboradores)} colaboradores ({desligados} desligados), "
          f"{len(dados.movimentacoes)} movimentações, seed={cfg.seed}, referência={cfg.data_referencia}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
