// Recomputes a day's Merkle root exactly as forward.py does, in any browser (or Node), with no Setae server involved.
// Numbers are kept as the text Python wrote, so the features hash matches Python's json.dumps byte for byte.

// A small JSON reader that keeps every number as its original text: {__n: "0.0"}.
function rawParse(s) {
  let i = 0;
  const ws = () => { while (" \t\n\r".includes(s[i])) i++; };
  const str = () => { const st = i; i++; while (s[i] !== '"') i += s[i] === "\\" ? 2 : 1; i++; return JSON.parse(s.slice(st, i)); };
  const val = () => {
    ws(); const c = s[i];
    if (c === "{") { i++; const o = {}; ws(); if (s[i] === "}") { i++; return o; }
      for (;;) { ws(); const k = str(); ws(); i++; o[k] = val(); ws(); if (s[i++] === "}") return o; } }
    if (c === "[") { i++; const a = []; ws(); if (s[i] === "]") { i++; return a; }
      for (;;) { a.push(val()); ws(); if (s[i++] === "]") return a; } }
    if (c === '"') return str();
    if (s.startsWith("true", i)) { i += 4; return true; }
    if (s.startsWith("false", i)) { i += 5; return false; }
    if (s.startsWith("null", i)) { i += 4; return null; }
    const st = i; while (i < s.length && /[-+0-9.eE]/.test(s[i])) i++; return { __n: s.slice(st, i) };
  };
  return val();
}
const isNum = (v) => v && typeof v === "object" && "__n" in v;
const pyStr = (t) => '"' + [...t].map((ch) => {   // json.dumps default: ensure_ascii=True
  const c = ch.codePointAt(0);
  if (ch === '"') return '\\"'; if (ch === "\\") return "\\\\";
  if (ch === "\n") return "\\n"; if (ch === "\r") return "\\r"; if (ch === "\t") return "\\t"; if (ch === "\b") return "\\b"; if (ch === "\f") return "\\f";
  if (c < 0x20 || c > 0x7e) {
    const u = (x) => "\\u" + x.toString(16).padStart(4, "0");
    if (c > 0xffff) { const v = c - 0x10000; return u(0xd800 + (v >> 10)) + u(0xdc00 + (v & 0x3ff)); }
    return u(c);
  }
  return ch;
}).join("") + '"';
// json.dumps(x, sort_keys=True, separators=(",", ":"))
function pyDump(v) {
  if (v === null) return "null";
  if (v === true) return "true";
  if (v === false) return "false";
  if (typeof v === "string") return pyStr(v);
  if (isNum(v)) return v.__n;
  if (Array.isArray(v)) return "[" + v.map(pyDump).join(",") + "]";
  return "{" + Object.keys(v).sort().map((k) => pyStr(k) + ":" + pyDump(v[k])).join(",") + "}";
}
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha = async (bytes) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
const fromHex = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));

export async function leafTextOf(line) {
  const r = rawParse(line);
  const n = (k) => (isNum(r[k]) ? r[k].__n : String(r[k]));
  const fixed6 = (k) => Number(r[k].__n).toFixed(6);
  const complete = r.trades_complete === undefined ? 1 : (r.trades_complete && !(isNum(r.trades_complete) && Number(r.trades_complete.__n) === 0) ? 1 : 0);
  const fh = hex(await sha(enc.encode(pyDump(r.features))));
  return [r.mint, n("t0"), r.launch_dex ?? "", fixed6("score"), fixed6("vol_score"), n("scored_at"), complete, r.model, r.model_sha ?? "", fh].join("|");
}
export async function leafOf(line) { return hex(await sha(enc.encode(await leafTextOf(line)))); }

// The path from one launch's leaf up to the day's root: the sibling at each level, and which side it sits on.
export async function proofOf(jsonl, mint) {
  const lines = jsonl.split("\n").filter((l) => l.trim());
  const mine = lines.find((l) => JSON.parse(l).mint === mint);
  if (!mine) return null;
  const leafText = await leafTextOf(mine), leaf = hex(await sha(enc.encode(leafText)));
  const leaves = [];
  for (const l of lines) leaves.push(await leafOf(l));
  leaves.sort();
  let idx = leaves.indexOf(leaf), level = leaves.map(fromHex);
  const path = [];
  while (level.length > 1) {
    const sib = idx % 2 ? idx - 1 : idx + 1;
    if (sib < level.length) path.push({ side: idx % 2 ? "left" : "right", hash: hex(level[sib]) });
    else path.push({ side: "promoted", hash: null });   // an odd last node moves up unchanged
    const next = [];
    for (let i = 0; i + 1 < level.length; i += 2) { const b = new Uint8Array(64); b.set(level[i]); b.set(level[i + 1], 32); next.push(await sha(b)); }
    if (level.length % 2) next.push(level[level.length - 1]);
    level = next; idx = Math.floor(idx / 2);
  }
  return { line: mine, leafText, leaf, path, root: hex(level[0]), count: lines.length };
}

// Fold a proof back up: anyone can check a leaf against a root with nothing but these hashes.
export async function foldProof(leaf, path) {
  let h = fromHex(leaf);
  for (const p of path) {
    if (p.side === "promoted") continue;
    const b = new Uint8Array(64), s = fromHex(p.hash);
    if (p.side === "left") { b.set(s); b.set(h, 32); } else { b.set(h); b.set(s, 32); }
    h = await sha(b);
  }
  return hex(h);
}

export async function rootOf(jsonl) {
  const lines = jsonl.split("\n").filter((l) => l.trim());
  const mints = new Set();
  const leaves = [];
  for (const l of lines) { const m = JSON.parse(l).mint; if (mints.has(m)) throw new Error(`duplicate mint ${m}`); mints.add(m); leaves.push(await leafOf(l)); }
  leaves.sort();
  let level = leaves.length ? leaves.map(fromHex) : [await sha(new Uint8Array())];
  while (level.length > 1) {
    const next = [];
    for (let i = 0; i + 1 < level.length; i += 2) { const b = new Uint8Array(64); b.set(level[i]); b.set(level[i + 1], 32); next.push(await sha(b)); }
    if (level.length % 2) next.push(level[level.length - 1]);
    level = next;
  }
  return { root: hex(level[0]), count: lines.length, leaves };
}
