#!/usr/bin/env bash
# Apply the Roomies migrations and seed on a throwaway database, then check
# scoring and row-level security. Uses DATABASE_URL when set (CI), otherwise
# a local Postgres cluster via the postgres OS user.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

run_sql() {
  if [[ -n "${DATABASE_URL:-}" ]]; then
    psql "$DATABASE_URL" -v ON_ERROR_STOP=1 "$@"
  else
    sudo -u postgres psql -d roomies_verify -v ON_ERROR_STOP=1 "$@"
  fi
}

if [[ -z "${DATABASE_URL:-}" ]]; then
  sudo -u postgres psql -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS roomies_verify;"
  sudo -u postgres psql -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE roomies_verify;"
fi

run_sql <<'SQL'
drop extension if exists postgis cascade;
drop schema if exists public cascade;
drop schema if exists auth cascade;
drop schema if exists extensions cascade;
drop schema if exists private cascade;
create schema public;
grant all on schema public to public;
SQL

run_sql -f scripts/verify-prelude.sql
run_sql -f supabase/migrations/20261210012025_init_roomies.sql
run_sql -f supabase/migrations/20261210031708_revoke_anon_get_my_blocks.sql
run_sql -f supabase/seed.sql
run_sql -f scripts/verify-assertions.sql

echo "SQL migration, seed, score, and RLS checks passed."
