# prolay

prolay (proxy + relay) is one Node service that serves:

- A small browser UI with an engine switch (Scramjet or Ultraviolet)
- Both proxy engines behind a single service worker
- A Wisp relay (WebSocket) that both engines use to fetch pages
- Transports: libcurl and epoxy (switchable in the settings dialog)

## prolayhtml

Open http://localhost:8383/prolayhtml/ (or tap prolayhtml in the UI).

- Put `.html` files, or folders with an `index.html`, in `public/prolayhtml/pages/`, then reload.
- You can also pick a single HTML file in the browser to run it in a sandbox. Saved data and links to other files do not work there.
- Saved pages share the site's origin and can read its settings, so only add files you trust.
- Anyone with your tunnel or deploy URL can open saved pages.

## For AI agents

See AGENTS.md for project layout, rules, and dependency notes.

## Run locally

    npm install
    npm start

Open http://localhost:8383

## Deploy on Render

1. Push this folder to a GitHub repo.
2. In Render, choose New > Web Service (or New > Blueprint to use render.yaml).
3. Runtime: Node. Build command: `npm install`. Start command: `npm start`.
4. Optional but recommended: set the `WISP_PATH` env var to something
   unguessable, like `/wisp/my-secret-token/`, so strangers cannot use your relay.
5. Deploy, then open the service URL.

The UI fills in the Wisp URL automatically from the server, for example
`wss://your-service.onrender.com/wisp/`.

## Using only the relay

Point any other Scramjet or Ultraviolet frontend at
`wss://your-service.onrender.com/wisp/` as its Wisp URL.

## Notes

- Render free instances sleep after about 15 minutes idle, so the first load
  after a nap is slow. Paid instances stay awake.
- Sites that use CAPTCHAs or heavy traffic often misbehave from datacenter IPs.
- If `npm install` cannot find the Scramjet version in package.json, check the
  latest release on npm and match the client API in `public/main.js` and
  `public/sw.js` (this bundle uses the ScramjetController / ScramjetServiceWorker API).
- If the Scramjet dist folder is not found at startup, check
  `node_modules/@mercuryworkshop/scramjet/` for where scramjet.all.js lives and
  update `resolveScramjetPath` in server.js.

## Host it yourself with cloudflared (Termux or any Linux box)

This avoids PaaS hosts that suspend proxy workloads. Cloudflare Tunnel exposes
your local prolay server over HTTPS and WebSockets, so no port forwarding is needed.

Quick tunnel (random URL, no Cloudflare account needed):

    pkg install nodejs cloudflared     # Termux
    sh scripts/termux.sh

The script starts prolay, picks a random Wisp id, and runs
`cloudflared tunnel --url http://localhost:8383`. It then prints a banner with the
tunnel URL, the URL id, the Wisp id, and the full `wss://` Wisp URL, and keeps
showing live Wisp connection logs. The URL changes each run.

Set `WISP_LOG` to `debug`, `info`, `warn`, `error`, or `none` to change how much
the Wisp library logs (default `info`).

Stable URL (needs a free Cloudflare account and a domain on Cloudflare):

    cloudflared tunnel login
    cloudflared tunnel create prolay
    cloudflared tunnel route dns prolay prolay.yourdomain.com
    cloudflared tunnel run --url http://localhost:8383 prolay

Run `node server.js` (with your `WISP_PATH` set) in another session first.

Notes:

- Keep the device awake and online. In Termux, `termux-wake-lock` helps, and
  Android battery optimization should be off for Termux.
- Cloudflare's terms apply to traffic through the tunnel, so keep the relay private
  and low traffic.
