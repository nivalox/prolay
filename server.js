import express from "express";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { server as wisp } from "@mercuryworkshop/wisp-js/server";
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
  if (url.startsWith(wispPath)) {
    wisp.routeRequest(req, socket, head);
  } else {
    socket.destroy();
  }
});

const port = Number(process.env.PORT) || 8080;
server.listen(port, "0.0.0.0", () => {
  console.log(`Listening on port ${port}`);
  console.log(`Wisp relay path: ${wispPath}`);
});

function shutdown() {
  server.close();
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
