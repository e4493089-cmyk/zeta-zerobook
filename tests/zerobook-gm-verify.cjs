// A userscript manager that acknowledges GM_setValue but does not keep the value made saved memories and notes revert
// after a reload while the screen said "saved". Saving state and settings must read the value back and fail loudly
// when it was not kept. A kept value, a newer revision from another tab and unrelated keys must not fail. Fictional data only.
"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
function extract(start) {
  const i = src.indexOf(start); assert.ok(i >= 0, "missing: " + start);
  let depth = 0, j = src.indexOf("{", src.indexOf(")", i));
  for (; j < src.length; j++) { if (src[j] === "{") depth++; else if (src[j] === "}" && --depth === 0) break; }
  return src.slice(i, j + 1);
}
const store = new Map(); let dropWrites = false, staleWrites = false;
const ctx = {
  Date, JSON, Number, String, Error, Promise, setTimeout,
  readValue: async (k, d) => store.has(k) ? JSON.parse(store.get(k)) : d,
  writeValue: async (k, v) => { if (!dropWrites) store.set(k, JSON.stringify(v)); },
  diagnosticPerf: () => 0, runtimeDiag: () => {}, diagReason: e => /저장 버전 확인 실패/.test(e.message) ? "storage-unverified" : "x"
};
vm.createContext(ctx);
vm.runInContext([extract("function diagnosticKey("), extract("async function verifyGMWrite("), extract("async function diagnosticGM(")].join("\n") + "\nthis.gm=diagnosticGM;", ctx);
(async () => {
  const S = "zetaMemory.v2.state", T = "zetaMemory.v2.settings";
  await ctx.gm("write", S, { revision: 1 }); await ctx.gm("write", T, { a: 1, note: "x" });
  assert.equal(JSON.parse(store.get(T)).note, "x", "a kept write passes");
  // the manager acknowledges but keeps nothing
  dropWrites = true;
  await assert.rejects(ctx.gm("write", T, { a: 2, note: "new" }), /저장 버전 확인 실패/, "a dropped settings write is reported");
  await assert.rejects(ctx.gm("write", S, { revision: 2 }), /저장 버전 확인 실패/, "a dropped state write is reported");
  dropWrites = false;
  // another tab already saved a newer state: ours is not "lost"
  store.set(S, JSON.stringify({ revision: 9 }));
  ctx.writeValue = async () => {};
  await ctx.gm("write", S, { revision: 5 });
  // same content, other key order / a copy: kept, not lost
  ctx.readValue = async (k) => ({ note: "x", a: 1, nested: { z: 1, y: 2 } });
  ctx.writeValue = async () => {};
  await ctx.gm("write", T, { a: 1, nested: { y: 2, z: 1 }, note: "x" });
  await assert.rejects(ctx.gm("write", T, { a: 1, nested: { y: 3, z: 1 }, note: "x" }), /저장 버전 확인 실패/, "different content still fails");
  // unrelated keys are not read back
  let reads = 0; ctx.readValue = async () => { reads++; return null; };
  await ctx.gm("write", "zetaMemory.v2.other", { z: 1 });
  assert.equal(reads, 0, "other keys are not verified");
  console.log("gm-verify ok");
})().catch(e => { console.error(e); process.exitCode = 1; });
