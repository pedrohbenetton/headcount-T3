# PROJETO.md — Sistema de Headcount (visualização)

> Documento de contexto do projeto, construído de forma incremental. É a referência para as próximas
> interações com a IA. Toda mudança de escopo deve ser registrada aqui.
>
> **Etapas concluídas:** 1–6 (requisitos, arquitetura, implementação dos passos 1–7, testes e documentação; aprovados pela equipe).
> **Etapa atual:** relatório final (`docs/relatorio.tex`).

## 1. Problema e objetivo

**Problema.** Em empresas de médio porte, os dados de pessoal ficam espalhados em planilhas e sistemas de folha.
Responder perguntas simples, como "quantas pessoas ativas tem o departamento X?", "quem é o gestor de fulano?"
ou "qual foi o turnover do último trimestre?", exige cruzar arquivos à mão.

**Público-alvo.** A equipe de RH / People Analytics e os gestores que precisam consultar o quadro de pessoal.

**Objetivo da versão entregue.** Fornecer uma aplicação web **somente leitura** com três telas:
1. **Lista de colaboradores** com filtros pelos campos do colaborador;
2. **Ficha do colaborador** com todos os seus dados;
3. **Painel de KPIs** de headcount.

**Tarefa típica.** Uma analista de RH filtra os colaboradores ativos do departamento de Tecnologia em regime
remoto, abre a ficha de um deles para ver o gestor e o histórico de cargos e, em seguida, consulta no painel
o turnover do departamento nos últimos 12 meses.

**Stack definida pela equipe** (detalhada na etapa de arquitetura): Next.js + TypeScript, PostgreSQL,
script Python para gerar dados fictícios, tudo executado via Docker.

## 2. Escopo

### 2.1 Incluído
- As três telas de visualização (RF01–RF20).
- Os dados vêm de um banco populado com colaboradores **fictícios**, gerados por script.

### 2.2 Excluído por decisão da equipe
As funções de escrita (cadastro, edição, desligamento etc.) foram levantadas (seção 4), mas
**não serão implementadas**. Foi uma decisão deliberada de concentrar o tempo disponível na
visualização, para entregar menos funcionalidades, porém corretas, testadas e documentadas, como recomenda a
descrição do trabalho.

## 3. Requisitos funcionais implementados

**Dados de um colaborador** (o que o sistema deve exibir; o esquema do banco será definido na arquitetura):
matrícula, nome completo, nome social, CPF, data de nascimento, gênero, escolaridade, PcD, e-mail corporativo,
telefone, departamento, cargo, nível, unidade (cidade/UF), gestor imediato, tipo de contrato
(CLT, PJ, Estágio, Temporário), regime de trabalho (Presencial, Híbrido, Remoto), jornada semanal, salário,
data de admissão, data e motivo de desligamento, status (Ativo, Férias, Afastado, Desligado) e o histórico
de movimentações (admissão, promoção, transferência, reajuste, desligamento).

### 3.1 Tela 1 — Lista de colaboradores (`/colaboradores`)

| ID | Requisito | Critério de aceitação |
|---|---|---|
| RF01 | Listar colaboradores em tabela paginada com as colunas: matrícula, nome, cargo, departamento, unidade, tipo de contrato, status e data de admissão. | Com o banco populado, ao abrir `/colaboradores` aparecem no máximo 25 linhas por página (padrão) e o total de registros é exibido. |
| RF02 | Busca textual por nome, matrícula ou e-mail, sem diferenciar maiúsculas, minúsculas e acentos. | Buscar "joao" retorna "João"; buscar por uma matrícula exata retorna somente aquela pessoa. |
| RF03 | Filtros combináveis por: departamento, cargo, nível, unidade (e UF), gestor, status, tipo de contrato, regime de trabalho, gênero e intervalo de data de admissão. | Aplicar dois ou mais filtros retorna apenas registros que atendem a **todos** (E lógico); valores múltiplos dentro do mesmo filtro são combinados com OU. |
| RF04 | Status padrão: por padrão a lista mostra apenas quem **não** está desligado; desligados aparecem só quando o filtro de status inclui "Desligado". | Ao abrir a tela sem filtros, nenhum registro com status Desligado é listado. |
| RF05 | Ordenar por qualquer coluna exibida, ascendente ou descendente. | Clicar no cabeçalho "Admissão" ordena por data; um segundo clique inverte a ordem. |
| RF06 | Paginação com escolha do tamanho da página (25, 50, 100). | Na última página aparecem as linhas restantes; uma página fora do intervalo na URL leva à última página válida. |
| RF07 | Filtros, busca, ordenação e página ficam refletidos na URL (*query string*). | Copiar a URL e abri-la em outra aba reproduz exatamente a mesma lista. |
| RF08 | Botão "Limpar filtros" e indicação visual dos filtros ativos. | Após clicar, a lista volta ao estado do RF04. |
| RF09 | Estado vazio: quando nenhum registro atende aos filtros, exibir uma mensagem e o atalho para limpar os filtros. | Uma busca por um texto inexistente mostra a mensagem, e não uma tabela vazia sem explicação. |
| RF10 | Clicar em uma linha abre a ficha do colaborador. | O clique leva a `/colaboradores/{id}` da pessoa correta. |

