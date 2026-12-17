"use strict";

const $ = (id) => document.getElementById(id);

async function loadList() {
  const list = $("list");
  try {
    const res = await fetch("/prolayhtml/list.json", { cache: "no-store" });
    if (!res.ok) throw new Error(res.status);
    const names = await res.json();
    list.replaceChildren(...names.map((name) => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      const folder = name.endsWith("/");
      link.href = "/prolayhtml/pages/" + encodeURIComponent(folder ? name.slice(0, -1) : name) + (folder ? "/" : "");
      link.textContent = name;
      item.append(link);
      return item;
    }));
    if (!names.length) list.textContent = "Nothing here yet. Add files to public/prolayhtml/pages and reload.";
  } catch {
    list.textContent = "Could not load the list. Check that the server is running, then reload.";
  }
}

async function run(file) {
  if (!file) return;
  $("name").textContent = file.name;
  $("frame").srcdoc = await file.text();
  $("viewer").hidden = false;
}

$("pick").addEventListener("change", (event) => {
  run(event.target.files[0]);
  event.target.value = "";
});
$("close").addEventListener("click", () => {
  $("viewer").hidden = true;
  $("frame").removeAttribute("srcdoc");
});
addEventListener("dragover", (event) => {
  event.preventDefault();
  $("drop").classList.add("over");
});
addEventListener("dragleave", () => $("drop").classList.remove("over"));
addEventListener("drop", (event) => {
  event.preventDefault();
  $("drop").classList.remove("over");
  run(event.dataTransfer.files[0]);
});

loadList();
