// What the real saveState does when storage misbehaves: a failed write is reported to the caller (never "saved" silently),
// a version conflict puts the revision and time back, and a failed backup snapshot never makes a good save look failed.
"use strict";
const assert = require("node:assert/strict"), vm = require("node:vm"), fs = require("node:fs");
const src = fs.readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
function extract(start) {
  const i = src.indexOf(start); assert.ok(i >= 0, start);
  let k = src.indexOf("(", i), pd = 0; for (; k < src.length; k++) { if (src[k] === "(") pd++; else if (src[k] === ")" && --pd === 0) break; }
  let d = 0, j = src.indexOf("{", k); for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && --d === 0) break; }
  return src.slice(i, j + 1);
}
(async () => {
  const diag = [], warns = []; let clock = 5000, mode = "ok", snapMode = "ok", written = null;
  const ctx = {
    SCHEMA: 9, now: () => clock, Date, console: { warn: (...a) => warns.push(a[0]) }, Number, Object,
    runtimeDiag: (n, d) => diag.push([n, d]), diagnosticPerf: () => 1, diagDetail: () => "unknown", diagReason: e => (/conflict/.test(e.message) ? "storage-conflict" : "storage-error"),
    writeArchiveState: async (st, expected) => { if (mode === "conflict") throw Error("conflict"); if (mode === "quota") throw Error("quota exceeded"); written = { revision: st.revision, expected }; },
    saveSnapshot: async () => { if (snapMode === "fail") throw Error("snapshot disk full"); }
  };
  vm.createContext(ctx); vm.runInContext(extract("async function saveState("), ctx);
  const st = { revision: 4, updatedAt: 100, rooms: { a: {} } };
  await ctx.saveState(st, "t"); assert.equal(st.revision, 5); assert.equal(written.expected, 4); assert.equal(st.updatedAt, 5000);
  mode = "quota"; clock = 6000;
  await assert.rejects(ctx.saveState(st, "t"), /quota/, "a failed write reaches the caller");
  assert.ok(diag.some(([n, d]) => n === "state-write" && d.ok === false && d.reason === "storage-error"), "and is recorded");
  mode = "conflict"; const before = { revision: st.revision, updatedAt: st.updatedAt }; clock = 7000;
  await assert.rejects(ctx.saveState(st, "t"), /conflict/);
  assert.deepEqual({ revision: st.revision, updatedAt: st.updatedAt }, before, "a version conflict puts revision and time back");
  mode = "ok"; snapMode = "fail"; clock = 8000;
  await ctx.saveState(st, "t"); assert.equal(st.revision, before.revision + 1, "a failed snapshot does not fail a good save");
  assert.ok(diag.some(([n]) => n === "snapshot-write-error") && warns.length === 1);
  console.log("save failure ok");
})().catch(e => { console.error(e); process.exit(1); });
