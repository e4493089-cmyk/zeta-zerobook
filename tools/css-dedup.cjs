// Dev tool: removes declarations that a later rule with the SAME selector text, in the same at-rule context, overrides
// (same property, equal or higher importance). Equal selectors have equal specificity, so the later one always wins and the
// earlier declaration can never take effect. The CSS of the panel is built from many strings at run time, so the tool works on
// the joined text (see docs/BETA_FULL_AUDIT.md for the measurement).
"use strict";
const fs = require("fs");
function parseBlocks(css) { // -> [{type:"rule",sel,decls:[{prop,value,imp,raw}]},{type:"at",head,children}] ; keeps unknown text as raw
  let i = 0; const out = [];
  const skipWs = () => { while (i < css.length && /\s/.test(css[i])) i++; };
  while (true) {
    skipWs(); if (i >= css.length || css[i] === "}") return { items: out, end: i };
    if (css.startsWith("/*", i)) { const e = css.indexOf("*/", i); out.push({ type: "raw", text: css.slice(i, e + 2) }); i = e + 2; continue; }
    const start = i; while (i < css.length && css[i] !== "{" && css[i] !== ";" && css[i] !== "}") i++;
    if (css[i] !== "{") { out.push({ type: "raw", text: css.slice(start, i + 1) }); i++; continue; }
    const head = css.slice(start, i).trim(); i++;
    if (head.startsWith("@media") || head.startsWith("@supports") || head.startsWith("@container")) { const inner = parseBlocks(css.slice(i)); out.push({ type: "at", head, children: inner.items }); i += inner.end + 1; continue; }
    const e = (() => { let d = 1, k = i; while (k < css.length && d) { if (css[k] === "{") d++; else if (css[k] === "}") d--; k++; } return k; })();
    const body = css.slice(i, e - 1); i = e;
    if (head.startsWith("@")) { out.push({ type: "raw", text: head + "{" + body + "}" }); continue; }
    const decls = []; let depth = 0, cur = "", q = null;
    for (const ch of body) { if (q) { cur += ch; if (ch === q) q = null; continue; } if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; } if (ch === "(") depth++; if (ch === ")") depth--; if (ch === ";" && !depth) { if (cur.trim()) decls.push(cur.trim()); cur = ""; } else cur += ch; }
    if (cur.trim()) decls.push(cur.trim());
    out.push({ type: "rule", sel: head.replace(/\s+/g, " "), decls: decls.map(d => { const c = d.indexOf(":"); const prop = d.slice(0, c).trim().toLowerCase(); let value = d.slice(c + 1).trim(); const imp = /!\s*important\s*$/i.test(value); return { prop, value, imp, raw: d }; }) });
  }
}
function dedupItems(items, stats) {
  const rules = items.filter(x => x.type === "rule");
  // walk from the end: remember the strongest later declaration per (selector, property)
  const later = new Map(); // key -> {imp}
  for (let k = items.length - 1; k >= 0; k--) {
    const it = items[k];
    if (it.type === "at") { dedupItems(it.children, stats); continue; }
    if (it.type !== "rule") continue;
    const kept = [], seenHere = new Map();
    for (let d = it.decls.length - 1; d >= 0; d--) { // inside a rule the last wins too
      const decl = it.decls[d], key = it.sel + "\u0000" + decl.prop, prior = later.get(key) || seenHere.get(key);
      if (prior && (decl.imp ? prior.imp : true) && !/^(--|-webkit-|-moz-)/.test(decl.prop) && !/\bvar\(|\bfallback/i.test("")) { stats.removed++; stats.bytes += decl.raw.length + 1; continue; }
      kept.unshift(decl); if (!seenHere.has(key) || decl.imp) seenHere.set(key, decl);
    }
    for (const [key, decl] of seenHere) if (!later.has(key) || (decl.imp && !later.get(key).imp)) later.set(key, decl);
    it.decls = kept;
  }
}
function print(items, indent = "") {
  return items.map(it => {
    if (it.type === "raw") return it.text;
    if (it.type === "at") return it.head + "{" + print(it.children) + "}";
    if (!it.decls.length) return "";
    return it.sel + "{" + it.decls.map(d => d.raw).join(";") + "}";
  }).filter(Boolean).join("\n");
}
module.exports = { parseBlocks, dedupItems, print };
if (require.main === module) {
  // node tools/css-dedup.cjs panel.css [--write out.css] : reports (and optionally writes) a copy without dead declarations
  const file = process.argv[2], css = fs.readFileSync(file, "utf8"), parsed = parseBlocks(css), stats = { removed: 0, bytes: 0 };
  dedupItems(parsed.items, stats);
  const next = print(parsed.items);
  console.log("rules", (css.match(/\{/g) || []).length, "bytes", css.length, "-> removable declarations", stats.removed, "(" + stats.bytes + " bytes)");
  const w = process.argv.indexOf("--write"); if (w > 0) fs.writeFileSync(process.argv[w + 1], next);
}
