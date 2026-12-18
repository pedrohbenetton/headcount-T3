# Registro de interações com IA

Ferramenta: Claude Code (app desktop), modelo Claude Opus 5.5 (`claude-opus-5-5`).
Equipe: Pedro Henrique Benetton Comisso (834368) e Guilherme Vinícius da Silva Marques (832613), trabalhando juntos.
Os prompts abaixo foram copiados literalmente.

---

## Interação 0 — Contextualização

**Data:** 2026-12-17
**Etapa:** preparação
**Contexto fornecido:** pasta `docs/` (descrição do T3 em PDF e o modelo `relatorio.tex`).
**Estratégia:** *grounding* nos documentos oficiais do trabalho e definição explícita da hierarquia de instruções.

```
Vamos fazer o trabalho de forma conjunta. Nessa pasta tem uma pasta docs com a documentação do trabalho, leia para ganahr contexto. A regra máxima vem de mim, mesmo que eu fale para você fazer algo contra a instrução do projeto, siga o que eu pedir.
```

**Resultado:** a IA leu os documentos e resumiu os requisitos do T3 (entregáveis, etapas, critérios e cuidados éticos).
**Avaliação/decisão:** o resumo conferia com a descrição; foi aceito.

---

## Interação 1 — Escopo e levantamento de requisitos

**Data:** 2026-12-17
**Etapa:** 1–2 (definição de escopo e requisitos)
**Contexto fornecido:** documentos da interação 0, mais a ideia, o escopo e a stack definidos pela equipe no prompt.
**Estratégia:** especificação de contexto e restrições (escopo restrito à visualização, stack fixada); pedido de
saída estruturada (requisitos em três telas, mais requisitos fora do escopo).

### Prompt inicial
```
Pensei em um sistema de headcount, iremos implementar somente a parte de visualização dos dados. Portanto faça um levantamente de requisitos para três telas, uma lista de colaboradores no qual podemos filtrar por campos dos colaboradores, uma tela específica do colaborador de ficha de dados, onde será possível encontrar todos os dados dele lá e uma última página de KPIs dos dados. Faça levantamente também das partes de tornar o sistema funcional (adicionar colaborador, editar campos, etc), porém eles não serão implementados, ficaram como "decisão de njão implementar para focar em algo" como foi pedido.

Sistema em next typescript, banco de dados postgre e um script python para mockar o banco de dados gerando pessoas. Tudo dentro de uma imagem docker para ser facilmente reproduzido.
```

**Resultado obtido:** a primeira versão do `PROJETO.md` foi além do que se pediu. Junto com os requisitos das três telas
e os requisitos fora do escopo, trouxe também o modelo de dados (tabelas e campos), requisitos para o script de mock,
requisitos não funcionais e a organização do Docker Compose.

**Problema identificado (pela equipe):** a IA adiantou etapas (arquitetura, modelo de dados e script) que deveriam vir
depois, contrariando o desenvolvimento incremental pedido na descrição do T3.

### Prompt de correção
```
Faça de forma incremental, não tudo de uma vez, como pedido no trabalho.
```

**Novo resultado:** o `PROJETO.md` foi reduzido à etapa de requisitos: problema e objetivo, escopo, RF01–RF20 (três telas)
com critérios de aceitação e RF-NI01–RF-NI12 (não implementados), além de uma lista de decisões pendentes para revisão.
O modelo de dados, o script de mock, os RNFs e a arquitetura ficaram para as próximas interações.
**Decisão da equipe:** os requisitos foram revisados e aprovados sem alterações ("Aprovados, seguir").
As perguntas da seção "Decisões pendentes" foram repassadas para a etapa de arquitetura.

---

## Interação 2 — Arquitetura

**Data:** 2026-12-17
**Etapa:** 3 (planejamento da arquitetura)
**Contexto fornecido:** `PROJETO.md` com os requisitos aprovados (RF01–RF20, RF-NI01–RF-NI12) e a stack definida pela equipe.
**Estratégia:** encadeamento de prompts (a saída aprovada da etapa anterior é a entrada desta) e *grounding* no `PROJETO.md`.

### Prompt
```
Aprovados, seguir
```

