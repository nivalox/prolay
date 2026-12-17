#!/data/data/com.termux/files/usr/bin/sh
# Start prolay and expose it with a Cloudflare quick tunnel (Termux or any Linux).
# Prints the tunnel URL, the URL id, the Wisp id, and the full Wisp URL.
# Usage: sh scripts/termux.sh
set -e
cd "$(dirname "$0")/.."

PORT="${PORT:-8383}"
export PORT

# Random Wisp id per run unless you set WISP_PATH yourself.
if [ -z "$WISP_PATH" ]; then
  WISP_ID="$(head -c 12 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  WISP_PATH="/wisp/$WISP_ID/"
else
  WISP_ID="$(printf '%s' "$WISP_PATH" | sed 's|/*$||; s|.*/||')"
fi
export WISP_PATH

command -v node >/dev/null 2>&1 || { echo "node is missing. Run: pkg install nodejs"; exit 1; }
command -v cloudflared >/dev/null 2>&1 || { echo "cloudflared is missing. Run: pkg install cloudflared"; exit 1; }

[ -d node_modules ] || npm install

# Stop an older prolay server so the port is free.
if command -v pkill >/dev/null 2>&1; then
  pkill -f "node server.js" 2>/dev/null || true
  sleep 1
fi

# Keep Termux alive in the background when possible.
command -v termux-wake-lock >/dev/null 2>&1 && termux-wake-lock || true

NODE_PID=""
CF_PID=""
trap 'kill $NODE_PID $CF_PID 2>/dev/null' EXIT INT TERM

LOG="${TMPDIR:-/tmp}/prolay-tunnel.log"
: > "$LOG"

node server.js &
NODE_PID=$!
sleep 2

cloudflared tunnel --url "http://localhost:$PORT" > "$LOG" 2>&1 &
CF_PID=$!

TUNNEL_URL=""
TRIES=0
while [ "$TRIES" -lt 60 ]; do
  TUNNEL_URL="$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$LOG" | head -1 || true)"
  [ -n "$TUNNEL_URL" ] && break
  if ! kill -0 "$CF_PID" 2>/dev/null; then break; fi
  TRIES=$((TRIES + 1))
  sleep 1
done

if [ -z "$TUNNEL_URL" ]; then
  echo "Tunnel failed to start. Last log lines:"
  tail -n 8 "$LOG"
  if grep -q "429" "$LOG"; then
    echo "Cloudflare is rate limiting quick tunnels. Switch networks or wait a few minutes."
  fi
  exit 1
fi

HOST="${TUNNEL_URL#https://}"
URL_ID="${HOST%%.*}"
WISP_URL="wss://$HOST$WISP_PATH"

echo ""
echo "=================================================="
echo " prolay is live"
echo " Tunnel URL : $TUNNEL_URL"
echo " URL id     : $URL_ID"
echo " Wisp id    : $WISP_ID"
echo " Wisp URL   : $WISP_URL"
echo "=================================================="
echo " Wisp logs show below. Ctrl+C to stop."
echo " Tunnel log: $LOG"
echo ""

wait "$NODE_PID"
