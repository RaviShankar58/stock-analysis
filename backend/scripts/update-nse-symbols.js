// Refresh data/nse-equities.json from NSE's public list of listed equities.
// Run: npm run update:symbols
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const SOURCE = "https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv";
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "nse-equities.json");

// Minimal CSV line parser (handles quoted fields with commas).
function parseLine(line) {
  const out = [];
  let cur = "";
  let quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (ch === "," && !quoted) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

const res = await fetch(SOURCE, { headers: { "User-Agent": "Mozilla/5.0 (compatible; StockNewsReader/2.0)" } });
if (!res.ok) throw new Error(`NSE download failed: HTTP ${res.status}`);
const lines = (await res.text()).split(/\r?\n/).filter(Boolean);

const header = parseLine(lines[0]).map((h) => h.toUpperCase());
const iSymbol = header.indexOf("SYMBOL");
const iName = header.indexOf("NAME OF COMPANY");
if (iSymbol < 0 || iName < 0) throw new Error(`Unexpected CSV header: ${lines[0]}`);

const rows = lines
  .slice(1)
  .map(parseLine)
  .filter((r) => r[iSymbol] && r[iName])
  .map((r) => [r[iSymbol], r[iName]])
  .sort((a, b) => a[0].localeCompare(b[0]));

await writeFile(OUT, JSON.stringify({ source: SOURCE, updatedAt: new Date().toISOString().slice(0, 10), rows }) + "\n");
console.log(`Wrote ${rows.length} NSE symbols to ${OUT}`);
