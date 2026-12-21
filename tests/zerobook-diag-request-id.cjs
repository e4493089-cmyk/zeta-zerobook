// The error report ties each failure to its own request: retry count, summary part and model come from the events
// that carry the failed request's id, never from whatever happened later or from copies of the same event kept in
// more than one place. Fictional events only.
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
const a = src.indexOf("// ZEROBOOK_REPORT_SCHEMA_BEGIN"), b = src.indexOf("// ZEROBOOK_REPORT_SCHEMA_END");
const ctx = { EDITION: { versionSuffix: "-beta" } };
vm.createContext(ctx);
vm.runInContext(src.slice(a, b) + ["failureDigest", "compactTraceSummary"].map(n => extract("function " + n + "(")).join("\n") +
  "\nthis.sanitize=sanitizeDetailedReport;this.failureDigest=failureDigest;", ctx);
const at = (m, s) => "2026-12-22T01:" + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0") + ".000Z";
const M = "gemini/gemini-2.5-pro", M2 = "chatgpt/gpt-5.2";
const start = (t, id, extra = {}) => ({ at: t, event: "summary-api-start", model: M, requestId: id, ...extra });
const retry = (t, id, n, model = M) => ({ at: t, event: "api-retry", transportAttempt: n, retryDelayMs: 10000, status: 503, reason: "http-503", model, requestId: id });
const fail = (t, id, extra = {}) => ({ at: t, event: "summary-api-error", model: M, status: 503, reason: "http-503", elapsedMs: 20000, requestId: id, ...extra });
const digestOf = (entries, runtime = entries, frames = []) => {
  const d = ctx.sanitize({ exportedAt: at(59, 0), snapshot: { model: M, storage: "gm" }, entries, runtime });
  d.frames = frames.map(r => ({ runtime: ctx.sanitize({ entries: r }).entries })); d.runtime = d.runtime || [];
  return ctx.failureDigest(d);
};
const retries = d => Number((d.match(/자동 재시도 (\d+)회/) || [0, 0])[1]);
const part = d => (d.match(/요약 구간 (\d+\/\d+|미확인)/) || [])[1];

// retries 0, 1, 2
let d = digestOf([start(at(1, 0), "qa", { part: 3, parts: 9 }), fail(at(1, 20), "qa", { part: 3, parts: 9 })]);
assert.equal(retries(d), 0, "no retry is not shown as a retry"); assert.equal(part(d), "3/9");
d = digestOf([start(at(1, 0), "qa", { part: 3, parts: 9 }), retry(at(1, 5), "qa", 1), fail(at(1, 30), "qa", { part: 3, parts: 9 })]);
assert.equal(retries(d), 1);
d = digestOf([start(at(1, 0), "qa", { part: 3, parts: 9 }), retry(at(1, 5), "qa", 1), retry(at(1, 20), "qa", 2), fail(at(1, 50), "qa", { part: 3, parts: 9 })]);
assert.equal(retries(d), 2);

// the same event sits in the saved entries, the runtime list and a frame's runtime list: still one retry
const ev = [start(at(1, 0), "qa", { part: 3, parts: 9 }), retry(at(1, 5), "qa", 1), fail(at(1, 30), "qa", { part: 3, parts: 9 })];
d = digestOf(ev, ev, [ev]);
assert.equal(retries(d), 1, "one real retry counted once although three stores hold it");
// the same copies, without ids (older script data): matching time + attempt are one event as well
const old = ev.map(({ requestId, part, parts, ...x }) => x);
assert.equal(retries(digestOf(old, old, [old])), 1, "old data without ids is not double counted either");

// two different requests failing in the same second keep their own retries
const two = [start(at(2, 0), "qa", { part: 3, parts: 9 }), start(at(2, 0), "qb", { part: 4, parts: 9 }), retry(at(2, 5), "qa", 1), retry(at(2, 5), "qb", 1), retry(at(2, 15), "qb", 2), fail(at(2, 30), "qb", { part: 4, parts: 9 })];
d = digestOf(two, two, [two]);
assert.equal(retries(d), 2, "the failed request's own two retries; the other request's retry is not added"); assert.equal(part(d), "4/9");

// part 3 failed, part 4 then ran fine: the failure still says 3/9
const later = [start(at(3, 0), "qa", { part: 3, parts: 9 }), retry(at(3, 5), "qa", 1), fail(at(3, 30), "qa", { part: 3, parts: 9 }),
  { at: at(3, 40), event: "initial-part-stage", taskStage: "initial-api", part: 4, parts: 9 }, start(at(3, 41), "qc", { part: 4, parts: 9 }),
  { at: at(3, 55), event: "summary-api-success", model: M, requestId: "qc", elapsedMs: 14000 }];
d = digestOf(later);
assert.equal(part(d), "3/9", "later successful work is not attached to the earlier failure"); assert.equal(retries(d), 1);

// several models failing one after another: the latest failure's model, retries and part
const models = [start(at(4, 0), "qa", { part: 5, parts: 9 }), retry(at(4, 5), "qa", 1), fail(at(4, 30), "qa", { part: 5, parts: 9 }),
  { at: at(4, 40), event: "summary-api-start", model: M2, requestId: "qb", part: 5, parts: 9 }, { at: at(4, 50), event: "summary-api-error", model: M2, status: 400, reason: "model-not-found", requestId: "qb", part: 5, parts: 9 }];
d = digestOf(models);
assert.match(d, /최근 실패 모델 chatgpt\/gpt-5\.2/); assert.equal(retries(d), 0, "the second model had no retry; the first model's retry is not carried over");
// several parts failing in a row
const parts = [start(at(5, 0), "q1", { part: 6, parts: 9 }), fail(at(5, 10), "q1", { part: 6, parts: 9 }), start(at(5, 20), "q2", { part: 7, parts: 9 }), retry(at(5, 25), "q2", 1), fail(at(5, 40), "q2", { part: 7, parts: 9 })];
d = digestOf(parts); assert.equal(part(d), "7/9"); assert.equal(retries(d), 1);
// a failed request whose part was never recorded says so instead of borrowing another one
d = digestOf([{ at: at(6, 0), event: "initial-part-stage", taskStage: "initial-api", part: 2, parts: 9 }, start(at(6, 10), "qz"), fail(at(6, 20), "qz")]);
assert.equal(part(d), "미확인", "unknown part is stated, not guessed");
// the id carries no room, user or conversation data: only a short token passes the whitelist
const leak = ctx.sanitize({ exportedAt: at(59, 0), entries: [{ at: at(7, 0), event: "summary-api-start", model: M, requestId: "room-1234567-user@example.com" }, { at: at(7, 1), event: "summary-api-start", model: M, requestId: "q1a2b3c" }] });
assert.equal(leak.entries.length, 2); assert.equal(leak.entries[0].requestId, undefined, "free-text ids are dropped"); assert.equal(leak.entries[1].requestId, "q1a2b3c");
console.log("diag request id ok");