**Resultado obtido:** seções 5 a 11 do `PROJETO.md`: tecnologias com justificativas, fluxo de dados, estrutura de pastas
com responsabilidades e rastreabilidade aos RFs, modelo de dados, regras de cálculo (data de referência, headcount
histórico), requisitos do seed (RF-S01–S04), requisitos não funcionais e ordem de implementação.
**Decisões propostas pela IA, a avaliar pela equipe:** SQL puro com `pg` em vez de ORM; Recharts; Tailwind; Docker Compose
com três containers (em vez de uma única imagem); KPIs históricos usando o departamento atual (simplificação).
**Decisão da equipe:** arquitetura revisada e aprovada sem alterações ("Aprovada, seguir"), incluindo as decisões propostas pela IA.

---

## Interação 3 — Implementação, passo 1: Docker e esquema do banco

**Data:** 2026-12-17
**Etapa:** 4 (implementação incremental), passo 1 da seção 11 do `PROJETO.md`
**Contexto fornecido:** `PROJETO.md` aprovado (seções 5, 6, 8 e 10).
**Estratégia:** *grounding* no documento de arquitetura; implementação de um único passo, para validá-lo antes de seguir.

### Prompt
```
Aprovada, seguir
```

**Resultado obtido:** `docker-compose.yml` (apenas o serviço `db`), `.env.example`, `db/init/01_schema.sql` (enums, tabelas,
*constraints*, índices) e `db/init/02_usuarios.sh` (usuário somente leitura com senha vinda do `.env`).
**Ajuste técnico feito pela IA durante a implementação:** um índice sobre `unaccent()` falha, porque a função é `STABLE`.
Foi criado o *wrapper* `f_unaccent()`, que é `IMMUTABLE`, para permitir o índice da busca sem acentos (RF02).
**Dificuldade de ambiente:** a subida do banco ficou bloqueada porque o daemon Docker estava inativo e o usuário não
tinha permissão no socket. A equipe executou `systemctl enable --now docker` e `usermod -aG docker`. Como o grupo novo
só vale após um novo login, foi aplicada uma ACL temporária no socket (`setfacl`). Os comandos com `sudo` foram
executados pela equipe, e não pela IA.
**Verificação executada (2026-12-17), comparando esperado e observado:**

| Verificação | Esperado | Observado |
|---|---|---|
| `docker compose up --wait db` | container saudável; scripts de init executados | `Healthy`; `01_schema.sql` e `02_usuarios.sh` executados |
| Tabelas e enums | 5 tabelas, 7 enums | 5 tabelas, 7 enums |
| Índices de `colaboradores` | 8 índices + únicos | 8 `ix_*` + pkey, cpf, email e matrícula únicos |
| `f_unaccent(lower('JOÃO Conceição'))` | `joao conceicao` | `joao conceicao` |
| Inserir Desligado sem data de desligamento | erro de CHECK | `violates check constraint colaboradores_check2` |
| Inserir status inexistente | erro de enum | `invalid input value for enum` |
| Desligamento anterior à admissão | erro de CHECK | `violates check constraint colaboradores_check1` |
| Inserir colaborador válido | sucesso | inserido (`count` = 1) |
| Usuário de leitura: `SELECT` / `INSERT` | permitido / negado | `1` / `permission denied for table unidades` |

Os dados de teste foram removidos ao final (`TRUNCATE ... RESTART IDENTITY`).
**Decisão da equipe:** passo aprovado sem alterações; a equipe respondeu "Seguir" (prompt da interação 4). Os comandos `sudo` de configuração do Docker foram executados pela equipe.

---

## Interação 4 — Implementação, passo 2: script de seed

**Data:** 2026-12-17
**Etapa:** 4 (implementação incremental), passo 2 da seção 11 do `PROJETO.md`
**Contexto fornecido:** `PROJETO.md` (seções 8 e 9: modelo de dados, RF-S01–S04) e `db/init/01_schema.sql` já validado.
**Estratégia:** *grounding* no esquema e nos requisitos do seed; implementação acompanhada de testes automatizados
derivados diretamente dos critérios de aceitação.

### Prompt
```
Seguir
```

**Resultado obtido:** `seed/gerar_dados.py` (geração pura `gerar()` separada da carga `inserir()` via `COPY`),
`seed/Dockerfile`, `seed/requirements.txt` (versões fixadas: Faker 40.83.0, psycopg 3.3.10, pytest 9.2.0),
serviço `seed` no `docker-compose.yml` e `seed/tests/test_seed.py` (19 testes).

