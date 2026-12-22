// A summary that is nearly full must not need a full rewrite on every update. Simulation of repeated updates:
// the model condenses to the number the prompt asks for, then each update appends a new segment. Counts rewrites.
"use strict";
const assert = require("node:assert/strict"), vm = require("node:vm"), src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
function extract(start) {
  const i = src.indexOf(start); assert.ok(i >= 0, start);
  let k = src.indexOf("(", i), pd = 0; for (; k < src.length; k++) { if (src[k] === "(") pd++; else if (src[k] === ")" && --pd === 0) break; }
  let d = 0, j = src.indexOf("{", k); for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && --d === 0) break; }
  return src.slice(i, j + 1);
}
const c = {}; vm.createContext(c);
vm.runInContext(["consolidationTarget", "turnAppendBudget", "narrativeQuality", "narrativeBudgetHint"].map(n => extract("function " + n + "(")).join("\n"), c);
// both prompts use the same target
assert.ok(!/Math\.floor\(max\*\.72\)/.test(src) && !/Math\.floor\(max\*\.8\)\)\):0/.test(src), "no second, different rewrite target");
function simulate(max, segment, count, updates) {
  let base = Math.floor(max * .9), rewrites = 0, refs = 400, held = 0;
  for (let i = 0; i < updates; i++) {
    const limit = c.turnAppendBudget("x".repeat(base), count, max);
    if (limit) { const add = Math.min(segment, limit); base += add + 2; refs += count; }
    else {
      rewrites++;
      const floor = c.narrativeQuality("", base, refs, count, max).summaryFloor, target = c.consolidationTarget(max, floor);
      assert.ok(target >= floor, "the target is never below the minimum the validator demands");
      base = target; refs += count; if (base > max) held++;
    }
  }
  return { rewrites, held };
}
for (const [max, segment, count] of [[6000, 500, 20], [6000, 900, 20], [6000, 1100, 40], [10000, 700, 20], [20000, 900, 30], [3000, 400, 20]]) {
  const r = simulate(max, segment, count, 60);
  console.log("최대 " + max + " · 새 구간 " + segment + "자 · 60회 갱신 중 전체 재작성 " + r.rewrites + "회");
  assert.equal(r.held, 0);
  assert.ok(r.rewrites <= 30, "rewrites are not needed on every update (" + r.rewrites + "/60)");
}
// at the old target (80% -> 85% threshold) nearly every update needed a rewrite
const old = (max, seg, count) => { let base = Math.floor(max * .9), rw = 0; for (let i = 0; i < 60; i++) { const l = c.turnAppendBudget("x".repeat(base), count, max); if (l) base += Math.min(seg, l) + 2; else { rw++; base = Math.floor(max * .8); } } return rw; };
console.log("이전 기준(80%) 6000/900: 재작성 " + old(6000, 900, 20) + "회 → 지금 " + simulate(6000, 900, 20, 60).rewrites + "회");
assert.ok(simulate(6000, 900, 20, 60).rewrites < old(6000, 900, 20));
console.log("summary fullness ok");
