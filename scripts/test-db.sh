#!/usr/bin/env bash
# Checks the access rules on a throwaway Postgres 15+ database.
# Uses your local server by default. Set PGHOST, PGPORT and PGUSER to point somewhere else.
set -euo pipefail
cd "$(dirname "$0")/.."
db="porchlight_test_$$"
createdb "$db"
trap 'dropdb "$db"' EXIT
psql -X -q -d "$db" -f supabase/tests/rules.test.sql 2>&1 | sed 's/^psql:.*NOTICE:  //'
