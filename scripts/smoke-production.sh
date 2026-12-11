#!/usr/bin/env bash
set -euo pipefail

: "${PRODUCTION_URL:?Set PRODUCTION_URL to the deployment to check}"
request=(--max-time 20)

check_html() {
  local type
  type="$(curl -fsS "${request[@]}" -o /dev/null -w '%{content_type}' "$PRODUCTION_URL$1")"

  if [[ "$type" != text/html* ]]; then
    echo "FAIL: $1 returned $type, expected the SPA shell"
    exit 1
  fi

  echo "ok  $1"
}

check_html /
check_html "/search?q=rain"

curl -fsS "${request[@]}" -o /dev/null "$PRODUCTION_URL/llms.txt"
echo "ok  /llms.txt"

tools="$(curl -fsS "${request[@]}" -X POST "$PRODUCTION_URL/mcp" \
  -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' \
  --data '{"jsonrpc":"2.0","id":1,"method":"tools/list"}')"

if ! grep -q '"search_audio"' <<<"$tools"; then
  echo "FAIL: /mcp tools/list did not list search_audio"
  exit 1
fi

echo "ok  /mcp tools/list"
