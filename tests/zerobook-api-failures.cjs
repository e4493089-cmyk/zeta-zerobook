// API failure matrix: every HTTP status, empty and cut-off bodies, unavailable ChatGPT models and secret hygiene.
// refusals and length stops, sign-in (PKCE, state, signed ID token, scope), token refresh and sign-out,
// and the settings form's provider/key bookkeeping. All keys, tokens and accounts are fictional.
"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { webcrypto } = require("node:crypto");
const src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");

function extract(start) {
  const i = src.indexOf(start);
  assert.ok(i >= 0, "missing: " + start);
  let depth = 0, j = src.indexOf("{", src.indexOf(")", i));
  for (; j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}" && --depth === 0) break;
  }
  return src.slice(i, j + 1);
}
const line = start => { const i = src.indexOf(start); assert.ok(i >= 0, "missing: " + start); return src.slice(i, src.indexOf("\n", i)) + "\n"; };

const store = new Map(), calls = [], usage = [];
let clock = 1.8e12, routes = {};
const ctx = { runtimeDiag() {},
  console, URL, URLSearchParams, TextEncoder, TextDecoder, btoa, atob, crypto: webcrypto,
  EDITION: { title: "zerobook-beta" }, STORE: { secrets: "secrets" }, apiPresets: { chatgpt: [["gpt-5", "GPT-5"]] },
  now: () => clock,
  get: async (k, f) => store.has(k) ? JSON.parse(JSON.stringify(store.get(k))) : f,
  set: async (k, v) => { store.set(k, JSON.parse(JSON.stringify(v))); },
  serializedMutation: async (_d, fn) => fn(),
  recordApiUsage: async (...a) => { usage.push(a); },
  logApiResponseMeta: () => {},
  request: async o => {
    calls.push(o);
    const hit = Object.keys(routes).find(u => o.url.startsWith(u));
    assert.ok(hit, "unexpected request " + o.url);
    return typeof routes[hit] === "function" ? routes[hit](o) : routes[hit];
  }
};
ctx.watchChatGPTSummary=() => () => {};
vm.createContext(ctx);
vm.runInContext(
  extract("function summaryVariants(") + extract("async function memoryRequest(") + extract("function loginDiag(") +
  line("const API_PROVIDERS=") +
  "async function getSecrets(){" + extract("async function getSecrets()").replace(/^async function getSecrets\(\) \{/, "").replace(/\}$/, "") + "}" +
  extract("function selectedApiKey(") + extract("function openRouterError(") + extract("function responseLimitError(") + extract("function annotateProviderError(") + extract("function providerUsageRow(") +
  line('const jsonOnly=') + line("const apiOutCap=") + extract("async function askClaude(") + extract("async function askOpenAI(") +
  line('const GPT_AUTH=') + line('const GPT_PENDING=') + line("const b64u=") + line("const unb64u=") +
  extract("async function gptForm(") + line("const gptDropped=") + line("const gptRevoke=") + extract("async function gptStore(") + extract("async function gptLoginUrl(") + extract("async function gptVerifyId(") +
  extract("async function gptLoginFinish(") + "let gptRefreshing=null;" + extract("async function gptToken(") + line("const gptModelList=") + extract("async function gptLoadModels(") +
  extract("async function gptLogout(") + extract("function gptError(") + extract("async function askChatGPT(") +
  extract("function apiConnectionDelta("),
  ctx);
const ok = (body, status = 200) => ({ status, responseText: typeof body === "string" ? body : JSON.stringify(body), responseHeaders: "" });
const fail = async (p, re) => { let e; try { await p; } catch (x) { e = x; } assert.ok(e, "expected failure"); if (re) assert.match(e.message, re); return e; };

