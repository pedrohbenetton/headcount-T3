#!/bin/sh
# Cria o usuário somente leitura usado pela aplicação (RNF02).
# A senha vem do .env (DB_LEITURA_PASSWORD); nada fica fixo no código.
set -eu

psql -v ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v usuario="$DB_LEITURA_USER" -v senha="$DB_LEITURA_PASSWORD" -v banco="$POSTGRES_DB" <<'SQL'
CREATE ROLE :"usuario" LOGIN PASSWORD :'senha';
GRANT CONNECT ON DATABASE :"banco" TO :"usuario";
GRANT USAGE ON SCHEMA public TO :"usuario";
GRANT SELECT ON ALL TABLES IN SCHEMA public TO :"usuario";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO :"usuario";
SQL
