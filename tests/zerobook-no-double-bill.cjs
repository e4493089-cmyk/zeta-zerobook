// A request that waited a long time and ended with no HTTP answer may already have been generated and billed.
// Neither a plain retry nor a split-and-resend of the same turns may send it again on its own. Both decisions use one
// rule (requestMayHaveBeenGenerated); every resend site in the initial loop, the regular loop and the import loop goes through them.
"use strict";
const assert = require("node:assert/strict"), vm = require("node:vm"), fs = require("node:fs");
const src = fs.readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
function extract(start) {
  const i = src.indexOf(start); assert.ok(i >= 0, start);
  const from = src.slice(Math.max(0, i - 6), i) === "async " ? i - 6 : i;
  let k = src.indexOf("(", i), pd = 0; for (; k < src.length; k++) { if (src[k] === "(") pd++; else if (src[k] === ")" && --pd === 0) break; }
  let d = 0, j = src.indexOf("{", k); for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && --d === 0) break; }
  return src.slice(from, j + 1);
}
const ctx = {}; vm.createContext(ctx);
vm.runInContext(["requestMayHaveBeenGenerated", "apiRetryDelay", "apiTransportError", "splitSlowRequest"].map(n => extract("function " + n + "(")).join("\n"), ctx);
const MIN = 60000, big = "x".repeat(60000);
const make = (kind, response, waitMin) => ctx.apiTransportError(kind, response, "example", waitMin * MIN);
const resends = e => { let n = 0; for (let a = 0; ctx.apiRetryDelay(e, a) > 0; a++) n++; return { retries: n, split: ctx.splitSlowRequest(e, [1, 2], big, 0) || (e.zlmReason === "network" && ctx.splitSlowRequest({ ...e, zlmRepeatedTimeout: true }, [1, 2], big, 0)) }; };

const rows = [
  ["15분 무응답 네트워크 끊김", make("network", {}, 15), 0, false],
  ["15분 무응답 시간 초과", make("timeout", {}, 15), 0, false],
  ["10분 무응답 시간 초과", make("timeout", {}, 10), 0, false],
  ["5분 시간 초과(생성 전 끊김 가능)", make("timeout", {}, 5), 0, true],
  ["30초 네트워크 끊김", make("network", {}, .5), 1, true],
  ["사용자 취소", make("abort", {}, 20), 0, false],
  ["401 인증", Object.assign(new Error("x"), { zlmHttp: 401, zlmWaitMs: 1000 }), 0, false],
];
for (const [name, e, retries, split] of rows) {
  const r = resends(e);
  assert.equal(r.retries, retries, name + ": 자동 재시도 " + r.retries + "회");
  assert.equal(r.split, split, name + ": 분할 재전송 " + r.split);
}
assert.match(make("timeout", {}, 15).message, /이미 답을 만들었을 수 있어요/, "중복 과금 가능성을 쉬운 문장으로 안내");
assert.doesNotMatch(make("timeout", {}, 5).message, /이미 답을 만들었을 수 있어요/, "짧은 대기에는 안내하지 않음");
// An HTTP error answered after a long time was not silently generated: normal rules apply.
assert.equal(ctx.requestMayHaveBeenGenerated({ zlmHttp: 503, zlmWaitMs: 20 * MIN }), false);

// Static: every automatic resend in the loops is guarded by one of the two decisions
const calls = [...src.matchAll(/splitSlowRequest\(/g)].length;
assert.equal(calls, 3, "definition + initial loop + regular loop (import loop must use it as well)");
assert.ok(/function splitSlowRequest\(error,refs,prompt,alreadySplit\)\{\n\s+if\(requestMayHaveBeenGenerated\(error\)\)return false;/.test(src), "the split decision starts with the shared rule");
assert.ok(/if\(requestMayHaveBeenGenerated\(error\)\)return 0;/.test(src), "the retry decision uses the shared rule");
console.log("no double bill ok");
