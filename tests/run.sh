#!/usr/bin/env bash
# Starts a throw-away local Worker + D1, runs the given test files, stops everything.
cd "$(dirname "$0")/.."
rm -rf .wrangler/state
npx wrangler d1 migrations apply neokey-db --local >/dev/null 2>&1 || { echo "migration failed"; exit 1; }
npx wrangler dev --local --port 8787 --var ADMIN_BOOTSTRAP_TOKEN:testtoken > /tmp/wr.log 2>&1 &
WPID=$!
trap 'kill $WPID 2>/dev/null; pkill -x workerd 2>/dev/null' EXIT
for i in $(seq 1 60); do curl -s localhost:8787/api/public >/dev/null 2>&1 && break; sleep 1; done
rc=0
for t in "$@"; do echo "=== $t"; BASE=http://localhost:8787 node "$t" || rc=1; done
exit $rc
