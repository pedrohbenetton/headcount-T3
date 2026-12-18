# Headcount: visualização do quadro de colaboradores

Aplicação web, **somente leitura**, para a equipe de RH consultar o quadro de pessoal de uma empresa:

- **Colaboradores** (`/colaboradores`): lista com busca (sem diferenciar acentos), 11 filtros combináveis, ordenação e paginação.
  O estado fica na URL, então dá para copiar o endereço e compartilhar a mesma consulta.
- **Ficha** (`/colaboradores/{id}`): todos os dados de uma pessoa (CPF mascarado), idade, tempo de casa, gestor e subordinados
  com links, e o histórico de movimentações.
- **Indicadores** (`/kpis`): headcount, admissões, desligamentos, turnover, tempo médio de casa e salário médio, com 8 gráficos,
  filtrando por período, departamento e unidade.

> **Todos os dados são fictícios**, gerados por um script Python (`seed/`) com seed fixa. Nenhuma pessoa real é representada.
> Cadastro, edição, autenticação e outras funções de escrita ficaram **fora do escopo** por decisão da equipe
> (ver `PROJETO.md`, seção 4).

Trabalho T3 de *Aplicações de IA Generativa* (UFSCar, 2026/2): Pedro Henrique Benetton Comisso e Guilherme Vinícius da Silva Marques.

## Requisitos

- **Docker** com **Docker Compose v2** (testado com Docker 29.10 e Compose 5.8, no Linux).
- Portas livres no host: **3000** (aplicação) e **5432** (PostgreSQL). Dá para mudar no `.env`.
- Para rodar os testes da aplicação fora do Docker: **Node.js 24 ou mais novo** (opcional; testado com 26.13).

Não é preciso instalar Node, Python nem PostgreSQL para *usar* a aplicação: tudo roda em containers.

## Como executar

**Linux / macOS (bash):**

```bash
cp .env.example .env
docker compose up --build
```

**Windows (PowerShell, com o Docker Desktop aberto):**

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Abra **http://localhost:3000**.

Na primeira subida, o Compose:
1. sobe o **PostgreSQL 17** e cria o esquema (`db/init/01_schema.sql`) e um usuário somente leitura (`db/init/02_usuarios.sh`);
2. roda o **seed** (Python), que gera 1.000 colaboradores fictícios e termina;
3. sobe a **aplicação Next.js**, que se conecta com o usuário somente leitura.

Para parar: `Ctrl+C` (ou `docker compose down`). Para apagar também o banco: `docker compose down -v`.

> **Linux: "permission denied" no Docker?** O usuário precisa estar no grupo `docker`
> (`sudo usermod -aG docker $USER` e depois sair e entrar na sessão) e o serviço precisa estar ativo (`sudo systemctl enable --now docker`).

### Configuração (`.env`)

Todos os valores do `.env.example` são **fictícios** e servem só para uso local.

| Variável | Padrão | Para que serve |
|---|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | `headcount`, `headcount_admin`, … | banco e usuário dono do esquema (usado pelo seed) |
| `DB_LEITURA_USER`, `DB_LEITURA_PASSWORD` | `headcount_leitura`, … | usuário só com `SELECT` (usado pela aplicação) |
| `QTD_COLABORADORES` | `1000` | quantidade de pessoas geradas (mínimo 50) |
| `SEED` | `42` | semente do gerador: mesma seed, mesmos dados |
| `DATA_REFERENCIA` | `2026-12-17` | "hoje" para idades, tempo de casa e KPIs (vazio = data atual) |
| `DB_PORTA_HOST`, `APP_PORTA_HOST` | `5432`, `3000` | portas expostas no host |

Para regerar os dados com outros parâmetros (o seed apaga e recria tudo, sem duplicar):

```bash
docker compose run --rm -e QTD_COLABORADORES=5000 -e SEED=7 seed
```

## Roteiro de demonstração