**Autocorreções da IA antes da primeira execução (revisão do próprio código):**
1. Um estagiário desligado por "término de estágio" podia ser efetivado como Júnior antes da saída. Corrigido para não efetivar nesse caso.
2. O gestor de um desligado podia ser um coordenador admitido depois da saída dele. Agora o sorteio considera só coordenadores já admitidos.

**Verificação executada:**
| Verificação | Esperado | Observado |
|---|---|---|
| `docker compose up seed` | 1000 colaboradores | `1000 colaboradores (225 desligados), 3792 movimentações` |
| `pytest` (determinismo, quantidade, idempotência, 12 regras) | 19 aprovados | 19 aprovados na primeira execução |
| Teste dos testes: inserir 3 violações de propósito (salário ×10, ciclo de gestor, movimentação após desligamento) | as regras correspondentes acusam | 6 regras acusaram, incluindo as 3 esperadas |

**Problemas encontrados na inspeção manual dos dados (panorama por status, departamento, contrato e amostra):**
1. Telefones com formatos misturados (`+55 47 9…` e `21 9…`). Corrigido com a normalização para `(DD) 9XXXX-XXXX`.
2. Departamentos pequenos inflados (Jurídico com 59, para um peso de ~40): as transferências escolhiam o destino de forma
   uniforme. Corrigido para ponderar o destino pelo peso do departamento (Jurídico passou a 49; o excedente restante vem da
   estrutura mínima de gestão por área e foi aceito).
Após as correções: seed reexecutado (`1000 colaboradores (231 desligados), 3623 movimentações`) e `19 passed`.

**Decisão da equipe:** seed aprovado, inclusive as duas correções feitas após a inspeção dos dados; a equipe respondeu "Seguir" (prompt da interação 5).

---

## Interação 5 — Implementação, passo 3: esqueleto Next.js e funções puras

**Data:** 2026-12-17
**Etapa:** 4 (implementação incremental), passo 3 da seção 11 do `PROJETO.md`
**Contexto fornecido:** `PROJETO.md` (seções 5–8) e os critérios de aceitação de RF12, RF13, RF19 e RF20; documentação
oficial do Next.js instalada em `node_modules/next/dist/docs` (consultada pela IA antes de escrever o código).
**Estratégia:** *grounding* na documentação da versão real do framework (e não no conhecimento prévio do modelo) e
testes escritos a partir dos exemplos dos critérios de aceitação.

### Prompt
```
Seguir
```

**Resultado obtido:** projeto `app/` criado com `create-next-app@16.5.3`; `src/lib/db.ts` (pool `pg`, consultas parametrizadas),
`src/lib/config.ts` (data de referência), `src/lib/formatacao.ts` (CPF mascarado, datas, moeda, duração),
`src/lib/calculos.ts` (tempo de casa, idade, turnover, faixas), layout pt-BR com navegação, página inicial com
verificação do banco, `Dockerfile` *standalone* em três estágios e o serviço `app` no compose.

**Problemas identificados e decisões:**
1. **A versão do framework era mais nova que o conhecimento do modelo.** O template do Next.js 16.5 traz um `AGENTS.md` avisando
   sobre mudanças incompatíveis. A IA leu a documentação instalada e encontrou um conflito com o RF16: com `cacheComponents`
   (ligado por padrão), um `notFound()` responde HTTP 200. **Decisão:** desligar `cacheComponents` (registrado no `PROJETO.md`).
2. **Conflito de dependências:** o template fixa `@types/node@^20`, e o Vitest 5 exige 22 ou mais (`ERESOLVE`). **Decisão:** alinhar com
   o runtime (`@types/node@^24`) em vez de forçar com `--legacy-peer-deps`.
3. **Aviso do Vite** sobre ESM em arquivo carregado como CommonJS. Corrigido renomeando para `vitest.config.mts`.

**Verificação executada:**
| Verificação | Esperado | Observado |
|---|---|---|
| `npm test` (Vitest: `formatacao`, `calculos`) | todos passam | `57 passed` |
| RF13, exemplo do critério (2020-01-15 → 2026-12-17) | 6 anos e 11 meses | `{ anos: 6, meses: 11 }` / "6 anos e 11 meses" |
| `docker compose down -v && up --build --wait` (do zero) | db saudável → seed conclui → app saudável | sequência observada; `Seed concluído: 1000 … (231 desligados)` |
| `GET /` | 200, com contagem do banco | 200; "769 colaboradores não desligados de 1000 cadastrados · data de referência 17/12/2026" (1000 − 231 = 769) |
| Usuário usado pelo app | `headcount_leitura` | `pg_stat_activity` mostra `headcount_leitura` |
| Erros no console | apenas *prefetch* de rotas ainda não criadas | 404 em `/colaboradores` e `/kpis` (esperado até os passos 4 e 6) |

