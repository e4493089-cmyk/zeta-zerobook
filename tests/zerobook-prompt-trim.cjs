// Prompt trimming: the paragraph about correcting stored records is left out only where nothing can be corrected
// (first part, no stored records, no correction turns). Everything the answer format depends on stays.
"use strict";
const assert = require("node:assert/strict"), vm = require("node:vm"), src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
function extract(start) {
  const i = src.indexOf(start); assert.ok(i >= 0, start);
  let k = src.indexOf("(", i), pd = 0; for (; k < src.length; k++) { if (src[k] === "(") pd++; else if (src[k] === ")" && --pd === 0) break; }
  let d = 0, j = src.indexOf("{", k); for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && --d === 0) break; }
  return src.slice(i, j + 1);
}
const c = { AUTO_NOTE_TYPES: ["event", "character", "relation", "thread"] }; vm.createContext(c);
vm.runInContext(src.match(/^ *const PROMPT_TRIM_EMPTY_CONTEXT=.*$/m)[0] + "\n" + ["correctionText", "noteDeltaInstructions"].map(n => extract("function " + n + "(")).join("\n"), c);
const plain = [{ user: "하린이 문을 열었다", ai: "도윤이 따라 들어갔다" }], fix = [{ user: "정정할게요. 도윤은 동생이 아니라 형이에요", ai: "알겠어요" }];
const existing = [{ id: "a", type: "event", title: "x", body: "y" }];
const first = c.noteDeltaInstructions([], plain), later = c.noteDeltaInstructions(existing, plain), corrected = c.noteDeltaInstructions([], fix), legacy = c.noteDeltaInstructions([]);
console.log("지시문 길이 · 첫 구간 " + first.length + " · 기존 기억 있음 " + later.length + " · 정정 턴 " + corrected.length + " · 인자 없음 " + legacy.length);
assert.ok(first.length < later.length - 400, "first part is shorter");
assert.equal(later.length - c.noteDeltaInstructions(existing, plain).length, 0);
assert.ok(later.includes("Prefer explicit corrections") && corrected.includes("Prefer explicit corrections") && legacy.includes("Prefer explicit corrections"), "kept wherever a correction can matter");
assert.ok(!first.includes("Prefer explicit corrections"));
assert.equal(c.noteDeltaInstructions(null, plain), "", "no structured memory: nothing added");
// what the answer depends on stays in the short version
for (const need of ["Maintain structured memory", "Allowed type values", "evidence", "knows", "life must be active/planned/pending/resolved/cancelled/historical", "New id must be the empty string", "Never invent filler", "op per item"]) assert.ok(first.includes(need) || first.toLowerCase().includes(need.toLowerCase()), "missing: " + need);
assert.ok(first.endsWith("[]") || first.includes("[Existing structured memory]"), "context block still delivered");
// the switch can restore the old text
assert.ok(/const PROMPT_TRIM_EMPTY_CONTEXT=true/.test(src));
console.log("prompt trim ok");
