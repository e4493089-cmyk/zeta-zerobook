// How the first-summary budget behaves as a saved summary grows: when new turns are appended without rewriting
// the old text, when a full rewrite is forced, what the length floor demands, and that the floor can never ask
// for more than half of the old text or 60% of the limit. Reproduces the two reported shortfalls.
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
const ctx = {};
vm.createContext(ctx);
vm.runInContext(extract("function narrativeQuality(") + extract("function preserveNarrative(") + extract("function consolidationTarget(")+extract("function turnAppendBudget(")+extract("function narrativeBudgetHint("), ctx);

// The two shortfalls from real reports: the floor is exactly half of the old text, so the model had cut it by more than half.
for (const [base, got, floor] of [[9824, 1756, 4912], [5990, 679, 2995]]) {
  const q = ctx.narrativeQuality("가".repeat(got), base, 60, 15, 20000);
  assert.equal(q.summaryFloor, floor, "reported floor " + floor);
  assert.ok(q.qualitySuspect, got + " characters is held back");
  // A summary that keeps at least half and the new events is accepted: the floor is not a hard wall.
  assert.ok(!ctx.narrativeQuality("가".repeat(floor), base, 60, 15, 20000).qualitySuspect, "exactly the floor is accepted");
}
// Invariants of the floor over a grid.
for (const max of [1000, 3000, 6000, 12000, 20000]) for (const base of [0, 300, 1000, 3000, 6000, 10000, 20000]) if (base <= max) for (const refs of [0, 10, 30, 100, 400]) for (const add of [5, 15, 30]) {
  const q = ctx.narrativeQuality("", base, refs, add, max);
  assert.ok(q.summaryFloor <= Math.max(900, Math.floor(max * .6)), "floor never above 900 or 60% of limit");
  assert.ok(q.summaryFloor <= Math.max(Math.floor(base * .5), 900), "floor never above half of the old text (or 900)");
  assert.ok(q.summaryFloor <= max, "floor never above the limit");
}
// Appending versus rewriting: how many updates fit before a full rewrite is required.
const rows = [];
for (const max of [6000, 12000, 20000]) for (const add of [5, 15, 30]) {
  let base = 1500, appends = 0, firstRewriteAt = null;
  for (let step = 1; step <= 60; step++) {
    const room = ctx.turnAppendBudget("가".repeat(base), add, max);
    if (!room) { firstRewriteAt = step; break; }
    base += Math.min(room, Math.max(320, add * 22)); appends++;
  }
  rows.push([max, add + "턴씩", appends + "번 덧붙임", firstRewriteAt ? firstRewriteAt + "번째에 전체 재작성" : "60번까지 덧붙임", "그때 기존 " + base + "자"]);
  assert.ok(appends >= 1, "the first updates are appended, not rewritten");
}
console.table(rows);
// Merging a short new segment onto the old text is only used when it fits; it never drops old text.
const old = "가".repeat(5900), seg = "나".repeat(120);
assert.equal(ctx.preserveNarrative(old, seg, 6000), "", "no room: nothing merged");
assert.equal(ctx.preserveNarrative("가".repeat(3000), seg, 6000), "가".repeat(3000) + "\n\n" + seg, "old text kept whole, new segment added");
assert.equal(ctx.preserveNarrative("가".repeat(3000), "짧다", 6000), "", "a segment too short to trust is not merged");
// A nearly full summary asks for headroom (never below the floor); a roomy one does not.
for (const [base, max] of [[5400, 6000], [9824, 11500], [17500, 20000], [19900, 20000]]) {
  const floor = ctx.narrativeQuality("", base, 60, 15, max).summaryFloor, hint = ctx.narrativeBudgetHint(base, floor, max);
  const target = Number((hint.match(/ends near (\d+) characters/) || [])[1]);
  assert.ok(target >= floor + 200 || target >= floor, "target keeps the floor: " + base);
  assert.ok(target < max && target > 0, "target leaves headroom: " + base + " -> " + target);
}
assert.ok(!/ends near/.test(ctx.narrativeBudgetHint(3000, ctx.narrativeQuality("", 3000, 60, 15, 20000).summaryFloor, 20000)), "roomy summary: no extra headroom request");
console.log("narrative budget ok");
