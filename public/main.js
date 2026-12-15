"use strict";

const $ = (id) => document.getElementById(id);
const form = $("form");
const address = $("address");
const engineSel = $("engine");
const transportSel = $("transport");
const wispInput = $("wisp");
const frame = $("frame");
const statusEl = $("status");
const dialog = $("settings");

const { ScramjetController } = $scramjetLoadController();
const scramjet = new ScramjetController({
  prefix: "/scramjet/",
  files: {
    wasm: "/scram/scramjet.wasm.wasm",
    all: "/scram/scramjet.all.js",
    sync: "/scram/scramjet.sync.js",
  },
});

const connection = new BareMux.BareMuxConnection("/baremux/worker.js");
let ready = false;

function setStatus(text) {
  statusEl.textContent = text;
  statusEl.style.display = text ? "block" : "none";
}

async function defaultWisp() {
  let wispPath = "/wisp/";
  try {
    const res = await fetch("/config.json");
    wispPath = (await res.json()).wispPath || wispPath;
  } catch {}
  const scheme = location.protocol === "https:" ? "wss" : "ws";
  return `${scheme}://${location.host}${wispPath}`;
}

async function applyTransport() {
  await connection.setTransport(transportSel.value, [{ wisp: wispInput.value }]);
}

async function init() {
  if (!("serviceWorker" in navigator)) {
    setStatus("Service workers are not supported in this browser.");
    return;
  }
  wispInput.value = localStorage.getItem("wisp") || (await defaultWisp());
  transportSel.value = localStorage.getItem("transport") || "/libcurl/index.mjs";
  engineSel.value = localStorage.getItem("engine") || "scramjet";

  scramjet.init();
  await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  await applyTransport();

  ready = true;
  setStatus("");
}

function toUrl(input) {
  const text = input.trim();
  try {
    const url = new URL(text);
    if (url.protocol === "http:" || url.protocol === "https:") return url.toString();
  } catch {}
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/.*)?$/.test(text)) return "https://" + text;
  return "https://duckduckgo.com/?q=" + encodeURIComponent(text);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!ready) {
    setStatus("Still starting, try again in a moment.");
    return;
  }
  const url = toUrl(address.value);
  localStorage.setItem("engine", engineSel.value);
  if (engineSel.value === "scramjet") {
    frame.src = scramjet.encodeUrl(url);
  } else {
    frame.src = __uv$config.prefix + __uv$config.encodeUrl(url);
  }
});

$("settings-btn").addEventListener("click", () => dialog.showModal());
$("settings-close").addEventListener("click", () => dialog.close());
$("settings-save").addEventListener("click", async () => {
  localStorage.setItem("wisp", wispInput.value);
  localStorage.setItem("transport", transportSel.value);
  try {
    await applyTransport();
    setStatus("");
  } catch (err) {
    setStatus("Could not set transport: " + err);
  }
  dialog.close();
});

init().catch((err) => {
  console.error(err);
  setStatus("Startup failed: " + err);
});
