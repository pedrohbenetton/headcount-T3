// Prepara a conexão dos testes de integração com o banco do docker compose (porta exposta no host),
// usando o MESMO usuário somente leitura da aplicação. Os valores vêm do .env da raiz do projeto.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const arquivoEnv = fileURLToPath(new URL("../../../.env", import.meta.url));
if (existsSync(arquivoEnv)) process.loadEnvFile(arquivoEnv);

process.env.PGHOST ??= "localhost";
process.env.PGPORT ??= process.env.DB_PORTA_HOST ?? "5432";
process.env.PGUSER ??= process.env.DB_LEITURA_USER;
process.env.PGPASSWORD ??= process.env.DB_LEITURA_PASSWORD;
process.env.PGDATABASE ??= process.env.POSTGRES_DB;