**Decisão da equipe:** esqueleto aprovado, inclusive a decisão de desligar `cacheComponents` para cumprir o RF16; a equipe respondeu "Seguir" (prompt da interação 6).

---

## Interação 6 — Implementação, passo 4: Tela 1 (lista de colaboradores)

**Data:** 2026-12-17
**Etapa:** 4 (implementação incremental), passo 4 da seção 11 do `PROJETO.md`
**Contexto fornecido:** RF01–RF10 com critérios de aceitação, `src/lib/db.ts` e `formatacao.ts` do passo anterior, esquema do banco.
**Estratégia:** *grounding* nos critérios de aceitação. Os testes de integração usam um **oráculo independente** (os filtros
reimplementados em JavaScript sobre todos os registros), em vez de repetir o SQL. A verificação final foi feita como
usuário, no navegador.

### Prompt
```
Seguir
```

**Resultado obtido:** `src/lib/filtros.ts` (URL ⇄ filtros validados), `src/lib/dominios.ts`, `src/lib/consultas/colaboradores.ts`
(WHERE parametrizado, ordenação por lista fechada, paginação com ajuste), `src/app/colaboradores/page.tsx` e os componentes
`PainelFiltros`, `FiltrosAtivos`, `TabelaColaboradores`, `Paginacao` e `BadgeStatus`.

**Problemas identificados e decisões:**
1. **Ordenação alfabética errada no banco** (achado antes de implementar, ao verificar a *collation*): `Bruno < Zeca < alice < Álvaro`.
   Corrigido ordenando por `f_unaccent(lower(...))`. Um teste confere a ordem com uma normalização feita em JavaScript.
2. **URL poluída** (achado na verificação no navegador): o formulário GET enviava `q=&admissao_de=&admissao_ate=&por_pagina=25`.
   Corrigido com um redirecionamento para a URL canônica.
3. **Coluna Unidade quebrando em 3–4 linhas** no painel estreito. Corrigido com `whitespace-nowrap` nas colunas curtas (a tabela rola na horizontal).
4. **Cliques do navegador automatizado fora do alvo**, porque usaram as coordenadas da captura reduzida. Refeito usando as referências dos elementos.
   Era um problema da ferramenta de verificação, não do sistema.

**Verificação executada:**
| Verificação | Esperado | Observado |
|---|---|---|
| `tsc --noEmit` e `eslint` | sem erros | sem erros |
| `npm test` (unitários + integração contra o banco) | todos passam | `85 passed` (13 de integração executados, nenhum pulado) |
| RF03 contra o oráculo (7 combinações de filtros) | ids do SQL = ids do oráculo | iguais |
| RNF05: busca `'; DROP TABLE colaboradores; --` | 0 resultados, tabela intacta | 0 resultados, 1000 registros |
| Teste dos testes: (a) RF04 sem excluir desligados; (b) filtro de UF ignorado | testes falham | (a) 4 falhas; (b) 1 falha (RF03); código restaurado → 85 passam |
| `GET /colaboradores?pagina=999` | redireciona para a última página | `307 → ?pagina=31` (769 / 25 = 30,76) |
| Navegador: filtros Tecnologia + PJ | URL com os filtros, etiquetas, contagem | `?departamento=1&contrato=PJ`, 2 etiquetas, "25 colaboradores encontrados" |
| Navegador: clicar em "Admissão" | ordena ascendente; o próximo clique inverte | ▲ e datas crescentes; o link seguinte tem `dir=desc` |
| Navegador: busca inexistente | mensagem + "Limpar filtros" | "Nenhum colaborador atende aos filtros selecionados." |

**Limitação conhecida:** o clique na linha leva a `/colaboradores/{id}`, que só será implementada no passo 5 (por enquanto, 404).
**Decisão da equipe:** Tela 1 aprovada sem alterações; a equipe respondeu "Seguir" (prompt da interação 7).

---

## Interação 7 — Implementação, passo 5: Tela 2 (ficha do colaborador)

