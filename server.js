import express from "express";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { server as wisp, logging } from "@mercuryworkshop/wisp-js/server";
import { uvPath } from "@titaniumnetwork-dev/ultraviolet";
import { baremuxPath } from "@mercuryworkshop/bare-mux/node";
import { epoxyPath } from "@mercuryworkshop/epoxy-transport";
import { libcurlPath } from "@mercuryworkshop/libcurl-transport";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "public");

// Scramjet exposes its dist folder through a "path" entry in most builds.
// Fall back to the dist folder inside node_modules if that entry is missing.
async function resolveScramjetPath() {
  try {
    const mod = await import("@mercuryworkshop/scramjet/path");
    if (mod.scramjetPath) return mod.scramjetPath;
  } catch {}
  return path.join(__dirname, "node_modules/@mercuryworkshop/scramjet/dist");
}

const scramjetPath = await resolveScramjetPath();

// The Wisp relay lives at this path. Set WISP_PATH on Render to something
// unguessable (for example /wisp/my-secret-token/) to keep strangers off it.
let wispPath = process.env.WISP_PATH || "/wisp/";
if (!wispPath.startsWith("/")) wispPath = "/" + wispPath;
if (!wispPath.endsWith("/")) wispPath += "/";

// Wisp log level: debug, info, warn, error, none. Default is info.
const wispLogLevel = (process.env.WISP_LOG || "info").toUpperCase();
try {
  if (logging && logging[wispLogLevel] !== undefined && typeof logging.set_level === "function") {
    logging.set_level(logging[wispLogLevel]);
  }
} catch {}

// The Wisp id is the last segment of the relay path.
const wispId = wispPath.split("/").filter(Boolean).pop() || "";

function stamp() {
  return new Date().toISOString().slice(11, 19);
}

let wispActive = 0;
let wispTotal = 0;

const app = express();
app.disable("x-powered-by");

// Local files first (uv.config.js lives in public/uv), then the package files.
app.use("/uv/", express.static(path.join(publicDir, "uv")));
app.use("/uv/", express.static(uvPath));
app.use("/scram/", express.static(scramjetPath));
app.use("/baremux/", express.static(baremuxPath));
app.use("/epoxy/", express.static(epoxyPath));
app.use("/libcurl/", express.static(libcurlPath));
app.use(express.static(publicDir));

// HTML files saved in public/prolayhtml/pages, listed for the prolayhtml page.
const pagesDir = path.join(publicDir, "prolayhtml", "pages");

app.get("/prolayhtml/list.json", (req, res) => {
  let entries = [];
  try {
    entries = fs.readdirSync(pagesDir, { withFileTypes: true });
  } catch {}
  const names = entries.flatMap((entry) => {
    if (entry.isFile() && /\.html?$/i.test(entry.name)) return [entry.name];
    const index = path.join(pagesDir, entry.name, "index.html");
    if (entry.isDirectory() && fs.existsSync(index)) return [entry.name + "/"];
    return [];
  });
  res.json(names.sort());
});

app.get("/healthz", (req, res) => res.type("text/plain").send("ok"));

app.get("/config.json", (req, res) => {
  res.json({ wispPath });
});

app.use((req, res) => {
  res.status(404).sendFile(path.join(publicDir, "404.html"));
});

const server = http.createServer(app);

server.on("upgrade", (req, socket, head) => {
  const url = req.url || "";
  const ip = req.headers["cf-connecting-ip"] || req.socket.remoteAddress || "unknown";
  if (url.startsWith(wispPath)) {
    wispActive++;
    wispTotal++;
    console.log(`[${stamp()}] [wisp] open   ip=${ip} active=${wispActive} total=${wispTotal}`);
    socket.on("close", () => {
      wispActive--;
      console.log(`[${stamp()}] [wisp] close  ip=${ip} active=${wispActive}`);
    });
    wisp.routeRequest(req, socket, head);
  } else {
    console.log(`[${stamp()}] [wisp] reject ip=${ip} path=${url.slice(0, 24)}`);
    socket.destroy();
  }
});

const port = Number(process.env.PORT) || 8383;
server.listen(port, "0.0.0.0", () => {
  console.log(`Listening on port ${port}`);
  console.log(`Wisp id:   ${wispId}`);
  console.log(`Wisp path: ${wispPath}`);
  console.log(`Wisp log:  ${wispLogLevel.toLowerCase()}`);
});

function shutdown() {
  server.close();
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
