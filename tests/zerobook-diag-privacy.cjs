// The report whitelist: whatever reaches it, fake keys, tokens, addresses, names and conversation text never come out,
// while real model names for every connection type survive so a report can name the model that failed.
"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
const a = src.indexOf("// ZEROBOOK_REPORT_SCHEMA_BEGIN"), b = src.indexOf("// ZEROBOOK_REPORT_SCHEMA_END");
assert.ok(a > 0 && b > a, "schema block present");
const ctx = { EDITION: { versionSuffix: "-beta" } };
vm.createContext(ctx);
vm.runInContext(src.slice(a, b) + "\nthis.diagnosticRecord=diagnosticRecord;this.sanitizeDetailedReport=sanitizeDetailedReport;", ctx);

const FAKE = ["sk-FAKEKEY1234567890", "AIzaFAKE1234567890abcdef", "Bearer FAKETOKENvalue", "eyJFAKEFAKEFAKE.payload.sig", "ghp_FAKEFAKEFAKEFAKE", "https://example.invalid/room/abc",
  "홍길동이 말한 비밀 문장", "user@example.invalid", "A".repeat(40), "0123456789abcdef0123456789abcdef"];
const keys = ["model", "reason", "message", "error", "url", "roomId", "roomName", "text", "api", "provider", "outcome", "event", "taskStage", "detailCode", "nonTextType", "nonTextKeys", "browserVersion", "scriptVersion", "note", "apiKey", "token", "responseText"];
// 1) Every value in every slot, including places a careless change might start passing strings through.
const entry = { at: "2026-12-22T00:00:00.000Z", event: "summary-api-error", status: 503 };
// nonTextKeys carries field NAMES of plugin data (identifier-shaped, never values); a bare identifier can pass there by design.
const nameSlots = new Set(["nonTextKeys"]);
for (const fake of FAKE) for (const key of keys) {
  if (nameSlots.has(key) && /^[A-Za-z_][A-Za-z0-9_]*$/.test(fake)) continue;
  const out = JSON.stringify(ctx.diagnosticRecord({ ...entry, [key]: fake }));
  assert.ok(!out.includes(fake), "leak through " + key + ": " + fake);
}
for (const fake of [FAKE[5], FAKE[6], FAKE[7], "phone.number", "a b"]) assert.equal(ctx.diagnosticRecord({ nonTextKeys: fake }).nonTextKeys, undefined, "field-name slot rejects values: " + fake);
// 2) Models: a key pasted into the model box is dropped, real names stay.
for (const fake of FAKE) for (const p of ["gemini/gemini-", "vertex/gemini-", "openrouter/vendor/", "anthropic/claude-", "openai/", "chatgpt/"])
  assert.equal(ctx.diagnosticRecord({ model: p + fake }).model, undefined, "model slot rejects " + p + fake);
for (const model of ["gemini/gemini-2.5-flash", "gemini/gemma-3-27b-it", "vertex/gemini-3-pro-preview", "openrouter/deepseek/deepseek-r1:free", "openrouter/anthropic/claude-3.5-sonnet",
  "openrouter/meta-llama/llama-3.1-405b-instruct", "anthropic/claude-opus-5-5", "anthropic/claude-sonnet-5-5", "openai/gpt-5", "chatgpt/gpt-5.2-codex", "gemini/gemini-2.5-flash-lite-preview-06-17"])
  assert.equal(ctx.diagnosticRecord({ model }).model, model, "real model kept: " + model);
// 3) The whole report: a hostile payload comes out as plain, whitelisted data only.
const hostile = { exportedAt: "2026-12-22T00:00:00.000Z", environment: { browserVersion: "12.1", note: FAKE[6], url: FAKE[5] }, snapshot: { model: "chatgpt/" + FAKE[0], apiKey: FAKE[0], roomId: FAKE[5] },
  entries: [{ ...entry, reason: FAKE[2], model: "openai/gpt-5", text: FAKE[6] }], runtime: [{ at: entry.at, event: "api-request", status: 200, url: FAKE[5] }] };
const report = JSON.stringify(ctx.sanitizeDetailedReport(hostile));
for (const fake of FAKE) assert.ok(!report.includes(fake), "report leaks " + fake);
assert.ok(report.includes("openai/gpt-5"), "the failing model is reported");
console.log("diagnostic privacy ok");