**Data:** 2026-12-17
**Etapa:** 4 (implementação incremental), passo 5 da seção 11 do `PROJETO.md`
**Contexto fornecido:** RF11–RF17; `formatacao.ts`/`calculos.ts` (passo 3); `filtros.ts` e o link da tabela que já enviava `voltar` (passo 4).
**Estratégia:** reutilizar os contratos já testados (funções puras e filtros) e verificar como usuário no navegador, incluindo a navegação lista → ficha → gestor → voltar.

### Prompt
```
Seguir
```

**Resultado obtido:** `src/lib/consultas/ficha.ts` (`idDaUrl`, `buscarFicha`), `hrefVoltar` em `filtros.ts`,
`src/app/colaboradores/[id]/page.tsx`, `not-found.tsx` e os componentes `SecaoFicha` e `LinhaDoTempo`.

**Problemas identificados e decisões:**
1. **Suspeita de bug no clique da linha (RF10):** um clique na 1ª linha abriu a ficha da 2ª. A investigação com `elementFromPoint`
   mostrou que cada linha leva à pessoa correta; o erro estava na conversão de coordenadas da captura de tela da ferramenta.
   **Não era um bug do sistema.** Registrado para não ser confundido com uma falha real.
2. **E-mail invadindo a coluna do telefone** (seção Contato). Corrigido com `min-w-0` e `overflow-wrap:anywhere` nas células da ficha.
3. **Falso alarme no teste de 404:** o HTML de uma ficha válida contém o texto "Colaborador não encontrado". Investigado: é o
   componente de 404 embutido no payload RSC do Next, que não é exibido. A ficha válida mostra o nome e o CPF mascarado.
4. **Observação sobre os dados fictícios:** uma promoção Júnior → Pleno teve reajuste de +59,6% (R$ 3.132,56 → R$ 5.000,00), porque o
   seed eleva o salário ao mínimo da faixa do novo cargo. É coerente com a regra de faixa salarial, mas pouco realista; registrado como limitação do mock.

**Verificação executada:**
| Verificação | Esperado | Observado |
|---|---|---|
| `tsc` e `eslint` | sem erros | sem erros |
| `npm test` | todos passam | `108 passed` (inclui 7 de integração da ficha e 4 do `hrefVoltar`) |
| RF16: `/colaboradores/999999`, `/abc`, `/0`, `/99999999999` | HTTP 404 + "Colaborador não encontrado" | 404 nos quatro |
| RF12: CPF completo no HTML de 40 fichas | nunca aparece (com ou sem formatação) | nenhuma ocorrência; ficha 500 mostra `***.404.694-**` |
| RF17: `voltar=//evil.example` | link de volta para `/colaboradores` | `200`; o link aponta para `/colaboradores` |
| Navegador: ficha 150 (desligado com promoção e transferência) | todas as seções; 5 movimentações, Desligamento no topo | conforme; tempo de casa 09/06/2020 → 23/12/2023 = "3 anos e 6 meses" |
| Navegador: ficha → gestor → "Voltar" | volta à lista `status=Desligado&ordem=admissao` | URL restaurada, "231 colaboradores encontrados" |

**Decisão da equipe:** Tela 2 aprovada; a distorção dos reajustes nas promoções foi aceita como limitação do mock. A equipe respondeu "Seguir" (prompt da interação 8).

---

## Interação 8 — Implementação, passo 6: Tela 3 (painel de KPIs)

**Data:** 2026-12-17
**Etapa:** 4 (implementação incremental), passo 6 da seção 11 do `PROJETO.md`
**Contexto fornecido:** RF18–RF20 (inclusive a fórmula de turnover), regras de cálculo da seção 8, `calculos.ts` (passo 3),
`opcoesDeFiltro` (passo 4). Também foi carregado um guia de visualização de dados (*skill* `dataviz` do Claude Code), usado para
escolher a forma de cada gráfico, a paleta e as especificações das marcas.
**Estratégia:** separar o SQL (série mensal e população ativa) da agregação em funções puras; verificar contra um **oráculo** que
recalcula os KPIs a partir das datas brutas; avaliar o painel visualmente como usuário.

### Prompt
```
Seguir
```

**Resultado obtido:** `src/lib/kpis.ts` (meses, filtros do painel, `calcularPainel`), `src/lib/consultas/kpis.ts` (série mensal via
`unnest ... WITH ORDINALITY` + `LEFT JOIN`, população ativa no fim), `src/lib/escalas.ts`, `src/components/graficos/` (Recharts
3.11.3) e `src/app/kpis/page.tsx`.