### 3.2 Tela 2 — Ficha do colaborador (`/colaboradores/{id}`)

| ID | Requisito | Critério de aceitação |
|---|---|---|
| RF11 | Exibir a ficha organizada em seções: **Dados pessoais**, **Contato**, **Dados contratuais**, **Organização** e **Remuneração**, contendo todos os dados do colaborador listados acima. | Cada dado aparece uma vez, em sua seção; campos vazios aparecem como "—". |
| RF12 | O CPF é exibido mascarado (`***.456.789-**`). | Nenhuma ficha mostra o CPF completo. |
| RF13 | Calcular e exibir a idade e o tempo de casa (anos e meses), com base na data atual ou na data de desligamento. | Para quem foi admitido em 2020-01-15 e consultado em 2026-12-17, o tempo de casa é "6 anos e 11 meses"; para um desligado, o cálculo para na data de desligamento. |
| RF14 | Na seção Organização, o gestor imediato aparece com link para a ficha dele, assim como a lista de subordinados diretos, também com links. | Os links navegam para as fichas corretas; quem não tem gestor (topo da hierarquia) mostra "—". |
| RF15 | Linha do tempo das movimentações, da mais recente para a mais antiga. | A primeira movimentação cronológica é sempre Admissão; um desligado tem Desligamento como a mais recente. |
| RF16 | Um id inexistente ou inválido mostra a página "Colaborador não encontrado" (HTTP 404). | Acessar `/colaboradores/999999` ou `/colaboradores/abc` retorna 404 sem erro de servidor. |
| RF17 | Link "Voltar para a lista" que preserva os filtros anteriores. | Voltar restaura a mesma URL de filtros de onde se veio. |

### 3.3 Tela 3 — Painel de KPIs (`/kpis`)

| ID | Requisito | Critério de aceitação |
|---|---|---|
| RF18 | Filtros globais do painel: **período de referência** (padrão: últimos 12 meses), departamento e unidade. Todos os indicadores respeitam esses filtros. | Ao escolher um departamento, todos os cartões e gráficos mudam, e os totais conferem com a lista (RF03) com o mesmo filtro. |
| RF19 | Cartões de indicadores: **headcount ativo** (status ≠ Desligado na data final do período), **admissões** e **desligamentos** no período, **turnover** do período, **tempo médio de casa** dos ativos e **salário médio** dos ativos. | Fórmula do turnover: `((admissões + desligamentos) / 2) / headcount médio do período × 100`, sendo o headcount médio a média do headcount no fim de cada mês do período. Os valores conferem com cálculos de referência feitos manualmente. |
| RF20 | Gráficos: (a) evolução mensal do headcount; (b) admissões × desligamentos por mês; (c) headcount por departamento; (d) distribuição por tipo de contrato; (e) por regime de trabalho; (f) por gênero; (g) por faixa etária (até 24, 25–34, 35–44, 45–54, 55+); (h) por faixa de tempo de casa (<1, 1–3, 3–5, 5–10, 10+ anos). | A soma das fatias de cada distribuição é igual ao headcount ativo do RF19. Um período sem dados mostra os gráficos vazios com uma mensagem, sem erro. |

## 4. Requisitos levantados e NÃO implementados (fora do escopo)

Foram especificados para registrar a visão do sistema completo, mas ficaram de fora **por decisão
da equipe, para concentrar o tempo na visualização**.

