// Direct Claude, OpenAI and ChatGPT-subscription connections: request shape, response handling,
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
const ctx = { setTimeout, runtimeDiag() {}, clearSummaryModelBlocks() {},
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
vm.createContext(ctx);
vm.runInContext(
  extract("function summaryVariants(") + extract("async function memoryRequest(") + extract("function loginDiag(") +
  line("const API_PROVIDERS=") +
  "async function getSecrets(){" + extract("async function getSecrets()").replace(/^async function getSecrets\(\) \{/, "").replace(/\}$/, "") + "}" +
  extract("function selectedApiKey(") + extract("function openRouterError(") + extract("function responseLimitError(") + extract("function annotateProviderError(") + extract("function providerUsageRow(") +
  line('const jsonOnly=') + line("const apiOutCap=") + extract("async function askClaude(") + extract("async function askOpenAI(") +
  line('const GPT_AUTH=') + line('const GPT_PENDING=') + line("const b64u=") + line("const unb64u=") +
  extract("async function gptForm(") + line("const gptDropped=") + line("const gptRevoke=") + extract("async function gptStore(") + extract("async function gptLoginUrl(") + extract("async function gptVerifyId(") +
  extract("async function gptLoginFinish(") + "let gptRefreshing=null;var webLocksUnusable=false;" + extract("async function gptToken(") + line("const gptModelList=") + extract("async function gptLoadModels(") +
  extract("async function gptLogout(") + extract("function gptError(") + extract("async function askChatGPT(") +
  extract("function apiConnectionDelta("),
  ctx);
const ok = (body, status = 200) => ({ status, responseText: typeof body === "string" ? body : JSON.stringify(body), responseHeaders: "" });
const fail = async (p, re) => { let e; try { await p; } catch (x) { e = x; } assert.ok(e, "expected failure"); if (re) assert.match(e.message, re); return e; };

(async () => {
  // ---- Claude ----
  routes = { "https://api.anthropic.com/v1/messages": ok({ content: [{ type: "thinking", thinking: "" }, { type: "text", text: "요약 결과" }], stop_reason: "end_turn", usage: { input_tokens: 100, output_tokens: 20 } }) };
  const secrets = { anthropicKey: "sk-ant-test-key", openaiKey: "sk-test-openai" };
  assert.equal(await ctx.askClaude("대화", false, "claude-opus-5-5", { systemPrompt: "지침", maxTokens: 10000, usageRoomId: "r" }, secrets), "요약 결과", "text blocks only");
  let c = calls.at(-1), body = JSON.parse(c.data);
  assert.equal(c.headers["x-api-key"], "sk-ant-test-key");
  assert.equal(c.headers["anthropic-version"], "2023-06-01");
  assert.equal(c.headers["anthropic-beta"], "server-side-fallback-2026-07-01", "Opus 5.5 opts into refusal fallbacks");
  assert.equal(body.fallbacks, "default");
  assert.equal(body.system, "지침");
  assert.equal(body.max_tokens, 10000);
  assert.ok(!("temperature" in body) && !("thinking" in body), "no sampling or thinking fields (400 on current models)");
  assert.equal(c.anonymous, true, "no cookies");
  assert.deepEqual(JSON.parse(JSON.stringify(usage.at(-1).slice(1, 3))), ["anthropic", "claude-opus-5-5"]);
  const row = vm.runInContext("providerUsageRow", ctx)("anthropic", "claude-opus-5-5", { input_tokens: 100, output_tokens: 20 });
  assert.deepEqual([row.input, row.output, row.total, row.cost], [100, 20, 120, null], "Claude usage counted");
  // Short test request: floor on max_tokens and low effort so thinking cannot eat the whole budget.
  await ctx.askClaude("Connection test", false, "claude-haiku-5-5", { maxTokens: 128 }, secrets);
  body = JSON.parse(calls.at(-1).data);
  assert.equal(body.max_tokens, 2048);
  assert.deepEqual(JSON.parse(JSON.stringify(body.output_config)), { effort: "low" });
  assert.ok(!("fallbacks" in body) && !calls.at(-1).headers["anthropic-beta"], "Haiku has no server-side fallback");
  // JSON mode asks for bare JSON.
  await ctx.askClaude("p", true, "claude-sonnet-5-5", {}, secrets);
  assert.match(JSON.parse(calls.at(-1).data).messages[0].content, /Return only valid JSON/);
  // Refusal, length stop, HTTP errors, missing key, bad model.
  routes["https://api.anthropic.com/v1/messages"] = ok({ content: [], stop_reason: "refusal" });
  let e = await fail(ctx.askClaude("p", false, "claude-opus-5-5", {}, secrets), /Claude 안전 정책으로 응답 거부 \(refusal\)/);
  assert.equal(e.zlmReason, "content-blocked", "refusal stops automatic retries");
  routes["https://api.anthropic.com/v1/messages"] = ok({ content: [{ type: "text", text: "반쯤" }], stop_reason: "max_tokens" });
  e = await fail(ctx.askClaude("p", false, "claude-opus-5-5", {}, secrets));
  assert.equal(e.zlmSplit, true, "length stop splits the work");
  routes["https://api.anthropic.com/v1/messages"] = ok({ type: "error", error: { type: "overloaded_error", message: "Overloaded" } }, 529);
  e = await fail(ctx.askClaude("p", false, "claude-opus-5-5", {}, secrets), /^Claude API HTTP 529/);
  assert.equal(e.zlmRetry, true, "overload is retryable");
  routes["https://api.anthropic.com/v1/messages"] = ok({ type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } }, 401);
  await fail(ctx.askClaude("p", false, "claude-opus-5-5", {}, secrets), /Claude API HTTP 401 · API 키 확인/);
  await fail(ctx.askClaude("p", false, "claude-opus-5-5", {}, {}), /Claude API 키를 먼저 저장/);
  await fail(ctx.askClaude("p", false, "gpt-5", {}, secrets), /claude-로 시작/);

  // ---- OpenAI ----
  routes = { "https://api.openai.com/v1/chat/completions": ok({ choices: [{ message: { content: "{\"ok\":true}" }, finish_reason: "stop" }], usage: { prompt_tokens: 50, completion_tokens: 9, total_tokens: 59 } }) };
  assert.equal(await ctx.askOpenAI("JSON 요청", true, "gpt-5-mini", { systemPrompt: "s" }, secrets), "{\"ok\":true}");
  c = calls.at(-1); body = JSON.parse(c.data);
  assert.equal(c.headers.Authorization, "Bearer sk-test-openai");
  assert.deepEqual(body.response_format, { type: "json_object" });
  assert.equal(body.messages[0].role, "system");
  assert.equal(body.max_completion_tokens, 16000);
  assert.ok(!("temperature" in body), "no temperature (reasoning models reject it)");
  routes["https://api.openai.com/v1/chat/completions"] = ok({ choices: [{ message: { content: "" }, finish_reason: "content_filter" }] });
  e = await fail(ctx.askOpenAI("p", false, "gpt-5", {}, secrets), /OpenAI 안전 정책/);
  assert.equal(e.zlmReason, "content-blocked");
  await fail(ctx.askOpenAI("p", false, "gpt-5", {}, {}), /OpenAI API 키를 먼저 저장/);

  // ---- ChatGPT sign-in ----
  const kp = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const jwk = { ...(await webcrypto.subtle.exportKey("jwk", kp.publicKey)), kid: "k1" };
  const b64 = o => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
  const idToken = async claims => { const h = b64({ alg: "RS256", kid: "k1" }), p = b64(claims); const sig = await webcrypto.subtle.sign("RSASSA-PKCS1-v1_5", kp.privateKey, new TextEncoder().encode(h + "." + p)); return h + "." + p + "." + Buffer.from(sig).toString("base64url"); };
  const url = await ctx.gptLoginUrl();
  const q = new URL(url).searchParams, pending = store.get("zetaMemory.v2.chatgptPending");
  assert.ok(url.startsWith("https://auth.openai.com/api/accounts/authorize?"));
  assert.equal(q.get("client_id"), "dynamic_agent_client", "first sign-in registers a local agent client");
  assert.equal(q.get("agent_name_hint"), "zerobook-beta");
  assert.equal(q.get("redirect_uri"), "http://127.0.0.1:1455/auth/callback");
  assert.equal(q.get("code_challenge_method"), "S256");
  const want = Buffer.from(await webcrypto.subtle.digest("SHA-256", new TextEncoder().encode(pending.verifier))).toString("base64url");
  assert.equal(q.get("code_challenge"), want, "PKCE challenge matches the stored verifier");
  assert.ok(q.get("scope").split(" ").includes("chatgpt.tokens.use.direct"));
  assert.match(store.get("zetaMemory.v2.chatgptHost"), /^urn:uuid:/, "stable agent host id");

  await fail(ctx.gptLoginFinish("not a url"), /통째로/);
  // 1.11.29: another page's address, an empty box and an old address are told apart; none of them ends the sign-in
  await fail(ctx.gptLoginFinish("  "), /붙여 넣은 주소가 없어요/);
  await fail(ctx.gptLoginFinish("https://auth.openai.com/api/accounts/authorize?state=" + pending.state), /로그인 완료 주소가 아니에요/);
  await fail(ctx.gptLoginFinish("127.0.0.1:1455/auth/callback?code=c&state=old&client_id=app_1"), /예전에 복사한 주소/);
  assert.equal(store.get("zetaMemory.v2.chatgptPending").state, pending.state, "the sign-in can go on");
  await fail(ctx.gptLoginFinish("http://127.0.0.1:1455/auth/callback?code=c&state=wrong&client_id=app_1"), /이번 로그인 주소가 아니에요/);
  const claims = { iss: "https://auth.openai.com", aud: ["app_1"], exp: clock / 1000 + 3600, nonce: pending.nonce, sub: "user-1", email: "tester@example.test" };
  const tokenBody = { access_token: "at-1", refresh_token: "rt-1", id_token: await idToken(claims), expires_in: 3600, scope: "openid offline_access chatgpt.tokens.use.direct" };
  routes = {
    "https://auth.openai.com/api/accounts/oauth/token": o => { const f = new URLSearchParams(o.data); assert.equal(f.get("code_verifier"), store.get("zetaMemory.v2.chatgptPending").verifier); assert.equal(f.get("client_id"), "app_1"); return ok(tokenBody); },
    "https://auth.openai.com/.well-known/jwks.json": ok({ keys: [jwk] }),
    "https://api.openai.com/v1/models": ok({ models: [{ slug: "gpt-6.1-sol", display_name: "GPT-6.1 Sol", visibility: "list" }, { slug: "hidden", visibility: "hide" }, { slug: "bad slug!", visibility: "list" }] })
  };
  const cb = `http://127.0.0.1:1455/auth/callback?code=code-1&state=${pending.state}&client_id=app_1&scope=openid`;
  assert.equal(await ctx.gptLoginFinish(cb), "tester@example.test");
  let auth = store.get("secrets").chatgptAuth;
  assert.deepEqual([auth.clientId, auth.access, auth.refresh], ["app_1", "at-1", "rt-1"]);
  assert.equal(store.get("zetaMemory.v2.chatgptPending"), null, "pending sign-in cleared");
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.apiPresets.chatgpt)), [["gpt-6.1-sol", "GPT-6.1 Sol"]], "only listed, valid model slugs");
  assert.equal(ctx.selectedApiKey({ apiProvider: "chatgpt" }, await ctx.getSecrets()), "login");

  // A forged ID token (wrong nonce, other audience, bad signature) is rejected.
  // 1.11.40: the code is spent once it was exchanged, so every try below is a new sign-in.
  let p2; const again = async () => { await ctx.gptLoginUrl(); return p2 = store.get("zetaMemory.v2.chatgptPending"); };
  await again();
  for (const bad of [() => ({ ...claims, nonce: "other" }), () => ({ ...claims, nonce: p2.nonce, aud: ["someone-else"] })]) {
    const before = p2.state; await again(); if (before !== p2.state) assert.notEqual(p2.verifier, undefined);
    tokenBody.id_token = await idToken(bad());
    await fail(ctx.gptLoginFinish(`http://127.0.0.1:1455/auth/callback?code=c&state=${p2.state}&client_id=app_1`), /계정 정보를 확인하지 못했어요/);
  }
  await again(); tokenBody.id_token = (await idToken({ ...claims, nonce: p2.nonce })).replace(/.{4}$/, "AAAA");
  await fail(ctx.gptLoginFinish(`http://127.0.0.1:1455/auth/callback?code=c&state=${p2.state}&client_id=app_1`), /계정 정보를 확인하지 못했어요/);
  // Without the subscription scope the sign-in is refused.
  await again(); tokenBody.id_token = await idToken({ ...claims, nonce: p2.nonce }); tokenBody.scope = "openid";
  await fail(ctx.gptLoginFinish(`http://127.0.0.1:1455/auth/callback?code=c&state=${p2.state}&client_id=app_1&scope=openid`), /구독 사용 권한/);

  // ---- ChatGPT requests ----
  const sse = ["data: {\"type\":\"response.created\"}", "data: {\"type\":\"response.output_text.delta\",\"delta\":\"안녕\"}", "data: {\"type\":\"response.output_text.delta\",\"delta\":\"하세요\"}", "data: {\"type\":\"response.completed\",\"response\":{\"usage\":{\"input_tokens\":7,\"output_tokens\":3}}}"].join("\n\n");
  routes["https://api.openai.com/v1/responses"] = ok(sse);
  assert.equal(await ctx.askChatGPT("p", false, "gpt-6.1-sol", { systemPrompt: "지침" }), "안녕하세요");
  c = calls.at(-1); body = JSON.parse(c.data);
  assert.equal(c.headers.Authorization, "Bearer at-1");
  assert.equal(body.store, false, "not stored in ChatGPT history");
  assert.equal(body.instructions, "지침");
  // Expired access token refreshes once; two callers share one refresh.
  clock += 2 * 3600 * 1000;
  let refreshes = 0;
  routes["https://auth.openai.com/api/accounts/oauth/token"] = o => { refreshes++; assert.equal(new URLSearchParams(o.data).get("grant_type"), "refresh_token"); return ok({ access_token: "at-2", expires_in: 3600 }); };
  assert.deepEqual(JSON.parse(JSON.stringify(await Promise.all([ctx.gptToken(), ctx.gptToken()]))), ["at-2", "at-2"]);
  assert.equal(refreshes, 1, "one refresh for concurrent callers");
  assert.equal(store.get("secrets").chatgptAuth.refresh, "rt-1", "refresh token kept when not rotated");
  {
  // 1.11.22: another tab renewed first. Its new sign-in is used, not removed.
  const T = "https://auth.openai.com/api/accounts/oauth/token", auth = x => store.set("secrets", { ...store.get("secrets"), chatgptAuth: x && { ...store.get("secrets").chatgptAuth, ...x } }), was = store.get("secrets");
  clock += 2 * 3600 * 1000;
  routes[T] = () => { auth({ access: "at-other", refresh: "rt-other", exp: clock + 3600000 }); return ok({ error: "invalid_grant" }, 400); };
  assert.equal(await ctx.gptToken(), "at-other"); assert.equal(store.get("secrets").chatgptAuth.refresh, "rt-other");
  // 1.11.25: a browser without locks. The other tab's new sign-in is saved a moment after this one was refused.
  { const saved = store.get("secrets"); ctx.webLocksUnusable = true; auth({ access: "old", refresh: "rt-x", exp: 0 }); routes[T] = () => { setTimeout(() => auth({ access: "at-late", refresh: "rt-late", exp: clock + 3600000 }), 100); return ok({ error: "invalid_grant" }, 400); };
    assert.equal(await ctx.gptToken(), "at-late"); assert.equal(store.get("secrets").chatgptAuth.refresh, "rt-late"); ctx.webLocksUnusable = false; store.set("secrets", saved); }
  // Signed out in another tab during the refresh: it stays signed out.
  clock += 2 * 3600 * 1000;
  routes[T] = () => { auth(null); return ok({ access_token: "at-late", refresh_token: "rt-late", expires_in: 3600 }); };
  await ctx.gptToken(); assert.ok(!store.get("secrets").chatgptAuth, "a sign-out is not undone"); store.set("secrets", was);
  assert.match(extract("async function gptToken("), /serializedMutation\("gpt-refresh"/, "shared across tabs");
  // Every AI request leaves the browser's cookies out.
  const sent = src.split(/memoryRequest\(options,(?="|vertex)/).slice(1).map(x => x.slice(0, 1600).split("signal:options.signal")[0]); assert.equal(sent.length, 5); for (const x of sent) assert.match(x, /anonymous:\s*true/);
  }
  // A dead refresh token signs out with a clear message.
  clock += 2 * 3600 * 1000;
  routes["https://auth.openai.com/api/accounts/oauth/token"] = ok({ error: "invalid_grant" }, 400);
  e = await fail(ctx.gptToken(), /다시 로그인/);
  assert.equal(e.zlmReason, "api-auth-or-key");
  assert.equal(store.get("secrets").chatgptAuth, undefined, "dead sign-in removed");
  await fail(ctx.askChatGPT("p", false, "gpt-6.1-sol", {}), /ChatGPT 로그인을 먼저/);
  // Usage limit and length stop.
  await ctx.gptStore({ access_token: "at-3", refresh_token: "rt-3", expires_in: 3600 }, { clientId: "app_1" });
  routes["https://api.openai.com/v1/responses"] = ok({ error: { code: "subscription_sharing_usage_limit_exceeded" } }, 429);
  await fail(ctx.askChatGPT("p", false, "gpt-6.1-sol", {}), /사용 한도/);
  routes["https://api.openai.com/v1/responses"] = ok("data: {\"type\":\"response.incomplete\",\"response\":{\"incomplete_details\":{\"reason\":\"max_output_tokens\"}}}");
  e = await fail(ctx.askChatGPT("p", false, "gpt-6.1-sol", {}));
  assert.equal(e.zlmSplit, true);
  routes["https://api.openai.com/v1/responses"] = ok({error:{code:"model_not_found"}},400);
  e = await fail(ctx.askChatGPT("p",false,"gpt-missing",{}),/다른 ChatGPT 모델/);
  assert.equal(e.zlmReason,"model-not-found");
  assert(!e.zlmRetry);
  // Sign-out revokes the refresh token and clears the sign-in.
  let revoked = "";
  routes["https://auth.openai.com/api/accounts/oauth/revoke"] = o => { revoked = new URLSearchParams(o.data).get("token"); return ok({}); };
  await ctx.gptLogout();
  assert.equal(revoked, "rt-3");
  assert.equal(store.get("secrets").chatgptAuth, undefined);

  // Pressing sign-in again or copying the address within 10 minutes keeps the same pending sign-in,
  // so an approval already given in another tab still completes; after that a new one starts.
  const P = "zetaMemory.v2.chatgptPending", u1 = await ctx.gptLoginUrl(), first = store.get(P);
  assert.equal(await ctx.gptLoginUrl(), u1, "same address within 10 minutes");
  assert.deepEqual(store.get(P), first, "pending state, verifier and nonce unchanged");
  tokenBody.id_token = await idToken({ ...claims, nonce: first.nonce, exp: clock / 1000 + 3600 });
  routes["https://auth.openai.com/api/accounts/oauth/token"] = o => { assert.equal(new URLSearchParams(o.data).get("code_verifier"), first.verifier, "first verifier used"); return ok({ ...tokenBody, scope: "chatgpt.tokens.use.direct" }); };
  assert.equal(await ctx.gptLoginFinish(`http://127.0.0.1:1455/auth/callback?code=c2&state=${first.state}&client_id=app_1`), "tester@example.test", "first approval still completes after the address was requested again");
  assert.equal(store.get(P), null, "finished sign-in cleared");
  const u2 = await ctx.gptLoginUrl(), second = store.get(P);
  assert.notEqual(second.state, first.state, "a new sign-in after the previous one finished");
  clock += 11 * 60000;
  const u3 = await ctx.gptLoginUrl();
  assert.notEqual(u3, u2); assert.notEqual(store.get(P).state, second.state, "pending older than 10 minutes is replaced");
  // 1.11.39: a refused code. The next sign-in goes on as the app that was just registered, without a new registration; a second refusal starts over.
  {
    const T = "https://auth.openai.com/api/accounts/oauth/token", cb = (s, more = "") => `http://127.0.0.1:1455/auth/callback?code=c3&state=${s}${more}`, id = u => new URL(u).searchParams;
    await ctx.gptLogout(); await ctx.gptLoginUrl();
    routes[T] = ok({ error: "invalid_grant" }, 400);
    e = await fail(ctx.gptLoginFinish(cb(store.get(P).state, "&client_id=app_new")), /방금 승인한 연결로/);
    await fail(ctx.gptLoginFinish(cb("any")), /버튼을 먼저/);
    const r = await ctx.gptLoginUrl(); assert.equal(id(r).get("client_id"), "app_new"); assert.equal(id(r).get("agent_name_hint"), null);
    e = await fail(ctx.gptLoginFinish(cb(store.get(P).state)), /처음부터/);
    assert.equal(id(await ctx.gptLoginUrl()).get("client_id"), "dynamic_agent_client", "registers again");
    // Refused for another reason: nothing is kept.
    routes[T] = ok({ error: "invalid_client" }, 400); await fail(ctx.gptLoginFinish(cb(store.get(P).state, "&client_id=app_bad")), /HTTP 400/);
    assert.equal(id(await ctx.gptLoginUrl()).get("client_id"), "dynamic_agent_client");
    // The retry works when the callback leaves out the client id, and an address pasted behind an older one is the one used.
    routes[T] = ok({ error: "invalid_grant" }, 400); await fail(ctx.gptLoginFinish(cb(store.get(P).state, "&client_id=app_1")), /방금 승인한/);
    await ctx.gptLoginUrl(); const now3 = store.get(P); tokenBody.id_token = await idToken({ ...claims, nonce: now3.nonce, exp: clock / 1000 + 3600 });
    routes[T] = o => { const f = new URLSearchParams(o.data); assert.deepEqual([f.get("client_id"), f.get("code"), f.get("code_verifier")], ["app_1", "c3", now3.verifier]); return ok({ ...tokenBody, scope: "chatgpt.tokens.use.direct" }); };
    assert.equal(await ctx.gptLoginFinish("http://127.0.0.1:1455/auth/callback?code=old&state=old&client_id=app_old" + cb(now3.state)), "tester@example.test");
    assert.equal(store.get("secrets").chatgptAuth.clientId, "app_1"); assert.equal(store.get(P), null);

    // 1.11.40, from a review by ChatGPT. Signed out (or a new sign-in begun) while a sign-in was still being checked: the late result is not saved, and its session is ended.
    const J = "https://auth.openai.com/.well-known/jwks.json", R = "https://auth.openai.com/api/accounts/oauth/revoke", A = () => store.get("secrets").chatgptAuth;
    const begin = async () => { await ctx.gptLoginUrl(); const p = store.get(P); tokenBody.id_token = await idToken({ ...claims, nonce: p.nonce, exp: clock / 1000 + 3600 }); return p; };
    const gone = []; routes[R] = o => { gone.push(new URLSearchParams(o.data).get("token")); return ok({}); }; routes[T] = () => ok({ ...tokenBody, refresh_token: "rt-late", scope: "chatgpt.tokens.use.direct" });
    for (const meanwhile of [() => ctx.gptLogout(), () => ctx.gptLoginUrl()]) {
      await ctx.gptLogout(); gone.length = 0; let p = await begin();
      routes[J] = async () => { await meanwhile(); return ok({ keys: [jwk] }); };
      await fail(ctx.gptLoginFinish(cb(p.state, "&client_id=app_1")), /저장하지 않았어요/); await new Promise(r => setTimeout(r, 0));
      assert.equal(A(), undefined); assert.deepEqual(gone, ["rt-late"]);
    }
    // The same during the exchange itself.
    await ctx.gptLogout(); let p = await begin(); routes[T] = async () => { await ctx.gptLogout(); return ok({ ...tokenBody, scope: "chatgpt.tokens.use.direct" }); }; routes[J] = ok({ keys: [jwk] });
    await fail(ctx.gptLoginFinish(cb(p.state, "&client_id=app_1")), /저장하지 않았어요/); assert.equal(A(), undefined);
    // The check after a successful exchange fails: the used address is not offered again, the registered app is.
    routes[T] = () => ok({ ...tokenBody, scope: "chatgpt.tokens.use.direct" }); await ctx.gptLogout(); p = await begin(); routes[J] = ok("", 503);
    await fail(ctx.gptLoginFinish(cb(p.state, "&client_id=app_1")), /확인하지 못했어요/);
    const n1 = await ctx.gptLoginUrl(); assert.notEqual(id(n1).get("state"), p.state); assert.equal(id(n1).get("client_id"), "app_1");
    // A retry that never comes back from the approval page: after a minute the button registers anew.
    clock += 30000; assert.equal(await ctx.gptLoginUrl(), n1); clock += 31000; assert.equal(id(await ctx.gptLoginUrl()).get("client_id"), "dynamic_agent_client");
    // A session that can no longer be renewed keeps its app for the next sign-in; signing out lets go of it.
    routes[J] = ok({ keys: [jwk] }); await ctx.gptLogout(); p = await begin(); await ctx.gptLoginFinish(cb(p.state, "&client_id=app_1")); assert.equal(A().clientId, "app_1");
    clock += 2 * 3600 * 1000; routes[T] = ok({ error: "invalid_grant" }, 400); await fail(ctx.gptToken(), /다시 로그인/); assert.equal(A(), undefined);
    assert.equal(id(await ctx.gptLoginUrl()).get("client_id"), "app_1"); await ctx.gptLogout(); assert.equal(id(await ctx.gptLoginUrl()).get("client_id"), "dynamic_agent_client");
    // The server could not end the session: said so, and this device is signed out all the same.
    await ctx.gptStore({ access_token: "a", refresh_token: "r", expires_in: 3600 }, { clientId: "app_1" }); routes[R] = ok({}, 500);
    assert.equal(await ctx.gptLogout(), false); assert.equal(A(), undefined); assert.equal(await ctx.gptLogout(), true);
  }
  await ctx.gptLogout();

  // ---- settings bookkeeping ----
  const snap = (provider, rows) => JSON.stringify([provider, ...rows]);
  const base = [["google/x", "or-key"], ["gemini-3.5-flash-lite", ""], ["gemini-3.5-flash-lite", ""], ["claude-opus-5-5", ""], ["gpt-5", ""], ["gpt-5", ""]];
  const next = base.map(r => r.slice()); next[3][1] = "sk-ant-new"; next[5] = ["gpt-6.1-sol", "tester@example.test"];
  const delta = ctx.apiConnectionDelta(snap("openrouter", base), snap("chatgpt", next));
  assert.equal(delta.provider, "chatgpt");
  assert.deepEqual(JSON.parse(JSON.stringify(delta.keys)), { anthropicKey: "sk-ant-new" }, "the ChatGPT sign-in marker is never saved as a key");
  assert.deepEqual(JSON.parse(JSON.stringify(delta.models)), { chatgpt: "gpt-6.1-sol" });
  assert.equal(ctx.selectedApiKey({ apiProvider: "anthropic" }, { anthropicKey: "k" }), "k");
  assert.equal(ctx.selectedApiKey({ apiProvider: "openai" }, { openaiKey: "" }), "");
  assert.equal(ctx.selectedApiKey({ apiProvider: "none" }, { openRouterKey: "x" }), "");

  // ---- static wiring ----
  for (const host of ["api.anthropic.com", "api.openai.com", "auth.openai.com"]) assert.ok(src.includes("// @connect      " + host), "@connect " + host);
  for (const v of ["anthropic", "openai", "chatgpt"]) assert.ok(src.includes(`<option value="${v}">`), "settings option " + v);
  assert.ok(src.includes('if(provider==="anthropic")return askClaude(') && src.includes('if(provider==="chatgpt")return askChatGPT('), "dispatch");
  assert.ok(!/console\.(log|info)\([^)]*(access|refresh|token)/i.test(src), "tokens are never logged");
  console.log("api providers passed");
})().catch(e => { console.error(e); process.exitCode = 1; });
