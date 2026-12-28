# Publicação no Backstage (frontend-renovar-testes)

Registro de como este projeto foi levado para a esteira padrão da Ânima e do que ainda falta para ele rodar em DEV/HML.

## Onde está

| Item | Valor |
|---|---|
| Componente no Backstage | `frontend-renovar-testes` (template `anima-frontend-ts`, owner `group:default/squad-renovar`) |
| Repositório | https://dev.azure.com/alm-animaeducacao/AnimaCodeHub/_git/frontend-renovar-testes (ID `2cb85644-d293-4004-bad0-35bc28708250`) |
| Branch com a migração | `feature/migracao-nuxt` (ainda **não** foi para a `master`) |
| Pipeline de build | `frontend-renovar-testes`, ID 5277, pasta `\renovar` (criada pelo `adm.devops`) |
| Cópia local | `C:\Users\bruno\Repositorios\Anima\frontend-renovar-testes` |

Criação pelo Backstage: o template só dispara um job no AWX (job 31240, 22/12/2026) e termina. O repo e a pipeline aparecem no Azure alguns minutos depois.

## O que foi levado

- Todo o app Nuxt (busca de alunos, detalhes, liberar/bloquear no soft launch, geração de link, pendências), **sem o e2e** (telas, `server/api/e2e`, `server/utils/e2e`, `better-sqlite3`, instalador).
- **Sem PROD**: botões e card de PROD removidos e `/api/tokens/generate-url` recusa qualquer ambiente que não seja `dev`/`hml`.
- Cópia feita a partir da pasta de trabalho, **incluindo alterações ainda não commitadas aqui** (ex.: `server/api/students/detalhes.post.ts`, `database/tb_alunos_rem.sql`). Mudanças feitas aqui depois disso precisam ser levadas à mão.

## Adaptações em relação ao template (Vite → Nuxt)

| Arquivo | Mudança |
|---|---|
| `deploy/Dockerfile` | `node:24-alpine` rodando `.output/server/index.mjs` na porta 3000 (no lugar do nginx) |
| `build/azure-pipelines.yml` | pnpm (corepack), lint e typecheck, `nuxt build` copiado para `deploy/.output`, Qwiet e Sonar mantidos. **Um build só**, imagem com as tags `-desenvolvimento` e `-homologacao`. **Sem build de produção** e sem Vault no build |
| `deploy/Deployment-AzureDevOps.yml` | `replicas: 1` fixo (sessão em memória), porta 3000, Ingress **sem** `rewrite-target`, `NUXT_APP_BASE_URL` = `#{urlPath}#/`, e o Secret `#{serviceName}#-config` declarado no fim do arquivo |
| `nuxt.config.ts` | prerender desligado (o HTML pré-renderizado ficava preso à base `/` e quebrava com o prefixo do Ingress) |
| `catalog-info.yaml` | `lifecycle: experimental` |

Testado localmente: lint, typecheck e build passam. O servidor gerado responde em `/frontend-renovar-testes/` (página, assets e API). A imagem Docker e a pipeline ainda não foram testadas.

## Pendências

### 1. Variáveis da release (precisa de alguém com permissão)

O Secret segue o padrão dos serviços da rematrícula: é declarado no Deployment e os valores vêm das variáveis da release, que troca os `#{...}#` antes do apply. Criar **por estágio** (desenvolvimento e homologacao). Em runtime o Nuxt só lê variáveis com prefixo `NUXT_`.

| Variável | Valor | Secreta |
|---|---|---|
| `NUXT_ENCRYPTION_KEY` | gerar: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` | sim |
| `NUXT_SESSION_SECRET` | gerar da mesma forma | sim |
| `NUXT_AZURE_CLIENT_ID_DEV` | igual ao `.env` | |
| `NUXT_AZURE_SCOPE_DEV` | igual ao `.env` | |
| `NUXT_DATABRICKS_HOST` | igual ao `.env` | |
| `NUXT_DATABRICKS_WAREHOUSE_ID` | igual ao `.env` | |
| `NUXT_DATABRICKS_SCHEMA` | igual ao `.env` | |
| `NUXT_DATABRICKS_TOKEN` | PAT; de preferência de service principal, não pessoal | sim |
| `NUXT_DB_SOFT_HOST` | igual ao `.env` (HML) | |
| `NUXT_DB_SOFT_NAME` | igual ao `.env` | |
| `NUXT_DB_SOFT_USER` | igual ao `.env` | |
| `NUXT_DB_SOFT_PASSWORD` | igual ao `.env` | sim |
| `NUXT_DB_SOFT_SCHEMA` | `servicorematriculaadministrativo` (o padrão do `nuxt.config` é `public`) | |

Também são usadas pelo Deployment: `serviceName`, `HOST`, `urlPath` (ex.: `/frontend-renovar-testes`), `awsContainerRegistryUrl`, `tagName`, `podMemoryRequest`, `podCpuRequest`, `podMemoryLimit`, `podCpuLimit`.

Toda variável citada no YAML precisa existir na release. Se faltar, o texto `#{...}#` vai literal para o pod.

### 2. Release só com DEV e HML

Merge na `master` só dispara o build. Quem publica é a release. Ela deve ter **apenas** os estágios desenvolvimento e homologacao. Se for clonada de outro frontend e vier com estágio de produção, remover ou deixar sem gatilho. A pipeline também não gera imagem `-producao`.

Se a release não existir (o template rodou com `repo_base_with_pipeline=false`), pedir ao time de DevOps ou clonar a de outro frontend da squad.

### 3. Testar a pipeline antes do merge

*Run pipeline* manual na branch `feature/migracao-nuxt`. Pontos que podem falhar:

- `sonar-buildbreaker`: o projeto não tem testes unitários, então o quality gate pode reprovar.
- `corepack`/pnpm e acesso ao npm público no agente self-hosted. O template usava o feed `animacore` com npm.

### 4. Git: e-mail corporativo

O AnimaCodeHub recusa commits com e-mail fora do domínio (erro `VS403702`). No clone do `frontend-renovar-testes` foi configurado `git config user.email` com o e-mail corporativo. Fazer o mesmo em outros clones do AnimaCodeHub.

## Riscos conhecidos

- Login por ROPC guardando a senha do usuário criptografada em memória. Deve ser questionado na revisão de segurança (NOR-1001). A alternativa futura é MSAL/OBO.
- Escrita direta na tabela `escopo_regra` do banco do soft launch (HML), em vez de usar uma API do serviço.
- Sessão em memória: reiniciar o pod derruba os logins, e mais de 1 réplica quebra a sessão.
