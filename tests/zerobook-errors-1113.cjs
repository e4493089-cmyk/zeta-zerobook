/* 1.10.113: a refused request says which kind of refusal it was, a pasted result says what is wrong with it, and applying an
   edited draft never sends the person in a circle. Real functions, fictional data only. */
"use strict";
const assert = require("node:assert/strict"), vm = require("node:vm");
const { load, src } = require("./lib/policy-harness.cjs");
const text = src.replace(/\r\n/g, "\n");
const { ctx } = load({}, ["annotateProviderError", "openRouterError", "diagReason", "parseNarrativeManual", "parseManualJsonResult", "jsonProblem", "askClaude"]);
const fail = f => { try { f(); } catch (e) { return e; } assert.fail("expected an error"); };

const known = JSON.parse(text.match(/DIAG_ENUMS\.providerStatus=(\[[^\]]*\])/)[1]); assert.equal(known.length, 10);
ctx.DIAG_ENUMS = { ...ctx.DIAG_ENUMS, providerStatus: known, reason: [...(ctx.DIAG_ENUMS?.reason || []), "response-format", "review-edit"] };
// Provider refusals. The bodies are the documented shape with made-up wording around the documented phrases.
const refuse = (status, error) => { const r = { status, responseText: JSON.stringify({ type: "error", error, request_id: "req_x" }) }; return ctx.annotateProviderError(ctx.openRouterError(status, r.responseText, "Claude API"), r); };
const bad = (message, type = "invalid_request_error") => refuse(400, { type, message });
for (const m of ["Your credit balance is too low to access the API.", "You have reached your specified API usage limits.", "You reached the spend limit you set."]) {
  const e = bad(m); assert.equal(e.zlmProviderStatus, "RESOURCE_EXHAUSTED"); assert.equal(ctx.diagReason(e), "http-402"); assert.match(e.message, /잔액이 부족하거나 사용 한도/); assert.ok(!e.zlmRetry);
}
for (const e of [bad("Something about payment.", "billing_error"), bad("Insufficient credits.")]) assert.equal(ctx.diagReason(e), "http-402");
assert.doesNotMatch(bad("Your credit balance is too low.").message, /설정 확인/, "no advice about the request format next to it");
for (const x of [{ type: "rate_limit_error", message: "You have reached your API usage limits: x", details: { error_code: "enforced_spend_limit_reached" } }, { type: "insufficient_quota", code: "insufficient_quota", message: "You exceeded your quota" }]) {
  const e = refuse(429, x); assert.equal(ctx.diagReason(e), "http-402"); assert.ok(!e.zlmRetry, "a used-up budget is not sent again"); assert.doesNotMatch(e.message, /요청 한도 초과/);
}
const plainBad = bad("fallbacks: Extra inputs are not permitted"); assert.equal(plainBad.zlmProviderStatus, "INVALID_ARGUMENT"); assert.equal(ctx.diagReason(plainBad), "http-400"); assert.doesNotMatch(plainBad.message, /잔액/);
assert.equal(bad("your workspace must have data retention enabled.").zlmProviderStatus, "FAILED_PRECONDITION");
for (const [st, type, want] of [[401, "authentication_error", "UNAUTHENTICATED"], [403, "permission_error", "PERMISSION_DENIED"], [404, "not_found_error", "NOT_FOUND"], [429, "rate_limit_error", "RESOURCE_EXHAUSTED"], [529, "overloaded_error", "UNAVAILABLE"], [500, "api_error", "INTERNAL"], [400, "나루의 비밀 이야기", "unknown"]]) assert.equal(refuse(st, { type, message: "x" }).zlmProviderStatus, want, type);
assert.equal(refuse(429, { type: "rate_limit_error", message: "slow down" }).zlmRetry, true, "a passing limit is still retried");
assert.equal(ctx.annotateProviderError(Error("x HTTP 400"), { status: 400, responseText: "<html>" }).zlmProviderStatus, "unknown");
// Only codes the report server already lets through: nothing new to deploy there.
for (const c of text.match(/\{invalid_request_error:[^}]*\}/)[0].matchAll(/:"([A-Z_]+)"/g)) assert.ok(known.includes(c[1]), c[1]);