| ID | Requisito (não implementado) | Comportamento esperado se fosse implementado | Observação |
|---|---|---|---|
| RF-NI01 | Cadastrar colaborador | Formulário com validação (CPF válido e único, e-mail corporativo único, datas coerentes, salário na faixa do cargo, gestor válido); gera a matrícula e a movimentação de Admissão. | Exige camada de escrita e validação no servidor. |
| RF-NI02 | Editar dados cadastrais | Editar campos pessoais e de contato da ficha, com validação e confirmação. | — |
| RF-NI03 | Registrar promoção, reajuste ou transferência | Alterar cargo, salário, departamento ou gestor gerando uma movimentação com valores anteriores e novos. | Impacta os KPIs históricos. |
| RF-NI04 | Registrar desligamento | Informar data e motivo; status passa a Desligado; subordinados precisam ser reatribuídos a outro gestor. | Regra de reatribuição pendente. |
| RF-NI05 | Registrar férias e afastamentos | Período com início e fim; o status muda automaticamente nas datas. | — |
| RF-NI06 | Autenticação e perfis de acesso | Login; perfis Admin RH, Analista e Gestor (o gestor vê só a própria equipe); salário e CPF restritos por perfil. | **Limitação importante:** sem isso, a versão entregue não deve ser usada com dados reais. |
| RF-NI07 | Trilha de auditoria | Registrar quem alterou o quê e quando. | Depende de RF-NI06. |
| RF-NI08 | Importar colaboradores via CSV | Upload com validação linha a linha e relatório de erros. | — |
| RF-NI09 | Exportar a lista filtrada (CSV/XLSX) e a ficha (PDF) | A exportação respeita os filtros ativos e o perfil do usuário. | Risco de vazamento de dados sem RF-NI06. |
| RF-NI10 | Foto do colaborador | Upload e exibição na ficha. | Exige armazenamento de arquivos. |
| RF-NI11 | Organograma interativo | Árvore navegável da hierarquia de gestores. | A ficha já mostra o gestor e os subordinados diretos (RF14). |
| RF-NI12 | Integração com folha de pagamento / ERP | Sincronização periódica de dados. | — |

## 5. Tecnologias e justificativas

| Camada | Escolha | Justificativa |
|---|---|---|
| Aplicação web | Next.js 16.5 (App Router) + TypeScript, Node 24 LTS | Definido pela equipe. Os *Server Components* consultam o banco diretamente no servidor, sem precisar de uma API REST separada; a tipagem reduz erros entre as consultas e as telas. |
| Acesso a dados | SQL puro com o driver `pg` (node-postgres), consultas parametrizadas | O sistema é somente leitura e os KPIs são agregações (séries mensais, contagens por grupo) que se escrevem melhor em SQL do que em um ORM. Assim, o esquema tem uma única fonte de verdade (`schema.sql`), compartilhada com o script Python. |
| Estilo | Tailwind CSS | Monta tabelas, filtros e cartões rapidamente, sem uma biblioteca de componentes pesada. |
| Gráficos | Recharts | Componentes React declarativos e licença MIT; cobre linha, barras e pizza (RF20). |
| Banco | PostgreSQL 17 | Definido pela equipe. `generate_series` para as séries mensais e a extensão `unaccent` para a busca sem acentos (RF02). |
| Geração de dados | Python 3.12 + Faker (`pt_BR`) + `psycopg` 3 | Definido pela equipe. O Faker gera nomes, CPFs e telefones brasileiros fictícios. |
| Testes | Vitest (TypeScript) e pytest (Python) | Testes unitários das funções puras e de integração contra o banco gerado com seed fixa. |
| Ambiente | Docker Compose | Definido pela equipe ("tudo em Docker"). Usamos três containers orquestrados por um único `docker compose up`, em vez de uma única imagem, porque banco, carga e aplicação têm ciclos de vida diferentes (a carga roda uma vez e termina). |

As versões exatas das bibliotecas ficam registradas no `package.json` e no `requirements.txt` durante a implementação.

**Ajustes feitos na implementação (passo 3):**
- **Node 24 em vez de 22:** o 24 é o LTS ativo na data de implementação; o 22 já está em manutenção.
- **`cacheComponents` desligado:** o template do Next.js 16.5 vem com Cache Components ligado. Segundo a documentação
  instalada, nesse modo um `notFound()` executado em tempo de requisição responde HTTP 200, e o RF16 exige 404. Como todas
  as telas leem o banco a cada requisição, o cache não traria ganho, então foi desligado.
- **Sem Google Fonts:** usamos a fonte do sistema. O build não depende de baixar fontes, e a página não referencia serviços externos.
- **Datas do banco como texto `AAAA-MM-DD`:** o driver `pg` está configurado para não converter `date` em `Date`,
  o que evita erros de um dia causados por fuso horário.

