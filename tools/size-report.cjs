#!/usr/bin/env node
// Size report for zerobook.user.js: the ZeroBook core and Zero Lab are measured apart.
//   node tools/size-report.cjs                      report for the working copy
//   node tools/size-report.cjs --git <rev>          report for a committed copy (e.g. the last release)
//   node tools/size-report.cjs --write-baseline <label> [--git <rev>]   store it in docs/size-baseline.json
// "core" = everything outside the ZEROBOOK_ADDON_ENGINE_BEGIN/END block. "Zero Lab" = that block, split by section anchors
// (the anchors are code that exists anyway; if one moves the report stops instead of guessing).
"use strict";
const fs = require("node:fs"), path = require("node:path"), cp = require("node:child_process");
const ROOT = path.join(__dirname, ".."), BASELINE_FILE = path.join(ROOT, "docs", "size-baseline.json");
const V1917 = 922149;   // v1.9.17, the size the old +28% guard is measured from
const bytes = s => Buffer.byteLength(s, "utf8");

function readSource(rev) {
  if (!rev) return fs.readFileSync(path.join(ROOT, "zerobook.user.js"), "utf8").replace(/\r\n/g, "\n");
  const r = cp.spawnSync("git", ["show", rev + ":zerobook.user.js"], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) return null;
  return r.stdout.replace(/\r\n/g, "\n");
}
function lineStart(text, re, from = 0) { const m = re.exec(text.slice(from)); return m ? from + m.index : -1; }
function measure(text) {
  const BEGIN = "// ZEROBOOK_ADDON_ENGINE_BEGIN", END = "// ZEROBOOK_ADDON_ENGINE_END";
  const b = text.indexOf(BEGIN), e0 = text.indexOf(END);
  if (b < 0 || e0 < 0 || e0 < b) return { total: bytes(text), core: bytes(text), engine: 0, parts: null, note: "no Zero Lab block" };
  const bs = text.lastIndexOf("\n", b) + 1, e = (text.indexOf("\n", e0) < 0 ? text.length : text.indexOf("\n", e0) + 1);
  const engine = text.slice(bs, e), core = text.slice(0, bs) + text.slice(e);
  const at = re => lineStart(engine, re);
  const missing = [], pos = {};
  for (const [k, re] of Object.entries({
    css: /^if\(!inChatFrame\) panelSheets\.push\(`#zlm-overlay #zlm-addon-engine\{/m,
    uiStart: /^async function initAddonEngine\(/m, viewerStart: /^async function renderViewerFrame\(/m,
    tarot: /^if\(isTA\)\{/m, board: /^if\(isCB\)\{/m, love: /^let partner=people\[0\]/m
  })) { pos[k] = at(re); if (pos[k] < 0) missing.push(k); }
  if (missing.length) return { total: bytes(text), core: bytes(core), engine: bytes(engine), parts: null, note: "section anchors missing: " + missing.join(", ") };
  const nl = i => { const j = engine.indexOf("\n", i); return j < 0 ? engine.length : j + 1; };
  const boardEnd = nl(engine.indexOf("viewer.append(shell);render();viewer.hidden=false;return;", pos.board));
  const loveEndMark = engine.indexOf("viewer.append(phone);await mountLove()", pos.love);
  const loveEnd = nl(nl(loveEndMark));   // that line and the closing brace of the function
  const ranges = { "공통 CSS(설정창·툴바·스토어)": [pos.css, nl(pos.css)], "공통 UI(설정창·툴바·스토어)": [pos.uiStart, pos.viewerStart], "타로": [pos.tarot, pos.board], "웹소 커뮤니티": [pos.board, boardEnd], "러브잇": [pos.love, loveEnd] };
  const sb = engine.indexOf("// ZEROLAB_USER_STORE_BEGIN"), se = engine.indexOf("// ZEROLAB_USER_STORE_END");
  if (sb >= 0 && se > sb) ranges["사용자 스토어"] = [sb, nl(se)];
  const names = Object.keys(ranges);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    const [a0, a1] = ranges[names[i]], [b0, b1] = ranges[names[j]];
    if (a0 < b1 && b0 < a1) {
      return { total: bytes(text), core: bytes(core), engine: bytes(engine), parts: null, note: "section anchors overlap: " + names[i] + " / " + names[j] };
    }
  }
  const parts = {};
  for (const [name, [a, z]] of Object.entries(ranges)) parts[name] = bytes(engine.slice(a, z));
  const used = Object.values(parts).reduce((s, v) => s + v, 0);
  parts["엔진·뷰어(검증·저장·설치·실행·공통 뷰어)"] = bytes(engine) - used;
  return { total: bytes(text), core: bytes(core), engine: bytes(engine), parts, note: "" };
}
function addonFiles() {   // presets and resources live outside the userscript
  const out = {}, dir = path.join(ROOT, "addons");
  if (!fs.existsSync(dir)) return out;
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(x => x.isDirectory() ? walk(path.join(d, x.name)) : [path.join(d, x.name)]);
  for (const f of walk(dir)) { const rel = path.relative(dir, f).split(path.sep); const k = rel.length > 1 ? rel[0] : "(catalog)"; out[k] = (out[k] || 0) + fs.statSync(f).size; }
  return out;
}
const kb = n => (n / 1024).toFixed(1) + " KB";
const pct = (n, base) => (base ? (n >= base ? "+" : "") + ((n - base) / base * 100).toFixed(2) + "%" : "-");
function loadBaseline() { try { return JSON.parse(fs.readFileSync(BASELINE_FILE, "utf8")); } catch (_) { return null; } }
function stableRef() {
  const r = cp.spawnSync("git", ["rev-parse", "--verify", "-q", "origin/main"], { cwd: ROOT, encoding: "utf8" });
  if (r.status !== 0) return null;
  const text = readSource("origin/main"); if (!text) return null;
  const v = (text.match(/^\/\/ @version\s+(\S+)/m) || [])[1] || "?";
  return { version: v, ...measure(text) };
}
module.exports = { measure, readSource, addonFiles, loadBaseline, stableRef, V1917, kb, pct, BASELINE_FILE };

if (require.main === module) {
  const a = process.argv.slice(2), gi = a.indexOf("--git"), rev = gi >= 0 ? a[gi + 1] : "", wi = a.indexOf("--write-baseline");
  const text = readSource(rev); if (!text) { console.error("cannot read zerobook.user.js at " + rev); process.exit(2); }
  const m = measure(text), base = loadBaseline(), stable = stableRef();
  console.log(`제로북 크기 보고 (${rev || "작업 폴더"})`);
  console.log(`- 전체 userscript   ${m.total.toLocaleString()} B (${kb(m.total)})  v1.9.17 대비 ${pct(m.total, V1917)}  (참고: 예전 28% 기준은 이 수치였음)`);
  console.log(`- 제로북 본체       ${m.core.toLocaleString()} B (${kb(m.core)})  v1.9.17 대비 ${pct(m.core, V1917)}  ← 28% 한도 대상`);
  console.log(`- 제로랩 엔진 구간  ${m.engine.toLocaleString()} B (${kb(m.engine)})`);
  if (m.parts) for (const [k, v] of Object.entries(m.parts)) console.log(`    · ${k.padEnd(34)} ${String(v).padStart(8)} B  ${kb(v).padStart(9)}  ${(v / m.engine * 100).toFixed(1)}%`);
  else console.log("  (구성 측정 불가: " + m.note + ")");
  const af = addonFiles(); const addonTotal = Object.values(af).reduce((s, v) => s + v, 0);
  console.log(`- userscript 밖 프리셋·리소스(addons/) ${kb(addonTotal)}: ` + Object.entries(af).map(([k, v]) => k + " " + kb(v)).join(", "));
  if (stable) console.log(`- 최신 안정판(origin/main ${stable.version}) 전체 ${kb(stable.total)} · 본체 대비 beta 본체 ${pct(m.core, stable.core)}`);
  if (base) console.log(`- 직전 배포 ${base.label}: 전체 ${pct(m.total, base.total)} (${m.total - base.total >= 0 ? "+" : ""}${m.total - base.total} B) · 본체 ${pct(m.core, base.core)} (${m.core - base.core >= 0 ? "+" : ""}${m.core - base.core} B) · 제로랩 ${pct(m.engine, base.engine)} (${m.engine - base.engine >= 0 ? "+" : ""}${m.engine - base.engine} B)`);
  if (wi >= 0) {
    const label = a[wi + 1]; if (!label || label.startsWith("--")) { console.error("label required"); process.exit(2); }
    fs.writeFileSync(BASELINE_FILE, JSON.stringify({ label, total: m.total, core: m.core, engine: m.engine, parts: m.parts }, null, 2) + "\n");
    console.log("기준값 저장: " + path.relative(ROOT, BASELINE_FILE) + " (" + label + ")");
  }
}
