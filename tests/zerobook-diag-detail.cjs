// "source-changed-or-mismatch" and "other" hid which check or error type was behind them. diagDetail names it from a
// fixed list and never from message text, so a report stays free of conversation content. Fictional data only.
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
const enumLine = src.split("\n").find(l => l.includes("DIAG_ENUMS.detailCode=["));
const ctx = { DIAG_ENUMS: {}, String, Error, TypeError, ReferenceError, RangeError };
vm.createContext(ctx);
vm.runInContext(enumLine + "\n" + extract("function diagDetail(") + "\nthis.d=diagDetail;", ctx);
const d = ctx.d, allowed = ctx.DIAG_ENUMS.detailCode;
const cases = [
  [Error("주입 원문 불일치"), "inject-original-mismatch"],
  [Error("저장 응답 원문·화자 불일치 · 백업 유지"), "save-response-mismatch"],
  [Error("서버 재조회 불일치 · 백업 유지"), "readback-mismatch"],
  [Error("저장 거절 후 원문 변경 · 백업 유지"), "rejected-then-changed"],
  [Error("응답 대화방 불일치"), "room-mismatch"],
  [Error("기억 백업 대상 불일치"), "target-mismatch"],
  [Object.assign(Error("x"), { carrierDifference: "parts" }), "parts"],
  [new TypeError("x is not a function"), "err-type"],
  [new ReferenceError("x is not defined"), "err-reference"],
  [new RangeError("bad"), "err-range"],
  [Object.assign(Error("x"), { name: "AbortError" }), "err-abort"],
  [Error("Failed to fetch"), "err-fetch"],
  [Error("알 수 없는 오류 내용 한국어 문장"), ""],
];
for (const [e, want] of cases) { const got = d(e); assert.equal(got, want, String(e.message)); if (got) assert.ok(allowed.includes(got), "code is allowed in reports: " + got); }
assert.equal(d(null), "", "null is safe");
// the result is a code from the fixed list, never the message
assert.ok(!allowed.includes("Failed to fetch"));
console.log("diag-detail ok");
