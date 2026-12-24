#!/usr/bin/env node
// Compares the functions of the stable and the beta zerobook.user.js (never the generated beta file).
//   node tools/check-common.cjs <other-worktree> [--all] [--diff name] [--json]
// Default: a fixed list of important common functions. --all: every function that exists in either file.
// One missing or unparsable function never stops the run. Every function lands in exactly one class:
//   same            identical in both files
//   different       both have it, the code differs (a real implementation difference)
//   stable-only     only the stable file has it and nothing in beta looks like it
//   beta-only       only the beta file has it
//   renamed         name is gone on one side but another function there is almost the same code
//   merged          name is gone on one side but most of its distinctive text lives on in other code (check by hand)
//   intentional     removed on purpose, with a written reason in INTENTIONAL below (still listed, never hidden)
//   both-missing    named in the list but in neither file
//   parse-failed    the function exists but its end could not be found
// Exit code: 0 nothing to look at, 1 differences or missing code, 2 a comparison could not be made.
"use strict";
const fs = require("node:fs"), path = require("node:path"), cp = require("node:child_process"), os = require("node:os");
const args = process.argv.slice(2), flag = n => args.includes(n);
const diffIdx = args.indexOf("--diff"), diffName = diffIdx >= 0 ? args[diffIdx + 1] : "";
const other = args.find((a, i) => !a.startsWith("--") && !(diffIdx >= 0 && i === diffIdx + 1));
if (!other) { console.error("Pass the other checkout directory."); process.exit(2); }
const files = [path.join(__dirname, ".."), path.resolve(other)].map(p => { try { return fs.realpathSync(path.join(p, "zerobook.user.js")); } catch (e) { console.error("Cannot read " + p + ": " + e.message); process.exit(2); } });
if (files[0] === files[1]) { console.error("Two distinct worktrees are required."); process.exit(2); }
const sources = files.map(f => fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n"));
const isBeta = s => s.includes("// ZEROBOOK_ADDON_ENGINE_BEGIN");
if (isBeta(sources[0]) === isBeta(sources[1])) { console.error("Expected one stable and one beta source."); process.exit(2); }
const [stable, beta] = isBeta(sources[0]) ? [sources[1], sources[0]] : [sources[0], sources[1]];
const ver = s => (s.match(/@version\s+(\S+)/) || [, "?"])[1];
// the beta source keeps the old header; tools/make-beta.cjs writes the real beta number into the generated file
const betaRelease = (() => { try { return (fs.readFileSync(path.join(__dirname, "make-beta.cjs"), "utf8").match(/BETA_VERSION\s*=\s*process\.env\.ZEROBOOK_BETA_VERSION\s*\|\|\s*"([^"]+)"/) || [])[1] || ""; } catch (e) { return ""; } })();
const showVer = s => isBeta(s) && betaRelease ? betaRelease + " (소스 헤더 " + ver(s) + ")" : ver(s);

const IMPORTANT = [
  "archiveSerial", "handleClick", "commitArchiveDraft", "saveCard", "deleteCard", "saveState", "saveRoomCheckpoint", "retryRoomMutation",
  "sameBubbleText", "sameMultiCarrier", "sameCarrierPart", "pluginTextTarget", "verifyCarrierPart",
  "regularChunk", "splitSlowRequest", "generateVerifiedSummary", "summaryVariants", "memoryRequest", "gptLoginFinish",
  "readUpdateDot", "zbUpdateCheck", "paintLauncherAlert", "restoreBackup", "restoreCloudBackup", "mergeRoomBackup",
  "backupRestorePlan", "sanitizeDetailedReport", "diagnosticRecord"
];
// Removals that were decided on purpose. A name here is reported as "intentional" together with its reason, so a
// missing function is never silently treated as fine: add a line only with a written reason and where it is recorded.
const INTENTIONAL = {
  splitSlowRequest: "beta 1.10.61 단계2: 답을 받기 전 20초 이상 끊긴 요청을 시간만 보고 자동 분할·재전송하면 AI가 이미 답을 만든 뒤 같은 내용을 다시 보내 요금이 두 번 나감 (HANDOFF · 커밋 25df410)"
};

// ---- a small scanner that skips strings, template literals, comments and regex literals while matching braces ----
function endOfBlock(src, openIdx) {
  let depth = 0, i = openIdx, prev = "";
  const regexAfter = ch => "(,=:[!&|?{};+-*%<>~^".includes(ch) || ch === "";
  for (; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (c === "/" && n === "/") { i = src.indexOf("\n", i); if (i < 0) return -1; continue; }
    if (c === "/" && n === "*") { i = src.indexOf("*/", i + 2); if (i < 0) return -1; i++; continue; }
    if (c === "'" || c === '"') { for (i++; i < src.length && src[i] !== c; i++) if (src[i] === "\\") i++; prev = c; continue; }
    if (c === "`") { // template: skip text, recurse into ${ }
      for (i++; i < src.length && src[i] !== "`"; i++) {
        if (src[i] === "\\") { i++; continue; }
        if (src[i] === "$" && src[i + 1] === "{") { const e = endOfBlock(src, i + 1); if (e < 0) return -1; i = e; }
      }
      prev = "`"; continue;
    }
    if (c === "/" && regexAfter(prev)) {
      let j = i + 1, inClass = false;
      for (; j < src.length && src[j] !== "\n"; j++) { if (src[j] === "\\") { j++; continue; } if (src[j] === "[") inClass = true; else if (src[j] === "]") inClass = false; else if (src[j] === "/" && !inClass) break; }
      if (src[j] === "/") { i = j; prev = "/"; continue; }
    }
    if (c === "{") depth++;
    else if (c === "}") { depth--; if (depth === 0) return i; }
    if (!/\s/.test(c)) prev = c;
  }
  return -1;
}
function collect(src) {
  const found = new Map(), add = (name, text, bad) => { if (!found.has(name)) found.set(name, []); found.get(name).push({ text, bad }); };
  const declRe = /^[ \t]*(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/gm;
  for (const m of src.matchAll(declRe)) {
    const open = src.indexOf("{", src.indexOf(")", m.index + m[0].length - 1));
    const end = open < 0 ? -1 : endOfBlock(src, open);
    add(m[1], end < 0 ? "" : src.slice(m.index, end + 1).trim(), end < 0);
  }
  const arrowRe = /^[ \t]*(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>\s*/gm;
  for (const m of src.matchAll(arrowRe)) {
    const bodyStart = m.index + m[0].length;
    if (src[bodyStart] === "{") { const end = endOfBlock(src, bodyStart); add(m[1], end < 0 ? "" : src.slice(m.index, end + 1).trim(), end < 0); }
    else { const end = src.indexOf("\n", bodyStart); add(m[1], src.slice(m.index, end < 0 ? src.length : end).trim(), false); }
  }
  return found;
}
const norm = t => t.replace(/\/\/[^\n]*/g, "").replace(/\s+/g, " ").trim();
const words = t => new Set((t.match(/[A-Za-z_$][\w$]{2,}/g) || []));
const jaccard = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; return a.size + b.size - i ? i / (a.size + b.size - i) : 0; };
const literals = t => [...new Set((t.match(/(["'`])(?:(?!\1)[^\\\n]|\\.){8,}\1/g) || []).map(x => x.slice(1, -1)))];

const A = collect(stable), B = collect(beta);
const names = flag("--all") ? [...new Set([...A.keys(), ...B.keys()])].sort() : IMPORTANT;
const result = names.map(name => {
  const a = A.get(name), b = B.get(name);
  const row = { name, cls: "", note: "" };
  if (a && b) {
    if (a.some(x => x.bad) || b.some(x => x.bad)) { row.cls = "parse-failed"; row.note = "끝 위치를 찾지 못했어요"; return row; }
    const ta = a.map(x => norm(x.text)).join("\n"), tb = b.map(x => norm(x.text)).join("\n");
    row.cls = ta === tb ? "same" : "different";
    if (row.cls === "different") { row.stable = a[0].text.split("\n").length; row.beta = b[0].text.split("\n").length; row.note = `안정판 ${row.stable}줄 · 베타 ${row.beta}줄` + (a.length > 1 || b.length > 1 ? " · 같은 이름이 여러 곳에 있음" : ""); }
    return row;
  }
  if (!a && !b) { row.cls = "both-missing"; return row; }
  const [have, haveSrc, otherSrc, otherMap, side] = a ? [a, stable, beta, B, "stable-only"] : [b, beta, stable, A, "beta-only"];
  if (have.some(x => x.bad)) { row.cls = "parse-failed"; row.note = "끝 위치를 찾지 못했어요"; return row; }
  const text = norm(have[0].text), w = words(text);
  let best = { n: "", s: 0 };
  for (const [n, list] of otherMap) { if (!list[0] || list[0].bad) continue; const s = jaccard(w, words(norm(list[0].text))); if (s > best.s) best = { n, s }; }
  if (best.s >= .7) { row.cls = "renamed"; row.note = `${a ? "베타" : "안정판"}의 ${best.n}() 와 ${Math.round(best.s * 100)}% 같아요`; return row; }
  const lits = literals(text);
  if (lits.length >= 3) { const kept = lits.filter(l => otherSrc.includes(l)).length / lits.length; if (kept >= .5) { row.cls = "merged"; row.note = `고유 문구 ${Math.round(kept * 100)}%가 다른 코드에 남아 있어요 (직접 확인)`; return row; } }
  row.cls = INTENTIONAL[name] && side === "stable-only" ? "intentional" : side;
  if (row.cls === "intentional") row.note = INTENTIONAL[name];
  return row;
});

if (diffName) {
  const a = A.get(diffName), b = B.get(diffName);
  if (!a || !b) { console.error("The function must exist in both files."); process.exit(2); }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cc-")), fa = path.join(dir, "stable.js"), fb = path.join(dir, "beta.js");
  fs.writeFileSync(fa, a[0].text.replace(/;/g, ";\n").replace(/\{/g, "{\n")); fs.writeFileSync(fb, b[0].text.replace(/;/g, ";\n").replace(/\{/g, "{\n"));
  const r = cp.spawnSync("git", ["diff", "--no-index", "--no-color", "--unified=2", fa, fb], { encoding: "utf8" });
  console.log(r.stdout); fs.rmSync(dir, { recursive: true, force: true }); process.exit(0);
}
const by = {}; for (const r of result) (by[r.cls] ||= []).push(r);
if (flag("--json")) { console.log(JSON.stringify({ stable: ver(stable), beta: ver(beta), result }, null, 1)); }
else {
  console.log(`안정판 ${showVer(stable)} ↔ 베타 ${showVer(beta)} · 비교한 함수 ${result.length}개${flag("--all") ? " (전체)" : " (중요 목록)"}`);
  const label = { same: "양쪽 동일", different: "구현 차이", "stable-only": "안정판에만 존재", "beta-only": "베타에만 존재", renamed: "함수명 변경", merged: "다른 함수로 통합(후보)", intentional: "의도적 제거(기록 있음)", "both-missing": "양쪽 모두 없음", "parse-failed": "분석 실패" };
  for (const k of Object.keys(label)) {
    const list = by[k] || [];
    console.log(`\n[${label[k]}] ${list.length}`);
    if (k === "same" && list.length > 12) continue;
    for (const r of list.slice(0, flag("--all") && k !== "different" ? 40 : 400)) console.log("  - " + r.name + (r.note ? " · " + r.note : ""));
    if (flag("--all") && k !== "different" && list.length > 40) console.log("  … 외 " + (list.length - 40) + "개 (--json으로 전체)");
  }
}
const bad = result.filter(r => ["different", "stable-only", "beta-only", "renamed", "merged", "both-missing", "parse-failed", "intentional"].includes(r.cls));
process.exitCode = result.some(r => r.cls === "parse-failed") ? 2 : bad.length ? 1 : 0;
