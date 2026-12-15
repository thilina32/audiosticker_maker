#!/usr/bin/env bash
set -euo pipefail

WEB_PORT="${WEB_PORT:-3000}"
BOT_PORT="${BOT_PORT:-3001}"
export BOT_API_URL="${BOT_API_URL:-http://127.0.0.1:${BOT_PORT}}"

echo "Starting WhatsApp Bot on port ${BOT_PORT}..."
(
  cd /app/whatsapp-bot
  exec env PORT="${BOT_PORT}" npm start
) &
BOT_PID=$!

echo "Starting Next.js Web on port ${WEB_PORT}..."
(
  cd /app/web
  exec env PORT="${WEB_PORT}" HOSTNAME="0.0.0.0" ./node_modules/.bin/next start -H 0.0.0.0 -p "${WEB_PORT}"
) &
WEB_PID=$!

cleanup() {
  kill -TERM "${BOT_PID}" "${WEB_PID}" 2>/dev/null || true
  wait "${BOT_PID}" "${WEB_PID}" 2>/dev/null || true
}
trap cleanup INT TERM

wait -n "${BOT_PID}" "${WEB_PID}"
EXIT_CODE=$?
cleanup
exit "${EXIT_CODE}"
