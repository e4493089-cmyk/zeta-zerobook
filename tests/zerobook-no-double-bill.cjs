// A request that waited a long time and ended with no HTTP answer may already have been generated and billed.
// It is not sent again on its own: not as a retry and not as a split-and-resend. Only a connection that failed within
// seconds may be retried once. The running loops are exercised in tests/ui/build-loop-timeouts.cjs and zerobook-call-flow.cjs.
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
vm.runInContext(["requestMayHaveBeenGenerated", "apiRetryDelay", "apiTransportError"].map(n => extract("function " + n + "(")).join("\n"), ctx);
const MIN = 60000, big = "x".repeat(60000);
const make = (kind, response, waitMin) => ctx.apiTransportError(kind, response, "example", waitMin * MIN);
const resends = e => { let n = 0; for (let a = 0; ctx.apiRetryDelay(e, a) > 0; a++) n++; return { retries: n, split: !!e.zlmSplit }; };

const rows = [
  ["15분 무응답 네트워크 끊김", make("network", {}, 15), 0, false],
  ["15분 무응답 시간 초과", make("timeout", {}, 15), 0, false],
  ["10분 무응답 시간 초과", make("timeout", {}, 10), 0, false],
  ["5분 시간 초과", make("timeout", {}, 5), 0, false],
  ["145초 네트워크 끊김", make("network", {}, 145 / 60), 0, false],
  ["20초 네트워크 끊김", make("network", {}, 20 / 60), 0, false],
  ["19초 네트워크 끊김(처리 전 실패)", make("network", {}, 19 / 60), 1, false],
  ["사용자 취소", make("abort", {}, 20), 0, false],
  ["504 100초 뒤", Object.assign(new Error("x"), { zlmRetry: true, zlmHttp: 504, zlmWaitMs: 100000 }), 0, false],
  ["524 100초 뒤", Object.assign(new Error("x"), { zlmRetry: true, zlmHttp: 524, zlmWaitMs: 100000 }), 0, false],
  ...[408, 502, 503].map(h => [h + " 120초 뒤, 이유 없음", Object.assign(new Error("x"), { zlmRetry: true, zlmHttp: h, zlmProviderStatus: "unknown", zlmWaitMs: 120000 }), 0, false]),
  ["503 120초 뒤, 공급자가 과부하로 거절", Object.assign(new Error("x"), { zlmRetry: true, zlmHttp: 503, zlmProviderStatus: "UNAVAILABLE", zlmWaitMs: 120000 }), 2, false],
  ["503 바로 실패, 이유 없음", Object.assign(new Error("x"), { zlmRetry: true, zlmHttp: 503, zlmProviderStatus: "unknown", zlmWaitMs: 3000 }), 2, false],
  ["504 바로 실패", Object.assign(new Error("x"), { zlmRetry: true, zlmHttp: 504, zlmWaitMs: 3000 }), 1, false],
  ["401 인증", Object.assign(new Error("x"), { zlmHttp: 401, zlmWaitMs: 1000 }), 0, false],
];
for (const [name, e, retries, split] of rows) {
  const r = resends(e);
  assert.equal(r.retries, retries, name + ": 자동 재시도 " + r.retries + "회");
  assert.equal(r.split, split, name + ": 분할 재전송 " + r.split);
}
assert.match(make("timeout", {}, 15).message, /이미 답을 만들었을 수 있어요/, "중복 과금 가능성을 쉬운 문장으로 안내");
assert.doesNotMatch(make("network", {}, 19 / 60).message, /이미 답을 만들었을 수 있어요/, "처리 전 실패에는 안내하지 않음");
// A provider that says it refused did not generate: normal rules apply.
assert.equal(ctx.requestMayHaveBeenGenerated({ zlmHttp: 503, zlmWaitMs: 20 * MIN }), false);

// Static: no time-based split exists any more; the loops can only split on an explicit input-limit error
assert.ok(!/splitSlowRequest|zlmRepeatedTimeout/.test(src), "no time-based split-and-resend");
assert.ok(/if\(requestMayHaveBeenGenerated\(error\)\)return 0;/.test(src), "the retry decision uses the shared rule");
for (const kind of ["network", "timeout", "abort"]) assert.ok(!make(kind, {}, 30).zlmSplit, kind + " never asks for a split");
console.log("no double bill ok");