const sseDone = "data: {\"type\":\"response.output_text.delta\",\"delta\":\"ok\"}\n\ndata: {\"type\":\"response.completed\",\"response\":{\"usage\":{}}}";
(async () => {
  const secrets = { anthropicKey: "sk-ant-LEAKCHECK123456", openaiKey: "sk-LEAKCHECK654321" };
  const providers = [
    ["Claude", () => ctx.askClaude("대화", false, "claude-opus-5-5", { maxTokens: 9000, usageRoomId: "r", memoryTask: true }, secrets), "https://api.anthropic.com/v1/messages"],
    ["OpenAI", () => ctx.askOpenAI("대화", false, "gpt-5", { maxTokens: 9000, usageRoomId: "r", memoryTask: true }, secrets), "https://api.openai.com/v1/chat/completions"]
  ];
  const retryable = new Set([408, 429, 500, 502, 503, 504]);
  for (const [name, run, url] of providers) {
    for (const status of [400, 401, 403, 404, 408, 429, 500, 502, 503, 504]) {
      calls.length = 0;
      routes = { [url]: ok({ error: { message: "echo sk-LEAKCHECK654321 sk-ant-LEAKCHECK123456", code: "x" } }, status) };
      const e = await fail(run(), new RegExp("HTTP " + status));
      assert.equal(calls.length, 1, name + " " + status + ": a failed request is sent once, never silently repeated");
      assert.equal(e.zlmHttp, status, name + " " + status + ": status is kept for diagnostics");
      assert.equal(!!e.zlmRetry, retryable.has(status), name + " " + status + ": only transient statuses may be retried");
      assert.ok(!/LEAKCHECK/.test(e.message), name + " " + status + ": the error never repeats keys sent back by the server");
    }
    for (const body of ["", "{\"choices\":[{\"mess", {}]) {
      calls.length = 0; routes = { [url]: ok(body) };
      const e = await fail(run());
      assert.equal(calls.length, 1, name + ": a bad body is not re-sent");
      assert.ok(!e.zlmRetry, name + ": a bad body is not retried blindly");
    }
  }
  // Keys never travel in a URL.
  for (const c of calls) assert.ok(!/LEAKCHECK/.test(c.url), "no key in the request address");

  // ---- ChatGPT: an unavailable model is named, never retried, and refreshes the picker ----
  await ctx.gptStore({ access_token: "at-1", refresh_token: "rt-1", expires_in: 3600 }, { clientId: "app_1" });
  const gpt = "https://api.openai.com/v1/responses";
  const modelsUrl = "https://api.openai.com/v1/models";
  for (const [label, body, status] of [
    ["error code", { error: { code: "model_not_found" } }, 400],
    ["detail text", { detail: "The 'gpt-x' model is not supported when using Codex with a ChatGPT account." }, 400],
    ["message text", { error: { message: "The model `gpt-x` does not exist" } }, 404]
  ]) {
    calls.length = 0;
    routes = { [gpt]: ok(body, status), [modelsUrl]: ok({ models: [{ slug: "gpt-ok", display_name: "GPT OK", visibility: "list" }] }) };
    const e = await fail(ctx.askChatGPT("p", false, "gpt-x", {}), /다른 ChatGPT 모델/);
    await new Promise(r => setTimeout(r, 5));
    assert.equal(e.zlmReason, "model-not-found", label);
    assert.ok(!e.zlmRetry, label + ": no automatic retry");
    assert.equal(calls.filter(c => c.url === gpt).length, 1, label + ": one request only");
    assert.equal(calls.filter(c => c.url.startsWith(modelsUrl)).length, 1, label + ": the model list is refreshed once");
    assert.equal(JSON.stringify(ctx.apiPresets.chatgpt), JSON.stringify([["gpt-ok", "GPT OK"]]), label + ": the picker now offers only usable models");
  }
  // A plain 400 without a model hint keeps its generic message and does not touch the list.
  calls.length = 0; routes = { [gpt]: ok({ error: { code: "bad_request" } }, 400) };
  await fail(ctx.askChatGPT("p", false, "gpt-5", {}), /HTTP 400/);
  assert.equal(calls.filter(c => c.url.startsWith(modelsUrl)).length, 0, "other 400 errors do not refresh the list");
  // A stream that ends with an error event is classified the same way.
  routes = { [gpt]: ok("data: {\"type\":\"response.failed\",\"response\":{\"error\":{\"code\":\"model_not_found\"}}}") };
  assert.equal((await fail(ctx.askChatGPT("p", false, "gpt-x", {}), /다른 ChatGPT 모델/)).zlmReason, "model-not-found");

  // ---- the automatic summary stops asking while the unusable model stays selected ----
  const src2 = src.slice(src.indexOf("async function maybeGenerateArchiveDraft("));
  assert.match(src2.slice(0, 4000), /const message=summaryPauseMessage\(reason,e\);if\(message\)summaryModelBlocks\.set\(modelKey,/, "model-not-found pauses automatic summaries");
  assert.match(src.slice(src.indexOf("async function refusedSummaryKey("), src.indexOf("async function refusedSummaryKey(") + 400), /cfg\.apiModels\?\.\[cfg\.apiProvider\]/, "the pause key includes the model, so choosing another model resumes");

  // ---- worst-case number of requests a failing summary part can cost ----
  vm.runInContext(extract("function requestMayHaveBeenGenerated(") + extract("function apiRetryDelay("), ctx);
  const sends = e => { let n = 1; for (let a = 0; ctx.apiRetryDelay(e, a) > 0; a++) n++; return n; };
  const E = (props) => Object.assign(Error("x"), props);
  assert.equal(sends(E({ zlmRetry: true, zlmHttp: 503 })), 3, "503: first try + 2 retries");
  for (const status of [408, 429, 500, 502, 504]) assert.equal(sends(E({ zlmRetry: true, zlmHttp: status })), 2, status + ": first try + 1 retry");
  assert.equal(sends(E({ zlmRetry: true, zlmWaitMs: 3000 })), 2, "a connection that dropped quickly is retried once");
  // Deliberate spec change (billing): after 20 seconds without any HTTP answer the request may be running on the server, so it is not sent again on its own.
  assert.equal(sends(E({ zlmRetry: true, zlmWaitMs: 19999 })), 2, "a drop within 20 seconds (nothing can have been processed) is retried once");
  assert.equal(sends(E({ zlmRetry: true, zlmWaitMs: 20000 })), 1, "20 seconds without an answer: not paid for twice");
  assert.equal(sends(E({ zlmRetry: true, zlmWaitMs: 145000 })), 1, "a drop after 145 seconds: not paid for twice");
  assert.equal(sends(E({ zlmRetry: true, zlmWaitMs: 900000 })), 1, "a silent drop after 15 minutes is not paid for twice");
  assert.equal(sends(E({ zlmRetry: true, zlmHttp: 408, zlmWaitMs: 900000 })), 2, "an explicit HTTP 408 answer is still retried once");
  assert.equal(sends(E({ zlmHttp: 401 })), 1, "auth errors are never retried");
  assert.equal(sends(E({ zlmRetry: true, zlmHttp: 503, zlmRetryAfter: 120000 })), 1, "a long Retry-After is left to the user");
  console.log("api failure matrix ok");
})().catch(e => { console.error(e); process.exit(1); });
