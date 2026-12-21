// What leaves the browser in an error report: the failed request's model, the current setting, the HTTP status,
// the cause, the summary part, elapsed time and retry count must reach the description text of the current
// server, and the older server's payload as well. No mail is sent; the payload is built and inspected only.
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
vm.runInContext(src.slice(a, b) + ["failureDigest", "diagnosticNote", "compactTraceSummary", "legacyDiagnosticPayload", "webDigest"].map(n => extract("function " + n + "(")).join("\n") +
  "\nthis.sanitize=sanitizeDetailedReport;this.failureDigest=failureDigest;this.diagnosticNote=diagnosticNote;this.legacyDiagnosticPayload=legacyDiagnosticPayload;", ctx);

const at = s => "2026-12-22T01:00:" + String(s).padStart(2, "0") + ".000Z";
const env = { browserFamily: "Chrome", browserVersion: "130", osFamily: "Windows", osVersion: "11", manager: "Tampermonkey", stage: "ready", frameCount: 1, readyFrameCount: 1, hookPresent: true, gmGet: true, gmModernGet: true };
const raw = {
  exportedAt: at(59), environment: env,
  // the user switched models after the failure: the setting differs from the failed request
  snapshot: { model: "chatgpt/gpt-5.2-codex", storage: "gm", stateReadable: true },
  entries: [
    { at: at(1), event: "summary-api-start", model: "gemini/gemini-2.5-pro", promptChars: 24000, requestId: "qa1", part: 3, parts: 9 },
    { at: at(2), event: "api-retry", transportAttempt: 1, retryDelayMs: 10000, status: 503, reason: "http-503", model: "gemini/gemini-2.5-pro", requestId: "qa1", part: 3, parts: 9 },
    { at: at(30), event: "summary-api-error", model: "gemini/gemini-2.5-pro", status: 503, reason: "http-503", elapsedMs: 41000, requestId: "qa1", part: 3, parts: 9 },
    { at: at(31), event: "initial-part-stage", taskStage: "initial-api", part: 3, parts: 9, reason: "http-503", outcome: "error" }
  ],
  runtime: []
};
const data = ctx.sanitize(raw);
data.frames = []; data.runtime = data.runtime || [];
const digest = ctx.failureDigest(data);
for (const [label, re] of [["failed model", /최근 실패 모델 gemini\/gemini-2\.5-pro/], ["request model", /최근 요약 요청 gemini\/gemini-2\.5-pro/], ["current setting", /현재 설정 chatgpt\/gpt-5\.2-codex/],
  ["HTTP status", /HTTP 503/], ["cause", /서비스 일시 불가|http-503|503/], ["summary part", /요약 구간 3\/9/], ["retry count", /자동 재시도 1회/], ["elapsed", /41/]]) assert.match(digest, re, "digest keeps the " + label);
// the failure keeps its own model even though the setting changed afterwards
assert.ok(digest.indexOf("최근 실패 모델 gemini") < digest.indexOf("현재 설정 chatgpt"), "failed model listed before the current setting");
const note = ctx.diagnosticNote(data, "요약이 멈췄어요");
assert.match(note, /gemini\/gemini-2\.5-pro/); assert.match(note, /chatgpt\/gpt-5\.2-codex/);
assert.ok(note.length <= 1000, "the description fits the server limit");
// retry count stays in the structured entries sent to the current server
const sent = JSON.stringify(data);
assert.match(sent, /"transportAttempt":1/); assert.match(sent, /"model":"gemini\/gemini-2\.5-pro"/); assert.match(sent, /"part":3/);
// the older server only reads a short text: the models must survive its 480-character trace slice
const legacy = ctx.legacyDiagnosticPayload(data, "메모");
const text = JSON.stringify(legacy);
assert.match(text, /gemini\/gemini-2\.5-pro/, "legacy payload names the failed model");
assert.match(text, /chatgpt\/gpt-5\.2-codex/, "legacy payload names the current model");
assert.match(text, /503/);
// nothing secret rides along even if hostile text is placed in free fields
const hostile = ctx.sanitize({ ...raw, entries: [...raw.entries, { at: at(40), event: "summary-api-error", model: "openai/sk-FAKEKEY1234567890FAKEKEY", reason: "http-401 Bearer FAKE" }] });
assert.ok(!JSON.stringify(hostile).includes("FAKEKEY") && !JSON.stringify(hostile).includes("Bearer"));
console.log("report payload ok");
