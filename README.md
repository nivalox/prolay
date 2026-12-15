# prolay

prolay (proxy + relay) is one Node service that serves:

- A small browser UI with an engine switch (Scramjet or Ultraviolet)
- Both proxy engines behind a single service worker
- A Wisp relay (WebSocket) that both engines use to fetch pages
- Transports: libcurl and epoxy (switchable in the settings dialog)

## For AI agents

See AGENTS.md for project layout, rules, and dependency notes.

## Run locally

    npm install
    npm start

Open http://localhost:8080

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
