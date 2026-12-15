#!/data/data/com.termux/files/usr/bin/sh
# Start prolay and expose it with a Cloudflare quick tunnel (Termux or any Linux).
# Usage: sh scripts/termux.sh
set -e
cd "$(dirname "$0")/.."

PORT="${PORT:-8080}"
export PORT

# Random relay path per run unless you set WISP_PATH yourself.
if [ -z "$WISP_PATH" ]; then
  WISP_PATH="/wisp/$(head -c 12 /dev/urandom | od -An -tx1 | tr -d ' \n')/"
fi
export WISP_PATH

command -v node >/dev/null 2>&1 || { echo "node is missing. Run: pkg install nodejs"; exit 1; }
command -v cloudflared >/dev/null 2>&1 || { echo "cloudflared is missing. Run: pkg install cloudflared"; exit 1; }

[ -d node_modules ] || npm install

# Keep Termux alive in the background when possible.
command -v termux-wake-lock >/dev/null 2>&1 && termux-wake-lock || true

node server.js &
NODE_PID=$!
trap 'kill "$NODE_PID" 2>/dev/null' EXIT INT TERM

sleep 2
echo "Relay path: $WISP_PATH"
echo "Look for the https://....trycloudflare.com URL below."
cloudflared tunnel --url "http://localhost:$PORT"
