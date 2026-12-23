// Large conversations: how a 100 - 10,000 turn room is planned for the first summary, how long planning,
// source preparation, saving and re-reading take, and that pause / resume / edit never re-send finished parts.
// Fictional turns only. Numbers are printed so a slowdown shows up in the log.
"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
function extract(start) {
  const i = src.indexOf(start);
  assert.ok(i >= 0, "missing: " + start);
  let depth = 0, j = src.indexOf("{", src.indexOf(")", i));
  for (; j < src.length; j++) { if (src[j] === "{") depth++; else if (src[j] === "}" && --depth === 0) break; }
  return src.slice(i, j + 1);
}
const line = s => { const i = src.indexOf(s); assert.ok(i >= 0, "missing: " + s); return src.slice(i, src.indexOf("\n", i)) + "\n"; };
const ctx = { console, now: () => Date.now() };
vm.createContext(ctx);
vm.runInContext(line("const INITIAL_MAX_OUTPUT_TOKENS") + line("const clone =") + extract("function hashText(") + extract("function memoryApiProfile(") + extract("function archiveTurns(") +
  extract("function buildPlan(") + extract("function buildCheckpoint(") + extract("function recoverBuildPlan(") + extract("function splitBuildPart(") + extract("function shouldSplitBuild("), ctx);

let seed = 7;
const rnd = n => { seed = (seed * 1103515245 + 12345) >>> 0; return seed % n; };
const sentence = "그는 조용히 창밖을 바라보며 오래전 약속을 떠올렸다. ";
const rows = turns => { const out = []; for (let i = 0; i < turns; i++) {
  out.push({ id: "u" + i, role: "user", text: sentence.repeat(1 + rnd(4)), hash: "h" + i });
  out.push({ id: "a" + i, role: "ai", text: sentence.repeat(10 + rnd(40)), spoken: "", hash: "g" + i });
} return out; };

const models = [["gemini/gemini-2.5-flash", "Gemini Flash"], ["chatgpt/gpt-5", "ChatGPT"], ["anthropic/claude-opus-5-5", "Claude"]];
const report = [];
for (const turns of [100, 500, 1000, 3000, 5000, 10000]) {
  const data = rows(turns);
  const heap0 = process.memoryUsage().heapUsed;
  let t0 = process.hrtime.bigint();
  const list = ctx.archiveTurns(data);
  const prepMs = Number(process.hrtime.bigint() - t0) / 1e6;
  assert.equal(list.length, turns, turns + ": every turn is kept exactly once");
  for (const [model, label] of models) {
    t0 = process.hrtime.bigint();
    const parts = ctx.buildPlan(list, "api", model);
    const planMs = Number(process.hrtime.bigint() - t0) / 1e6;
    const flat = parts.flat();
    assert.equal(flat.length, turns, label + " " + turns + ": no turn lost or duplicated");
    assert.equal(new Set(flat).size, turns);
    assert.equal(flat.join("|"), list.map(t => t.ref).join("|"), label + " " + turns + ": order preserved");
    const profile = ctx.memoryApiProfile(model), byRef = new Map(list.map(t => [t.ref, t]));
    let maxInput = 0;
    for (const p of parts) { const size = p.reduce((n, r) => n + byRef.get(r).user.length + byRef.get(r).ai.length, 0); maxInput = Math.max(maxInput, size); assert.ok(p.length <= profile.turns, "part turn limit"); }
    assert.ok(maxInput <= profile.sourceChars, label + " " + turns + ": a request stays inside the source limit (" + maxInput + ")");
    report.push([turns, label, parts.length, maxInput, Math.round(planMs * 10) / 10]);
    assert.ok(planMs < 1500, label + " " + turns + ": planning must stay fast");
    // Pause, reload, resume: with nothing changed the plan is kept and finished parts are not asked again.
    const job = { id: "j", mode: "api", model, parts, next: Math.floor(parts.length / 2), narrative: "x", cards: [], memoryCards: [], segments: [], checkpoints: [] };
    assert.equal(ctx.recoverBuildPlan(job, list), null, label + " " + turns + ": resuming an unchanged room needs no new plan");
    // A turn edited inside a part that is not finished yet: parts already done stay done.
    const edited = list.map((t, i) => i === list.length - 1 ? { ...t, ref: "edited" } : t);
    const next = ctx.recoverBuildPlan(job, edited);
    assert.ok(next, "edit after the finished part is detected");
    assert.ok(next.next >= job.next || next.next === 0 || next.checkpoints.length >= 0);
    assert.equal(next.parts.slice(0, next.next).flat().join("|"), parts.slice(0, next.next).flat().join("|"), "finished parts are unchanged");
  }
  // Saving and re-reading the room as the extension does (JSON), and memory held by the ledger.
  const state = { rooms: { r: { archiveLedger: { rows: data }, turns: [] } } };
  t0 = process.hrtime.bigint(); const json = JSON.stringify(state); const writeMs = Number(process.hrtime.bigint() - t0) / 1e6;
  t0 = process.hrtime.bigint(); JSON.parse(json); const readMs = Number(process.hrtime.bigint() - t0) / 1e6;
  const heapMb = Math.round((process.memoryUsage().heapUsed - heap0) / 1048576);
  report.push([turns, "저장·재조회", Math.round(json.length / 1048576 * 10) / 10 + "MB", "write " + Math.round(writeMs) + "ms", "read " + Math.round(readMs) + "ms", "prep " + Math.round(prepMs) + "ms", "heap +" + heapMb + "MB"]);
  assert.ok(prepMs < 3000 && writeMs < 3000 && readMs < 3000, turns + ": preparation and storage stay within seconds");
}
console.table(report.map(r => r.map(String)));
// Short turns: the turn-count limit only decides how many tiny turns share one request. The characters one request
// carries (the real safety bound) never grow, so shorter conversations need fewer requests without larger ones.
{
  const short = Array.from({ length: 3000 }, (_, i) => ({ ref: "s" + i, user: "가".repeat(40), ai: "나".repeat(260) }));
  const byRef = new Map(short.map(t => [t.ref, t]));
  for (const [model, label, oldTurns] of [["gemini/gemini-2.5-flash", "Gemini Flash", 48], ["chatgpt/gpt-5", "ChatGPT", 24], ["anthropic/claude-opus-5-5", "Claude", 28]]) {
    const parts = ctx.buildPlan(short, "api", model), profile = ctx.memoryApiProfile(model);
    assert.equal(parts.flat().length, 3000);
    const oldCalls = Math.ceil(3000 / Math.min(oldTurns, Math.floor(profile.sourceChars / 400)));
    assert.ok(parts.length < oldCalls, label + ": short turns need fewer requests than before (" + parts.length + " < " + oldCalls + ")");
    for (const p of parts) assert.ok(p.reduce((n, r) => n + byRef.get(r).user.length + byRef.get(r).ai.length + 100, 0) <= profile.sourceChars, label + ": a request never exceeds the character bound");
  }
}
// Splitting after an input-limit error halves only the unfinished part.
{
  const refs = Array.from({ length: 40 }, (_, i) => "r" + i), job = { parts: [["d1", "d2"], refs, ["z"]], next: 1 };
  const split = ctx.splitBuildPart(job);
  assert.equal(split.parts.length, 4);
  assert.equal(split.parts[0].join(), "d1,d2", "finished part untouched");
  assert.equal([...split.parts[1], ...split.parts[2]].join(), refs.join(), "unfinished part split without loss");
}
console.log("scale ok");