// Pasted results.
const manifest = { format: "zeta-archive-memory", version: 4, jobId: "j", part: 1, total: 1, turnCount: 1, sourceHash: "h", task: "t", baseHash: "b", maxChars: 6000, memoryHash: "m" };
const good = { ...manifest, summary: "가람은 서점에 갔다.", cards: [], updates: [], segment: "" }, json = JSON.stringify(good, null, 2), read = raw => ctx.parseNarrativeManual(raw, manifest, ["r1"], false);
for (const ok of [json, "\uFEFF" + json, "```json\n" + json + "\n```", "결과예요\n```json\n" + json + "\n```\n끝"]) assert.equal(read(ok).summary, good.summary);
const why = raw => { const e = fail(() => read(raw)); assert.equal(ctx.diagReason(e), "response-format"); return e.message; };
assert.match(why("죄송하지만 만들 수 없어요."), /JSON이 없어요/); assert.match(why(json.slice(0, -20)), /닫히지 않았어요/); assert.match(why(json.slice(0, json.indexOf("서점"))), /닫히지 않았어요/);
assert.match(why("결과입니다: " + json + " 도움이 됐나요?"), /다른 글이 섞여/); assert.match(why(json.replace('"cards": [],', '"cards": [] ')), /문법 오류/);
const { segment, updates, ...less } = good; assert.match(why(JSON.stringify(less)), /빠졌어요: updates, segment\./);
assert.match(fail(() => read(JSON.stringify({ ...good, sourceHash: "other" }))).message, /불일치/, "another task's result is still refused"); assert.match(fail(() => read(JSON.stringify({ ...good, extra: 1 }))).message, /불일치/);
assert.match(ctx.jsonProblem('{"a":"중괄호 } 와 \\" 따옴표"} 뒤'), /다른 글이 섞여/, "braces inside strings are not counted");
for (const raw of ["null", "[]"]) fail(() => read(raw));

// Applying an edited draft.
const start = text.indexOf("  async function handleClick(event)"), code = text.slice(start, text.indexOf("\n  }", start) + 4);
async function apply({ preview, problem, draftId = "7", stale = false }) {
  const noop = () => {}, out = { writes: 0, errors: [], notes: [], painted: 0 };
  const c = { roomGeneration: 0, parentActionBusy: false, saveInFlight: null, hostRoomId: () => "A", roomIdFromUrl: () => "A", hashText: x => "#" + x, stripFence: x => x, parseModelJson: JSON.parse, draftPreviewKey: preview,
    document: { getElementById: id => id === "zlm-draft-compare" ? { dataset: { draftId } } : { value: "{}" }, querySelectorAll: () => [] }, getState: async () => ({ rooms: { A: { archiveDraft: { format: "narrative-api", createdAt: 7, stale } } } }),
    archiveSerial: f => f(), zlmConfirm: () => true, commitArchiveDraft: async () => { out.writes++; }, paintDraftCompare: () => { out.painted++; return problem; }, beginDiagAction: noop,
    finishDiagAction: (_, __, e) => { if (e) out.errors.push(e); }, memoryDiag: noop, diagReason: noop, diagDetail: noop, status: (m, bad) => { if (!bad) out.notes.push(m); }, refreshPanel: noop, updateSaveButtons: noop };
  vm.runInNewContext(code, c); await c.handleClick({ target: { closest: () => ({ dataset: { action: "apply-engine" }, hasAttribute: () => false }) } }); return out;
}
(async () => {
  let r = await apply({ preview: "#{}" }); assert.deepEqual([r.writes, r.errors.length, r.painted], [1, 0, 0]);
  r = await apply({ preview: "" }); assert.deepEqual([r.writes, r.errors.length, r.painted], [0, 0, 1], "an edited draft is compared again, never saved unseen"); assert.ok(r.notes.some(n => /한 번 더 누르세요/.test(n)));
  r = await apply({ preview: "", problem: "서사 요약 형식 오류" }); assert.equal(r.writes, 0); assert.match(r.errors[0].message, /서사 요약 형식 오류/); assert.equal(r.errors[0].zlmReason, "review-edit");
  r = await apply({ preview: "#{}", draftId: "6" }); assert.deepEqual([r.writes, r.painted], [0, 0], "a different draft is never applied"); assert.equal(r.errors[0].zlmReason, "review-edit");
  for (const preview of ["", "#{}"]) { r = await apply({ preview, stale: true }); assert.deepEqual([r.writes, r.painted, r.notes.filter(n => /한 번 더/.test(n)).length], [0, 0, 0], "an outdated draft says so instead of asking for another click"); assert.equal(r.errors[0].zlmReason, "stale-summary"); assert.match(r.errors[0].message, /폐기/); }
  // Claude: effort is left out where the model refuses it.
  const effort = async model => { let body; ctx.memoryRequest = async (_, __, q) => { body = JSON.parse(q.data); return { status: 400, responseText: "{}" }; }; await ctx.askClaude("x", false, model, { maxTokens: 128 }, { anthropicKey: "k" }).catch(() => {}); return body.output_config?.effort; };
  assert.deepEqual([await effort("claude-haiku-4-5"), await effort("claude-sonnet-4-5-20250929"), await effort("claude-haiku-5-5"), await effort("claude-opus-5-5")], [undefined, undefined, "low", "low"]);
  console.log("errors 1.10.113: ok");
})().catch(e => { console.error(e); process.exitCode = 1; });