**Decisões da Tela 1 (passo 4):**
- **Filtros como `<form method="get">` renderizado no servidor**, sem JavaScript no cliente: o próprio navegador monta a URL
  (RF07). A página redireciona para a forma canônica da URL, sem campos vazios nem valores inválidos.
- **Ordenação de texto sem acento e sem maiúsculas** (`f_unaccent(lower(...))`): o Postgres da imagem Alpine ordena
  pelos bytes ("Zeca" < "Álvaro"), o que foi verificado na prática.
- **Nome social:** quando existe, ele é o nome exibido e o usado na ordenação. A busca encontra tanto o nome social quanto o de registro.
- **Página fora do intervalo** (RF06) responde com um redirecionamento para a última página válida, e não com a última página servida em silêncio.

**Decisões da Tela 2 (passo 5):**
- **"Voltar" (RF17) via parâmetro `voltar`** com a query string da lista. Ele é relido e revalidado como filtros, então só pode gerar um link
  para `/colaboradores` (sem redirecionamento aberto). Os links para outras fichas (gestor, subordinados) preservam o mesmo `voltar`.
- **Subordinados diretos** listam só quem não está desligado. Os desligados aparecem apenas como contagem ("+ N ex-subordinados").
- **Id da URL** só é aceito como inteiro positivo de até 9 dígitos (cabe em `int4`). Qualquer outro valor vira 404 sem chegar ao banco.

**Decisões da Tela 3 (passo 6):**
- **Período em meses** (`de`/`ate` = `AAAA-MM`; padrão: os 12 meses que terminam no mês da data de referência). O fim de cada mês
  é limitado à data de referência, o mês final não pode passar dela, e o período tem no máximo 120 meses.
- **Departamento e unidade com seleção única** no painel (na lista, a seleção é múltipla). É suficiente para os recortes do RF18 e mantém os títulos legíveis.
- **Cálculo dividido:** o SQL devolve a população ativa na data final e a série mensal. As distribuições e os cartões são agregados por
  funções puras (`src/lib/kpis.ts`), que reutilizam `calculos.ts` (faixas, idade, turnover) e são testadas sem banco.
- **Salário médio** usa o salário atual (ou o último, para desligados); o histórico salarial por data não é reconstruído. É uma limitação documentada na tela.
- **Gráficos** seguem um guia de visualização: série única sem legenda, duas séries com legenda e cores dos slots 1–2 de uma paleta
  validada para daltonismo, distribuições em barras horizontais de um só tom (faixas na ordem natural), marcações de eixo
  "redondas", tooltip em todos os gráficos e a tabela de dados de cada gráfico.

**Correção no seed (passo 6):** a data de admissão era sorteada como `ref − D·u^1.6`, cuja densidade cresce sem limite perto da
referência. O último mês, com só 17 dias, tinha o maior número de admissões, o que foi percebido no gráfico de admissões. A amostragem agora segue uma
taxa de contratação com crescimento exponencial (`CRESCIMENTO_CONTRATACOES = 4`: a taxa atual é 4× a da fundação).
Os números das verificações anteriores (769 ativos e 231 desligados) são da versão antiga; os atuais são 734 e 266.

## 6. Visão geral e fluxo de dados

```
docker compose up
  ├─ db    (postgres)  ── na 1ª subida executa db/init/*.sql: esquema, extensões e usuário somente leitura
  ├─ seed  (python)    ── espera o db ficar saudável → TRUNCATE + INSERT dos dados fictícios → encerra
  └─ app   (next.js)   ── espera o seed terminar → conecta com o usuário somente leitura → porta 3000

Navegador ──HTTP──> app (Server Components) ──SQL parametrizado──> db
```

- As telas são *Server Components*: leem os `searchParams` da URL (RF07), chamam funções de consulta em
  `src/lib/consultas/` e renderizam o HTML no servidor. Somente os controles interativos (formulário de filtros,
  gráficos) são *Client Components*.
- Os filtros mudam a URL; a página é renderizada de novo no servidor com a nova consulta. Por isso não há
  estado de filtros duplicado no cliente.
- A aplicação usa o usuário `headcount_leitura`, que tem apenas `SELECT`. O seed usa o usuário dono do esquema.

## 7. Estrutura de pastas e responsabilidades

