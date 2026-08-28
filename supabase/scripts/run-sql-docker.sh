#!/usr/bin/env bash
# Run SQL files against Supabase using Docker (no local psql needed).
#
# Usage:
#   export SUPABASE_DB_URL='postgresql://postgres:YOUR_PASSWORD@db.PROJECT_REF.supabase.co:5432/postgres'
#   ./supabase/scripts/run-sql-docker.sh supabase/scripts/00-bootstrap-public-schema.sql
#   ./supabase/scripts/run-sql-docker.sh supabase/migrations/20260828160000_matchmaking_real_1v1.sql
#
# Get password: Supabase Dashboard → Project Settings → Database → Database password

set -euo pipefail

if [[ -z "${SUPABASE_DB_URL:-}" ]]; then
  echo "Error: Set SUPABASE_DB_URL first (postgres connection URI)."
  echo "Example: export SUPABASE_DB_URL='postgresql://postgres:PASSWORD@db.xxxx.supabase.co:5432/postgres'"
  exit 1
fi

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <file.sql> [file2.sql ...]"
  exit 1
fi

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"

for sql_file in "$@"; do
  if [[ ! -f "$sql_file" && -f "$ROOT/$sql_file" ]]; then
    sql_file="$ROOT/$sql_file"
  fi
  if [[ ! -f "$sql_file" ]]; then
    echo "Error: file not found: $sql_file"
    exit 1
  fi
  echo "Running: $sql_file"
  docker run --rm -i \
    -v "$sql_file:/sql/query.sql:ro" \
    postgres:16-alpine \
    psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f /sql/query.sql
  echo "OK: $sql_file"
done

echo "Done."
