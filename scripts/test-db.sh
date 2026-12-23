#!/usr/bin/env bash
# Runs the migrations and the access test on a throwaway Postgres cluster.
set -euo pipefail
cd "$(dirname "$0")/.."
BIN=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1)}
DIR=$(mktemp -d); PORT=${PG_TEST_PORT:-54399}
RUN=(); if [ "$(id -u)" = 0 ]; then chown postgres "$DIR"; RUN=(runuser -u postgres --); fi
trap '"${RUN[@]}" "$BIN/pg_ctl" -D "$DIR/data" -m immediate stop >/dev/null 2>&1; rm -rf "$DIR"' EXIT
"${RUN[@]}" "$BIN/initdb" -D "$DIR/data" -U postgres -A trust >/dev/null
"${RUN[@]}" "$BIN/pg_ctl" -D "$DIR/data" -o "-p $PORT -k $DIR -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null
sql() { psql -h "$DIR" -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q -o /dev/null -f "$1"; }
sql supabase/tests/shim.sql
for f in supabase/migrations/*.sql; do sql "$f"; done
sql supabase/tests/access.sql 2>&1 | sed 's/^.*NOTICE:  //'
echo "Database access test passed"