| Caminho | Responsabilidade | Depende de | RF |
|---|---|---|---|
| `docker-compose.yml` | Orquestra `db`, `seed` e `app`, com *healthcheck* e ordem de subida. | `.env` | todos |
| `.env.example` | Variáveis fictícias (senhas de exemplo, `QTD_COLABORADORES`, `SEED`, `DATA_REFERENCIA`). | — | — |
| `db/init/01_schema.sql` | Extensões, tabelas, *constraints* e índices. | — | todos |
| `db/init/02_usuarios.sh` | Cria o usuário somente leitura com a senha vinda do `.env`. | 01 | RNF02 |
| `seed/gerar_dados.py` | Gera e insere os dados fictícios (seção 9). | Faker, psycopg | base para todos |
| `seed/tests/` | pytest: determinismo e regras de consistência. | seed | RF-S01–S04 |
| `app/src/lib/db.ts` | *Pool* de conexões `pg` (*singleton*). | `pg` | — |
| `app/src/lib/filtros.ts` | Converte `searchParams` ⇄ objeto de filtros validado (tipos, valores permitidos, página, ordenação). | — | RF03–RF08, RF18 |
| `app/src/lib/consultas/colaboradores.ts` | `listarColaboradores(filtros)` → `{ linhas, total }`; `opcoesDeFiltro()`. | db, filtros | RF01–RF06 |
| `app/src/lib/consultas/ficha.ts` | `buscarFicha(id)` → colaborador, gestor, subordinados, movimentações, ou `null`. | db | RF11–RF16 |
| `app/src/lib/consultas/kpis.ts` | `calcularKpis(filtrosKpi)` → cartões e séries dos gráficos. | db | RF18–RF20 |
| `app/src/lib/calculos.ts` | Funções puras: tempo de casa, idade, turnover, faixas etárias e de tempo de casa. | — | RF13, RF19, RF20 |
| `app/src/lib/formatacao.ts` | Funções puras: máscara de CPF, datas `dd/mm/aaaa`, moeda R$. | — | RF11, RF12 |
| `app/src/app/colaboradores/page.tsx` | Tela 1. | consultas, componentes | RF01–RF10 |
| `app/src/app/colaboradores/[id]/page.tsx` | Tela 2; chama `notFound()` quando a ficha não existe. | consultas | RF11–RF17 |
| `app/src/app/kpis/page.tsx` | Tela 3. | consultas, gráficos | RF18–RF20 |
| `app/src/components/` | `TabelaColaboradores`, `PainelFiltros`, `Paginacao`, `SecaoFicha`, `LinhaDoTempo`, `CartaoKpi`, `Grafico*`. | — | — |
| `app/tests/` | Vitest: unitários (`calculos`, `formatacao`, `filtros`) e integração (consultas contra o banco gerado com seed fixa). | — | todos |

## 8. Modelo de dados

```
departamentos (id PK, nome UNIQUE, sigla, centro_custo)
cargos        (id PK, titulo, nivel, salario_min, salario_max)        -- nivel: enum
unidades      (id PK, nome, cidade, uf CHAR(2))
colaboradores (
  id PK, matricula UNIQUE, nome_completo, nome_social NULL, cpf UNIQUE CHAR(11),
  data_nascimento, genero, escolaridade, pcd BOOLEAN,
  email_corporativo UNIQUE, telefone,
  departamento_id FK, cargo_id FK, unidade_id FK, gestor_id FK→colaboradores NULL,
  tipo_contrato, regime_trabalho, jornada_semanal_horas, salario NUMERIC(12,2),
  data_admissao, data_desligamento NULL, motivo_desligamento NULL, status,
  CHECK (data_desligamento IS NULL OR data_desligamento > data_admissao),
  CHECK ((status = 'Desligado') = (data_desligamento IS NOT NULL)),
  CHECK (gestor_id <> id)
)
movimentacoes (
  id PK, colaborador_id FK, data, tipo,
  cargo_anterior_id NULL, cargo_novo_id NULL,
  departamento_anterior_id NULL, departamento_novo_id NULL,
  salario_anterior NULL, salario_novo NULL
)
```

- Os campos de domínio fechado (`nivel`, `genero`, `tipo_contrato`, `regime_trabalho`, `status`, `tipo` da
  movimentação) são `ENUM`s do PostgreSQL. Assim, o banco recusa valores inválidos e as opções dos filtros saem
  dos próprios enums.