1. **Lista** (http://localhost:3000/colaboradores). Por padrão, os desligados ficam ocultos (RF04).
   - Busque `joao`: aparecem as pessoas "João" (RF02).
   - Em *Departamento*, marque **Tecnologia**; em *Tipo de contrato*, marque **PJ**; clique em **Aplicar filtros**.
     A URL e as etiquetas mostram os filtros (RF03, RF07, RF08).
   - Clique no cabeçalho **Admissão** e depois clique de novo para inverter a ordem (RF05). Troque de página (RF06).
   - Busque um texto que não existe: aparece a mensagem e o atalho para limpar os filtros (RF09).
2. **Ficha**: clique em qualquer linha (RF10).
   - Confira as seções, o CPF mascarado, a idade e o tempo de casa (RF11–RF13).
   - Clique no **gestor** e depois em **← Voltar para a lista**: os filtros continuam lá (RF14, RF17).
   - Exemplo com histórico completo: http://localhost:3000/colaboradores/231 (desligado, com promoção e transferência; RF15).
   - Id inexistente: http://localhost:3000/colaboradores/999999 responde 404 (RF16).
3. **Indicadores** (http://localhost:3000/kpis).
   - Os cartões e os gráficos dos últimos 12 meses (RF19, RF20). Passe o mouse nos gráficos e abra "Ver dados em tabela".
   - Escolha **Tecnologia** e o período **jan/2024 a dez/2026** e clique em **Aplicar** (RF18). O headcount ativo bate
     com o total da lista filtrada por Tecnologia.
   - Período **jan/2010 a dez/2010** (antes da fundação): zeros e "—", sem erro.

## Testes

**Gerador de dados (pytest, 19 testes):** determinismo, quantidade, idempotência e 12 regras de consistência verificadas no banco.

```bash
docker compose run --rm seed pytest -v
```

**Aplicação (Vitest, 143 testes):** funções puras (formatação, cálculos, filtros, KPIs, escalas) e integração contra o banco
do Compose (lista, ficha e KPIs comparados com um "oráculo" em JavaScript). Precisa de Node 24+ e do banco no ar
(`docker compose up -d`). Os testes de integração leem a conexão do `.env` da raiz e são pulados se o banco não responder.

```bash
cd app
npm ci
npm test
```

Verificações estáticas: `npx tsc --noEmit` e `npm run lint` (dentro de `app/`).

> Os testes de integração assumem os dados padrão (`QTD_COLABORADORES=1000`, `SEED=42`). Depois de regerar com outros
> valores, rode `docker compose up seed` para voltar ao padrão.

## Estrutura do projeto

```
docker-compose.yml        db + seed + app
.env.example              configuração de exemplo (valores fictícios)
db/init/                  esquema SQL e usuário somente leitura
seed/                     gerador de dados fictícios (Python 3.12, Faker, psycopg) + testes pytest
app/                      aplicação Next.js 16.5 + TypeScript
  src/app/                telas: / (início), /colaboradores, /colaboradores/[id], /kpis
  src/lib/                acesso ao banco, consultas SQL, filtros, cálculos e formatação (funções puras)
  src/components/         tabela, filtros, ficha, linha do tempo, gráficos (Recharts)
  tests/                  Vitest: unitários e integração (tests/integracao)
PROJETO.md                requisitos, arquitetura e decisões (documento de contexto)
registros/prompts.md      registro das interações com IA (prompts, avaliações, decisões)
registros/evidencias/     capturas de tela e saídas de testes e de desempenho
docs/                     enunciado e modelo do relatório
```

## Tecnologias

Next.js 16.5 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Recharts 3 · node-postgres (`pg`) · PostgreSQL 17 ·
Python 3.12 · Faker · psycopg 3 · Vitest · pytest · Docker Compose. As versões exatas estão em `app/package.json`
e em `seed/requirements.txt`. As justificativas estão no `PROJETO.md`, seção 5.

## Limitações conhecidas

- **Sem autenticação nem perfis de acesso.** Qualquer pessoa com acesso à porta vê salários e dados pessoais.
  **Não use com dados reais.**
- Os recortes históricos por departamento e unidade (KPIs) usam o departamento e a unidade **atuais** da pessoa;
  transferências não redistribuem o histórico. O salário médio usa o salário atual (ou o último).
- Os dados fictícios simplificam a realidade. Por exemplo, numa promoção o salário sobe até o mínimo da faixa do novo cargo,
  o que às vezes gera reajustes grandes.
- A interface foi verificada em telas de desktop; não houve ajuste específico para celular.
