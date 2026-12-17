# AGENTS.md

Guidance for AI models and coding agents working on **prolay** (proxy + relay).

## What this project is

prolay is a single Node.js service that combines:

- A web proxy frontend with two switchable engines: Scramjet and Ultraviolet (UV)
- A Wisp relay (WebSocket) that both engines use to fetch pages
- Static hosting for the UI and for the engine and transport files

It is meant to be deployed as one Render Web Service.

## Layout

    server.js              Express server, static mounts, Wisp upgrade handler
    package.json           ESM project ("type": "module"), Node >= 20
    render.yaml            Render blueprint (service name: prolay)
    public/index.html      UI shell
    public/main.js         Page logic: SW registration, transport setup, navigation
    public/sw.js           Single service worker routing Scramjet and UV requests
    public/style.css       Styles
    public/404.html        Not found page
    public/uv/uv.config.js UV config (shared by page and service worker)
    public/prolayhtml/     prolayhtml page, saved files live in pages/
    scripts/termux.sh      Starts prolay plus a cloudflared quick tunnel (Termux or Linux)

## How it fits together

1. `server.js` mounts package files at fixed URL prefixes:
   `/uv/`, `/scram/`, `/baremux/`, `/epoxy/`, `/libcurl/`. Local files in
   `public/uv/` are served before the UV package files at `/uv/`.
2. The HTTP server's `upgrade` event sends any request under `WISP_PATH`
   (default `/wisp/`) to `wisp.routeRequest`. Everything else is destroyed.
3. `/config.json` tells the client which Wisp path to use.
4. `public/main.js` registers `/sw.js`, waits for it, then calls
   `BareMuxConnection.setTransport` with the chosen transport and the Wisp URL.
5. `public/sw.js` handles both engines. Scramjet routes under `/scramjet/`,
   UV routes under `/uv/service/`. Anything else passes through to `fetch`.

## Rules for changes

- Keep the project name as **prolay** in all file contents, config, and docs.
- Do not use em dashes in files or code comments. Use commas, colons, or periods.
- Keep it ESM. Use `import`, not `require`.
- Do not add a second service worker. Scramjet and UV must share `/sw.js`
  because only one worker can control the `/` scope.
- Keep the Scramjet and UV prefixes distinct (`/scramjet/` and `/uv/service/`).
- Do not hardcode the port. Use `process.env.PORT` and bind `0.0.0.0` (Render needs this).
- Do not hardcode the Wisp path in client code. Read it from `/config.json`.
- Keep `/healthz` working, since `render.yaml` uses it as the health check.
- Keep `scripts/termux.sh` POSIX `sh` compatible and executable. It must work on Termux.
- The startup banner must keep showing the tunnel URL, URL id, Wisp id, and Wisp URL.
  `server.js` must keep logging Wisp open, close, and reject events with a timestamp.
- Prefer small, dependency-light changes. The server should stay one file.

## Dependency notes

- Scramjet is pinned to the `1.x` beta line (`ScramjetController` and
  `ScramjetServiceWorker` API). A newer major likely changes the client API,
  so update `public/main.js` and `public/sw.js` together if you bump it.
- `@mercuryworkshop/wisp-js` replaces the deprecated `wisp-server-node`.
  Do not reintroduce `wisp-server-node`.
- `server.js` resolves Scramjet's dist folder through `resolveScramjetPath`,
  with a fallback to `node_modules/@mercuryworkshop/scramjet/dist`.
  If Scramjet's layout changes, fix that function.

## Security notes

- The Wisp relay is open to anyone who knows its URL. Recommend setting
  `WISP_PATH` to an unguessable value in production, and keep that value out of the repo.
- Never commit `.env` files or tokens.

## Running and checking

    npm install
    npm start                   # http://localhost:8383
    node --check server.js      # quick syntax check
    node --check public/main.js
    node --check public/sw.js

There is no automated test suite. After changes, verify manually that:

- The page loads and shows no startup error
- A site loads with Scramjet selected
- A site loads with Ultraviolet selected
- Switching transport in settings still works