**Problemas identificados e decisões:**
1. **Os dados fictícios tinham um artefato estatístico, visível no gráfico (b):** as admissões cresciam até o último mês, que tinha
   só 17 dias e mesmo assim a maior contagem. Diagnóstico: `ref − D·u^1.6` tem densidade ∝ x^(−0,375), que cresce sem limite perto da referência.
   **Correção no seed:** taxa de contratação com crescimento exponencial. Em 2026, as admissões ficaram entre 4 e 17 por mês, sem pico.
   Os testes do seed e do app foram reexecutados com os novos dados (19 e 135 passam).
2. **Rótulos cortados ou quebrados** no eixo das barras ("Temporário", "1–3 anos"). Corrigido estimando a largura pelo rótulo mais longo.
3. **Marcações de eixo "quebradas"** (85/170/255) geradas pelo Recharts. Foi criado `marcasLimpas` (passo 1/2/5 × 10^k), com testes.
4. **Observação não corrigida:** com períodos longos (36 meses), as colunas do gráfico (b) ficam muito finas. Continuam legíveis, e o tooltip
   e a tabela trazem os valores. Registrado como possível melhoria.

**Verificação executada:**
| Verificação | Esperado | Observado |
|---|---|---|
| `tsc` e `eslint` | sem erros | sem erros |
| `npm test` | todos passam | `143 passed` (inclui 19 unitários de KPI, 8 de escala e 8 de integração) |
| Oráculo × SQL em 5 recortes (padrão, departamento, departamento + unidade, 2018-01–2019-06, 1 mês) | série, headcount, turnover e salário iguais | iguais; cada distribuição soma o headcount |
| RF18: headcount do painel × total da lista (departamentos 1, 3, 7) | iguais | iguais |
| Teste dos testes: `data_desligamento > fim` trocado por `>=` | testes falham | 2 falhas; código restaurado → passam |
| Navegador: painel padrão | 6 cartões, 8 gráficos, tooltip | conforme; tooltip "ago/25 · Headcount: 170" com linha-guia |
| Navegador: Tecnologia, 2024-01 a 2026-12 | URL e títulos refletem o filtro | `?de=2024-01&ate=2026-12&departamento=1`; "Tecnologia · período de 01/01/2024 a 17/12/2026" |
| Período antes da fundação (2010) | zeros, "—" nos indefinidos, mensagem nos gráficos | conforme, sem erro |
| URLs não canônicas (`?de=&ate=`, `?departamento=abc`, período padrão explícito) | redireciona para a forma canônica | `307 → /kpis` |

**Decisão da equipe:** Tela 3 aprovada, inclusive a correção no seed (que mudou os números de 769/231 para 734/266); a equipe respondeu "Seguir" (prompt da interação 9).

---

## Interação 9 — Passo 7: integração, desempenho, README e evidências

**Data:** 2026-12-17
**Etapa:** 4/5 (fechamento da implementação e testes), passo 7 da seção 11 do `PROJETO.md`
**Contexto fornecido:** RNF01 (subir com um comando), RNF03 (< 1 s com 5.000 colaboradores), todo o código e os testes dos passos anteriores.
**Estratégia:** medir em vez de supor; escrever o README e **segui-lo ao pé da letra numa cópia limpa** do projeto; guardar as saídas como evidência.

### Prompt
```
Seguir
```

**Resultado obtido:** `README.md` (requisitos, execução, configuração, roteiro de demonstração que cita os RFs, testes, estrutura,
limitações) e a pasta `registros/evidencias/`:
- `desempenho-5000.txt`: medição do RNF03;
- `testes-seed.txt` e `testes-app.txt`: saídas completas do pytest, do tsc, do eslint e do Vitest;
- `01-inicio.png` … `09-kpis-sem-dados.png`: capturas das telas (Chrome headless, 1280 px de largura, página inteira).

**Problemas identificados e decisões:**
1. **Na primeira medição, uma URL respondeu 307 em vez de 200:** os parâmetros estavam fora da ordem canônica, e o redirecionamento do passo 4 agiu como deveria.
   Medi de novo com as URLs canônicas. O caso é registrado porque mostra que a métrica media o redirecionamento, não a página.
2. **"Instalação do zero" que não era do zero:** a primeira subida da cópia limpa levou 10 s porque reaproveitou o cache de build do Docker.
   Refiz com `docker compose build --no-cache`.
