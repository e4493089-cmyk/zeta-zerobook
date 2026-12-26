// How many requests the real summary flow sends to the server when things go wrong. The real validatedNarrativeRequest,
// askAI, askOpenAI, memoryRequest, apiRetryDelay and error classification run; only the network (`request`) is a
// fake server that counts what arrives. Sent requests are classified as: answered normally, answered with an error
// status, or cut with no answer. Whether a failed request was billed depends on the provider and cannot be known
// here, so the count of requests that might have been billed is reported separately. Nothing leaves the process.
"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
function ex(name) {
  const i = src.indexOf("function " + name + "("); if (i < 0) return null;
  const start = src.slice(Math.max(0, i - 6), i) === "async " ? i - 6 : i;
  let k = src.indexOf("(", i), pd = 0; for (; k < src.length; k++) { if (src[k] === "(") pd++; else if (src[k] === ")" && --pd === 0) break; }
  let d = 0, j = src.indexOf("{", k); for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && --d === 0) break; }
  return src.slice(start, j + 1);
}
const cl = name => { const m = src.match(new RegExp("^ *(?:const|let|var) " + name + "\\s*=.*$", "m")); return m ? m[0] : null; };

let clock = 1.8e12, script = [], sent = [];
const store = new Map();
const settings = { apiProvider: "openai", apiModels: { openai: "gpt-5" }, narrativeMax: 6000, summaryInterval: 15 };
const ctx = {
  console, URL, Math, JSON, Date, Promise, Error, AbortController, TextEncoder, TextDecoder,
  now: () => clock, hostRoomId: () => "r", roomIdFromUrl: () => "r",
  getSettings: async () => JSON.parse(JSON.stringify(settings)), getSecrets: async () => ({ openaiKey: "fake-test-key" }),
  recordApiUsage: async () => {}, logApiResponseMeta() {}, memoryDiag() {}, traceDiag() {}, runtimeDiag() {}, status() {}, liveSummaryStatus() {},
  watchChatGPTSummary: () => () => {}, retainFailedApiResponse: async () => {}, getState: async () => ({ rooms: {} }),
  // the retry wait is skipped (time is not what is measured here) but still counted
  waitApiRetry: async ms => { ctx.__waits.push(ms); clock += ms; }, __waits: [],
  request: async o => {
    const step = script[Math.min(sent.length, script.length - 1)];
    sent.push({ url: o.url, kind: typeof step === "function" ? "fn" : step.kind }); if (process.env.FLOW_STACK) console.log(new Error("send " + sent.length).stack.split("\n").slice(1, 7).join("\n"));
    clock += step.takes || 1000;
    if (step.kind === "network") throw ctx.apiTransportError("network", {}, "api.openai.com", step.takes || 1000);
    if (step.kind === "timeout") throw ctx.apiTransportError("timeout", {}, "api.openai.com", step.takes || 1000);
    if (step.kind === "status") return { status: step.status, responseText: JSON.stringify({ error: { message: step.message || "server busy" } }), responseHeaders: step.retryAfter ? "retry-after: " + step.retryAfter : "" };
    return { status: 200, responseText: JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: step.content } }], usage: {} }) };
  }
};
vm.createContext(ctx);
const have = new Set(), stubbed = [], pending = [];
// Pull in every function / one-line constant the entry points can reach before anything runs, so no request is
// ever repeated by a "define the missing name and run again" step.
function define(n) {
  if (have.has(n) || Object.prototype.hasOwnProperty.call(ctx, n)) return;
  have.add(n);
  const fn = ex(n);
  const text = fn || cl(n);
  if (!text) return;
  // A local variable that sends something as it is defined (const x = request(...)) is not part of the flow under test.
  if (!fn && /=\s*request\(/.test(text)) return;
  const code = fn ? fn + "\n;globalThis." + n + "=" + n + ";" : text.replace(/^ *(?:const|let) /, "var ");
  try { vm.runInContext(code, ctx); } catch (e) { stubbed.push(n); ctx[n] = ctx[n] ?? function () {}; return; }
  for (const id of new Set(text.match(/[A-Za-z_$][\w$]*/g))) define(id);
}
for (const n of ["validatedNarrativeRequest", "askAI", "askAIInternal", "askOpenAI", "memoryRequest", "apiRetryDelay", "apiTransportError", "annotateProviderError", "waitApiRetry"]) define(n);
ctx.diagRequestSeq = 0;
async function run(code) { return vm.runInContext(code, ctx); }
const body = n => "가".repeat(n);
const good = n => JSON.stringify({ summary: "그는 오래전 약속을 떠올리며 길을 나섰다. ".repeat(Math.ceil(n / 20)).slice(0, n), segment: "그는 약속을 떠올리며 길을 나섰다.", cards: [], updates: [] });
const refs = Array.from({ length: 5 }, (_, i) => "t" + i);
const prompt = "[신규 RP 원문]\n" + refs.map((r, i) => (i + 1) + ". " + body(50)).join("\n");
async function flow(steps, opts = {}) {
  script = steps; sent = []; ctx.__waits = []; clock += 1;
  let outcome;
  try { await run("validatedNarrativeRequest('r'," + JSON.stringify(prompt) + "," + JSON.stringify(refs) + ",6000,false,{stage:'initial',memoryTask:true,expectedModel:'openai/gpt-5',part:2,parts:9" + (opts.extra || "") + "},()=>{})"); outcome = "ok"; }
  catch (e) { outcome = "fail:" + (e.zlmReason || e.zlmHttp || e.message.slice(0, 30)); if (process.env.FLOW_DEBUG) console.log("  ->", e.message.slice(0, 200), "| stubbed:", stubbed.join(","), "| sent:", JSON.stringify(sent)); }
  const answered = sent.filter(s => s.kind === "ok").length, errorStatus = sent.filter(s => s.kind === "status").length, cut = sent.filter(s => s.kind === "network" || s.kind === "timeout").length;
  return { outcome, sent: sent.length, answered, errorStatus, cut, waits: ctx.__waits.length };
}
(async () => {
  const rows = [];
  const check = async (label, steps, expect, opts) => {
    const r = await flow(steps, opts); rows.push({ 상황: label, 결과: r.outcome, 전송: r.sent, 정상응답: r.answered, "오류 상태 응답": r.errorStatus, 응답없이끊김: r.cut, 자동대기: r.waits });
    if (expect.sent !== undefined) assert.equal(r.sent, expect.sent, label + ": requests sent " + r.sent + " (expected " + expect.sent + ")");
    if (expect.outcome) assert.match(r.outcome, expect.outcome, label + ": outcome " + r.outcome);
    return r;
  };
  const okStep = { kind: "ok", content: good(1200) };
  await check("정상", [okStep], { sent: 1, outcome: /^ok$/ });
  await check("503이 계속됨", [{ kind: "status", status: 503 }], { sent: 3, outcome: /fail/ }, { extra: ",retryTransient:true" });
  await check("503 두 번 뒤 정상", [{ kind: "status", status: 503 }, { kind: "status", status: 503 }, okStep], { sent: 3, outcome: /^ok$/ });
  await check("429가 계속됨", [{ kind: "status", status: 429 }], { sent: 2, outcome: /fail/ });
  await check("408이 계속됨", [{ kind: "status", status: 408 }], { sent: 2, outcome: /fail/ });
  await check("401 인증 오류", [{ kind: "status", status: 401, message: "bad key" }], { sent: 1, outcome: /fail/ });
  await check("연결이 바로 끊김(응답 없음)", [{ kind: "network", takes: 3000 }], { sent: 2, outcome: /fail/ });
  await check("연결이 15분 뒤 끊김(응답 없음)", [{ kind: "network", takes: 900000 }], { sent: 1, outcome: /fail/ });
  await check("정상 응답이지만 JSON이 깨짐", [{ kind: "ok", content: "not json at all" }], { sent: 2, outcome: /fail/ });
  await check("정상 응답이지만 기존 요약보다 훨씬 짧음", [{ kind: "ok", content: good(300) }], {}, { extra: ",priorNarrative:" + JSON.stringify("가".repeat(5000)) + ",qualityBaseChars:5000,qualityBaseRefs:40" });
  await check("깨진 JSON 뒤 정상", [{ kind: "ok", content: "{broken" }, okStep], { sent: 2, outcome: /^ok$/ });
  // worst case for one part: 503 twice then a broken answer, then 503 three times in the format re-ask
  await check("최악: 503 두 번, 정상이지만 JSON 깨짐, 형식 재요청에서 503 세 번", [{ kind: "status", status: 503 }, { kind: "status", status: 503 }, { kind: "ok", content: "{bad" }, { kind: "status", status: 503 }, { kind: "status", status: 503 }, { kind: "status", status: 503 }], { sent: 6, outcome: /fail/ });
  // 1.11.57: a 408/502/503 that arrives after a long wait without saying why may hide a finished answer, so it is not sent again.
  // Time x behaviour matrix: how long the request waited before it ended, and how it ended.
  const matrix = [];
  const secs = [20, 60, 145, 300, 599, 600, 900, 1800];
  for (const s of secs) {
    const ms = s * 1000;
    const none = await check(s + "초 후 연결 끊김(응답 없음)", [{ kind: "network", takes: ms }], { sent: 1, outcome: /fail/ });
    const timeout = await check(s + "초 후 시간 초과", [{ kind: "timeout", takes: ms }], { sent: 1, outcome: /fail/ });
    const http = await check(s + "초 후 HTTP 503", [{ kind: "status", status: 503, takes: ms }], { sent: 1, outcome: /fail/ }, { extra: ",retryTransient:true" });
    const bad408 = await check(s + "초 후 HTTP 408", [{ kind: "status", status: 408, takes: ms }], { sent: 1, outcome: /fail/ });
    const partial = await check(s + "초 후 일부만 온 응답(JSON 잘림)", [{ kind: "ok", content: "{\"summary\":\"앞부분만", takes: ms }], { sent: 2, outcome: /fail/ });
    const normal = await check(s + "초 후 정상 응답", [{ kind: "ok", content: good(1200), takes: ms }], { sent: 1, outcome: /^ok$/ });
    matrix.push({ 대기: s + "초", 끊김: none.sent, "시간 초과": timeout.sent, 503: http.sent, 408: bad408.sent, "일부 응답": partial.sent, 정상: normal.sent });
    // none of these errors can start a split-and-resend in the loops: only an explicit input limit can
    for (const kind of ["network", "timeout"]) assert.ok(!ctx.apiTransportError(kind, {}, "x", ms).zlmSplit, kind + " " + s + "s must not ask for a split");
  }
  // a connection that fails within seconds (nothing can have been processed) is retried once
  await check("19초 후 연결 끊김", [{ kind: "network", takes: 19000 }], { sent: 2, outcome: /fail/ });
  console.log("대기 시간별 실제 전송 횟수(요약 요청 한 구간 기준)"); console.table(matrix);
  console.table(rows);
  console.log("과금 가능성이 있는 요청은 공급자마다 다르다: 오류 상태 응답은 대개 생성 전에 거절되지만 보장할 수 없고, 응답 없이 끊긴 요청과 정상 응답 뒤 검증 실패는 생성·과금됐을 수 있다.");
  console.log("스텁으로 대체된 항목(브라우저 전용 상수 등):", stubbed.filter(n => /^[A-Z_]{4,}|[a-z][A-Z]/.test(n)).join(",") || "없음");
})().catch(e => { console.error(e); process.exit(1); });
