import { parseLine, lineSplitter, strength } from "./parse.js";

const $ = id => document.getElementById(id);
const state = { port: null, reader: null, scans: 0, seen: new Map(), last: [] };  // seen: bssid -> best record this session

// ---------- render ----------
const esc = s => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const bars = dbm => `<span class="bars" aria-label="${strength(dbm)} of 4">${[1, 2, 3, 4].map(i => `<i class="${i <= strength(dbm) ? "on" : ""}"></i>`).join("")}</span>`;

function setStatus(text, kind = "") {
  $("statusText").textContent = text;
  $("dot").className = "dot " + kind;
}

function renderFrame(frame) {
  const prev = new Set(state.last.map(a => a.bssid));
  state.last = frame.aps;
  state.scans++;
  for (const ap of frame.aps) {
    const old = state.seen.get(ap.bssid);
    state.seen.set(ap.bssid, { ...ap, best: Math.max(ap.rssi, old?.best ?? -999), firstSeen: old?.firstSeen ?? new Date().toISOString() });
  }

  $("rows").innerHTML = frame.aps.length ? frame.aps.map(a => `
    <tr class="${prev.has(a.bssid) ? "" : "new"}">
      <td class="ssid">${a.ssid ? esc(a.ssid) : "<em>hidden</em>"}</td>
      <td class="hide-sm">${a.bssid}</td><td class="num">${a.rssi}</td><td>${bars(a.rssi)}</td>
      <td class="num">${a.channel}</td><td class="hide-sm">${a.band}</td><td>${esc(a.security)}</td>
    </tr>`).join("") : `<tr><td colspan="7" class="empty">No networks heard in the last scan.</td></tr>`;

  // An AP on channel c spreads over roughly c-2..c+2 (20 MHz wide), so count overlap, not just exact matches.
  const load = Array.from({ length: 13 }, (_, i) =>
    frame.aps.filter(a => a.band === "2.4" && Math.abs(a.channel - (i + 1)) <= 2).length);
  const max = Math.max(1, ...load);
  $("chgrid").innerHTML = load.map((n, i) => `<div class="ch" title="Channel ${i + 1}: ${n} overlapping" style="height:${(n / max) * 100}%"></div>`).join("");
  const busiest = load.indexOf(Math.max(...load)) + 1;

  $("sCount").textContent = frame.aps.length;
  $("sBest").textContent = frame.aps[0]?.rssi ?? "—";
  $("sBusy").textContent = Math.max(...load) ? busiest : "—";
  $("sScans").textContent = state.scans;
  $("export").disabled = state.seen.size === 0;
}

function initChannels() {
  $("chlab").innerHTML = Array.from({ length: 13 }, (_, i) => `<span>${i + 1}</span>`).join("");
  $("chgrid").innerHTML = Array.from({ length: 13 }, () => `<div class="ch" style="height:0"></div>`).join("");
}

// ---------- serial ----------
async function connect() {
  try {
    state.port = await navigator.serial.requestPort();
    await state.port.open({ baudRate: 115200 });
  } catch (e) {
    if (e.name !== "NotFoundError") setStatus(`Couldn't open the port: ${e.message}`, "err");  // NotFound = user cancelled
    return;
  }
  $("connect").textContent = "Disconnect";
  setStatus("Connected · waiting for the first scan…", "live");
  readLoop();
}

async function readLoop() {
  const split = lineSplitter();
  const decoder = new TextDecoderStream();
  const closed = state.port.readable.pipeTo(decoder.writable).catch(() => {});
  state.reader = decoder.readable.getReader();
  try {
    for (;;) {
      const { value, done } = await state.reader.read();
      if (done) break;
      for (const line of split(value)) {
        const frame = parseLine(line);
        if (frame) { renderFrame(frame); setStatus(`Live · last scan ${new Date().toLocaleTimeString()}`, "live"); }
      }
    }
  } catch (e) {
    setStatus(`Scanner disconnected: ${e.message}`, "err");
  } finally {
    state.reader.releaseLock();
    await closed;
    await state.port?.close().catch(() => {});
    state.port = null;
    $("connect").textContent = "Connect scanner";
    if ($("dot").classList.contains("live")) setStatus("Disconnected");
  }
}

async function disconnect() {
  await state.reader?.cancel().catch(() => {});
}

// ---------- export ----------
function exportCsv() {
  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [["ssid", "bssid", "best_dbm", "last_dbm", "channel", "band", "security", "first_seen"]]
    .concat([...state.seen.values()].map(a => [a.ssid, a.bssid, a.best, a.rssi, a.channel, a.band, a.security, a.firstSeen]));
  const blob = new Blob([rows.map(r => r.map(q).join(",")).join("\n")], { type: "text/csv" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `wifi-scan-${Date.now()}.csv` });
  a.click(); URL.revokeObjectURL(a.href);
}

// ---------- demo mode (?demo): made-up data to preview the UI without hardware; clearly labelled ----------
function startDemo() {
  $("demoTag").hidden = false;
  setStatus("Demo mode", "live");
  const base = [["Ironhold Keep", 1, -48, 3], ["Wayfarer's Rest", 6, -61, 7], ["", 11, -77, 3], ["Tower Guest", 6, -69, 0], ["Ember Forge", 36, -55, 6], ["Ravenmoor", 3, -83, 3]];
  const tick = () => renderFrame(parseLine(JSON.stringify({ v: 1, t: Date.now(), aps: base.map(([s, c, r, e], i) =>
    ({ s, b: `de:ad:be:ef:00:0${i}`, r: r + Math.round(Math.random() * 6 - 3), c, e })) })));
  tick(); setInterval(tick, 3000);
}

// ---------- boot ----------
initChannels();
$("export").addEventListener("click", exportCsv);
if (new URLSearchParams(location.search).has("demo")) {
  $("connect").disabled = true; startDemo();
} else if (!("serial" in navigator)) {
  $("unsupported").hidden = false; $("connect").disabled = true;
} else {
  $("connect").addEventListener("click", () => (state.port ? disconnect() : connect()));
  navigator.serial.addEventListener("disconnect", () => disconnect());
}
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