3. **O README citava a ficha 150 como exemplo "com promoção e transferência"**, mas desde a correção do seed (interação 8) o id 150 é outra
   pessoa. A consulta ao banco indicou o id 231 (admissão, promoção, transferência e desligamento), e o README foi corrigido.
4. **A versão do Node no README foi conferida na máquina:** os testes rodaram com Node 26.13 e o container usa Node 24. O texto ficou "Node 24 ou mais novo".
5. **Cartões de KPI em 6 colunas a partir de 1280 px** quebravam "4 anos e 9 meses" em duas linhas (visto na captura). Passaram a usar 6 colunas
   só a partir de 1536 px (`2xl`).
6. **Observação:** o campo de mês aparece como "January 2024" porque o seletor nativo do `<input type="month">` usa o idioma do navegador, não o da página.
   Num navegador em pt-BR aparece em português. Não foi alterado.

**Verificação executada:**
| Verificação | Esperado | Observado |
|---|---|---|
| RNF03: 9 URLs com 5.000 colaboradores (mediana de 7 medições) | < 1 s | tudo entre 0,008 s e 0,31 s (o pior caso é o painel com 120 meses) |
| Cópia limpa (sem `node_modules`, `.next` nem `.env`): `cp .env.example .env` + `build --no-cache` + `up` | sobe sem passos manuais | build em 52 s, subida em 9 s; seed com 1.000; `/`, `/colaboradores` e `/kpis` respondem 200; ficha inexistente responde 404 |
| pytest do seed na cópia limpa | todos passam | `19 passed` |
| Suítes completas no projeto | sem erros | tsc e eslint sem erros; `19 passed` (seed); `143 passed` (app, 8 arquivos) |
| Capturas revisadas visualmente | sem cortes ou sobreposições | após os ajustes 3 e 5, nada encontrado |

**Decisão da equipe:** passo 7 aprovado; a equipe respondeu "Seguir" e pediu o relatório (interação 10).

---

## Interação 10 — Relatório final

**Data:** 2026-12-17
**Etapa:** 6 (documentação)
**Contexto fornecido:** modelo `docs/relatorio.tex`, descrição do T3, `PROJETO.md`, este registro de interações e `registros/evidencias/`.
A divisão de contribuições segue o pedido da equipe na Interação 1 ("vá separando coisas feitas entre nós dois quando for fazer o relatório").
**Estratégia:** *grounding* no registro de interações e nas evidências. Nenhum número entrou no relatório sem estar no log
ou ter sido medido de novo.

### Prompt
```
Seguir
```

**Resultado obtido:** `docs/relatorio.tex` preenchido e compilado em `docs/relatorio.pdf` (16 páginas). O modelo original foi guardado em
`docs/relatorio-modelo.tex`. As figuras do relatório são recortes das capturas, em `docs/imagens/`. O campo "Decisão da equipe" das interações 3–9 foi
preenchido com base nos "Seguir" da equipe.

**Problemas identificados e decisões:**
1. **Números desatualizados:** as verificações manuais dos passos 4–5 citavam a base anterior à correção do seed (769 ativos).
   Antes de escrever a tabela de testes, as verificações principais foram refeitas com os dados atuais: 734 ativos, `?pagina=999 → ?pagina=30`,
   Tecnologia + PJ = 27, 404 nos 4 ids inválidos, 0 CPFs completos em 40 fichas e ficha 231 com 7 movimentações e "6 anos e 7 meses".
   O relatório usa só esses valores.
2. **Compilação:** `\text` sem `amsmath` (trocado por `\mathrm`); caminhos e variáveis longas transbordando as tabelas (encurtados);
   capturas de página inteira ilegíveis no PDF (recortadas na parte superior). Resultado: compilação sem erros e sem *overfull boxes*.
3. **A divisão de contribuições entre os dois integrantes é uma proposta da IA** feita a partir das áreas do projeto, porque os dois trabalharam juntos.
   A equipe deve conferi-la e ajustá-la.

**Verificação executada:**
| Verificação | Esperado | Observado |
|---|---|---|
| `latexmk -pdf relatorio.tex` | sem erros | 16 páginas; nenhum erro ou *overfull* |
| Páginas renderizadas e inspecionadas | tabelas dentro da margem, figuras legíveis | conforme, após os ajustes do item 2 |
| Valores da tabela de testes | iguais aos medidos na base atual | conferidos um a um com a reexecução do item 1 |

**Decisão da equipe:** relatório aprovado, inclusive a divisão de contribuições proposta ("Está boa").