- Índices: `colaboradores(status)`, `(departamento_id)`, `(unidade_id)`, `(cargo_id)`, `(gestor_id)`,
  `(data_admissao)`, `(data_desligamento)`, `movimentacoes(colaborador_id, data)`, e um índice de expressão com
  `unaccent(lower(nome_completo))` para a busca (RF02).
- As regras que não cabem em um `CHECK` (gestor sem ciclos e de nível superior, salário na faixa, idade mínima)
  são garantidas pelo seed e verificadas nos testes (RF-S02).

### Regras de cálculo adotadas
- **Data de referência:** variável `DATA_REFERENCIA` (padrão: data atual). Em testes e no seed, ela é fixa,
  o que torna os resultados determinísticos.
- **Headcount numa data `d`:** `data_admissao ≤ d AND (data_desligamento IS NULL OR data_desligamento > d)`.
  Férias e Afastado contam como headcount; só o desligamento remove a pessoa.
- **Departamento e unidade nos KPIs históricos:** usa-se o departamento e a unidade **atuais** (ou o último, no caso
  de desligados). É uma simplificação que fica documentada como limitação: transferências não redistribuem o
  histórico.

## 9. Componente de geração de dados (seed)

| ID | Requisito | Critério de aceitação |
|---|---|---|
| RF-S01 | Gerar `QTD_COLABORADORES` pessoas (padrão 1000), junto com departamentos, cargos, unidades e movimentações. | `SELECT count(*) FROM colaboradores` = N. |
| RF-S02 | Respeitar as regras de consistência: idade mínima na admissão (16 para estágio, 18 para os demais), salário na faixa do cargo, gestor de nível superior (exceto os diretores de área, que respondem ao CEO, também de nível Diretor) e sem ciclos, uma única raiz na hierarquia, nenhum colaborador não desligado com gestor desligado, primeira movimentação = Admissão, desligado ⇔ movimentação de Desligamento como a última, contrato de Estágio ⇔ cargo de nível Estagiário, e situação atual igual à da última movimentação. | As 12 consultas de verificação em `seed/tests/test_seed.py` retornam 0 violações. |
| RF-S03 | Ser determinístico, com `SEED` e `DATA_REFERENCIA` fixas. | Duas execuções produzem um *dump* idêntico. |
| RF-S04 | Ser idempotente: `TRUNCATE ... RESTART IDENTITY` antes de inserir, tudo dentro de uma transação. | Rodar duas vezes não duplica registros. |

**Estratégia de geração (resumo):** criar departamentos, unidades e cargos fixos → gerar a hierarquia de cima para
baixo (diretores → gerentes → coordenadores → demais), atribuindo gestores do nível acima → sortear as datas de
admissão nos últimos ~12 anos, com mais admissões recentes → aplicar ~15–20% de desligamentos (com mais
desligamentos no primeiro ano de casa) → gerar promoções e reajustes intermediários → definir o status atual
(pequenas frações em Férias e Afastado).

## 10. Requisitos não funcionais

| ID | Requisito |
|---|---|
| RNF01 | Reprodutibilidade: `cp .env.example .env && docker compose up` sobe tudo, sem instalar nada além do Docker. |
| RNF02 | Somente leitura: a aplicação conecta com um usuário que tem apenas `SELECT`. |
| RNF03 | Desempenho: com 5.000 colaboradores, a lista e o painel respondem em menos de 1 s em uma máquina de desenvolvimento. |
| RNF04 | Filtros, ordenação e paginação são feitos no SQL (`LIMIT/OFFSET`, `count(*) OVER()`), nunca no cliente. |
| RNF05 | Toda entrada do usuário vai como parâmetro (`$1`, `$2`…). A ordenação usa uma lista de colunas permitidas, sem interpolar texto do usuário. |
| RNF06 | Somente dados fictícios; nenhuma credencial real versionada (só `.env.example`). |
| RNF07 | Interface em pt-BR: datas `dd/mm/aaaa` e valores em R$. |

## 11. Ordem de implementação (próximas etapas)

1. `docker-compose.yml` + `db/init` → o banco sobe com o esquema.
2. Seed + testes pytest → o banco fica populado e validado.
3. Esqueleto Next.js + `db.ts` + `formatacao.ts`/`calculos.ts` com testes Vitest.
4. Tela 1 (lista) + `filtros.ts`.
5. Tela 2 (ficha).
6. Tela 3 (KPIs).
7. Testes de integração, README e evidências (capturas).

A ordem segue as dependências: cada etapa usa os dados e as funções da anterior e pode ser verificada antes de seguir.
