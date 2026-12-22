// Pure: one serial line -> scan frame. No DOM, no I/O.
const AUTH = { 0: "Open", 1: "WEP", 2: "WPA", 3: "WPA2", 4: "WPA/2", 5: "WPA2-E", 6: "WPA3", 7: "WPA2/3" };

export function parseLine(line) {
  const text = line.trim();
  if (!text.startsWith("{")) return null;            // boot logs, noise
  let raw;
  try { raw = JSON.parse(text); } catch { return null; }
  if (raw?.v !== 1 || !Array.isArray(raw.aps)) return null;
  const aps = raw.aps
    .filter(a => typeof a.b === "string" && Number.isFinite(a.r))
    .map(a => ({
      ssid: String(a.s ?? ""), bssid: a.b.toLowerCase(), rssi: a.r,
      channel: a.c | 0, band: bandFor(a.c | 0), security: AUTH[a.e] ?? "?",
    }))
    .sort((x, y) => y.rssi - x.rssi);
  return { uptimeMs: raw.t | 0, aps };
}

export function bandFor(ch) { return ch >= 1 && ch <= 14 ? "2.4" : ch >= 32 && ch <= 177 ? "5" : "?"; }

export function strength(dbm) {
  return dbm >= -50 ? 4 : dbm >= -60 ? 3 : dbm >= -70 ? 2 : dbm >= -80 ? 1 : 0;
}

// Splits a byte stream into lines across chunk boundaries.
export function lineSplitter() {
  let buf = "";
  return chunk => {
    buf += chunk;
    const parts = buf.split(/\r?\n/);
    buf = parts.pop();
    if (buf.length > 65536) buf = "";                // runaway line, drop it
    return parts;
  };
}
