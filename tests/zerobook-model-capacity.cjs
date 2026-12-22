// Context and output limits follow the real model id (and published OpenRouter numbers), not the provider name.
// Unknown ids get the conservative default; large windows stay for models known to have them.
"use strict";
const assert = require("node:assert/strict"), vm = require("node:vm"), src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
function extract(start) {
  const i = src.indexOf(start); assert.ok(i >= 0, start);
  let k = src.indexOf("(", i), pd = 0; for (; k < src.length; k++) { if (src[k] === "(") pd++; else if (src[k] === ")" && --pd === 0) break; }
  let d = 0, j = src.indexOf("{", k); for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && --d === 0) break; }
  return src.slice(i, j + 1);
}
const ctx = { console, Date }; vm.createContext(ctx);
vm.runInContext(src.match(/^ *const INITIAL_MAX_OUTPUT_TOKENS.*$/m)[0] + "\nconst modelMeta=new Map();\n" + ["memoryApiProfile", "modelIdRules", "validModelMeta", "modelCapacity"].map(n => extract("function " + n + "(")).join("\n") + "\nthis.modelMeta=modelMeta;", ctx);
const cap = k => { const c = ctx.modelCapacity(k); return [c.contextTokens, c.outputTokens]; };
// unknown ids are NOT given the provider's biggest window
for (const k of ["gemini/unknown", "chatgpt/unknown", "openai/unknown", "anthropic/unknown", "openrouter/vendor/unknown", "vertex/something"]) assert.ok(cap(k)[0] <= 200000, k + " is conservative: " + cap(k)[0]);
assert.equal(cap("gemini/unknown")[0], 128000); assert.equal(cap("openai/unknown")[0], 128000); assert.equal(cap("chatgpt/unknown")[0], 128000);
// known large models keep their window
assert.equal(cap("gemini/gemini-3.5-flash-lite")[0], 1000000); assert.equal(cap("vertex/gemini-2.5-pro")[0], 1000000); assert.equal(cap("gemini/gemini-embedding-001")[0], 128000);
assert.equal(cap("gemini/gemma-3-27b")[0], 128000);
// Deliberate spec change: the API input cap of gpt-5 is 272k (400k is window incl. 128k output); gpt-5-chat-latest is 128k.
assert.equal(cap("chatgpt/gpt-5")[0], 272000); assert.equal(cap("openai/gpt-5")[0], 272000); assert.equal(cap("openai/gpt-5-mini")[0], 272000); assert.equal(cap("openai/gpt-5-chat-latest")[0], 128000); assert.equal(cap("openai/gpt-5-unknown")[0], 128000); assert.equal(cap("openai/o3")[0], 200000); assert.equal(cap("openai/gpt-4.1")[0], 1000000);
assert.equal(cap("anthropic/claude-opus-5-5")[0], 1000000); assert.equal(cap("anthropic/claude-sonnet-4-6")[0], 1000000);
assert.equal(cap("anthropic/claude-sonnet-4-5")[0], 200000); assert.equal(cap("anthropic/claude-haiku-4-5")[0], 200000);
// the same model through ChatGPT subscription and the OpenAI API differ
// (both are 272k for gpt-5 now; they are separate table rows, so a model only the API has is not assumed for the subscription)
assert.equal(cap("chatgpt/gpt-5-mini")[0], 128000, "a subscription id is not assumed from the API list"); assert.equal(cap("chatgpt/gpt-5-chat-latest")[0], 128000);
// input and output are separate numbers
assert.ok(cap("gemini/gemini-3.5-flash-lite")[1] >= 16000 && cap("gemini/gemma-3-27b")[1] <= 8192);
// OpenRouter: published numbers win, and an unpublished model is capped at 200k
assert.equal(cap("openrouter/google/gemini-3.5-flash-lite")[0], 200000, "no metadata yet: capped");
ctx.modelMeta.set("openrouter/vendor/big", { contextTokens: 1048576, outputTokens: 65536 });
ctx.modelMeta.set("openrouter/vendor/small", { contextTokens: 32768, outputTokens: 16384 });
assert.deepEqual(cap("openrouter/vendor/big"), [1048576, 65536]);
assert.ok(cap("openrouter/vendor/small")[1] <= 8192, "output never takes more than a quarter of a small window");
// Deliberate spec change: unlisted / future ids are never assumed to be large (they use the conservative default until OpenRouter metadata or a verified entry exists)
for (const k of ["anthropic/claude-haiku-9-unknown", "anthropic/claude-opus-6-0", "openai/gpt-6", "gemini/gemini-9-pro", "anthropic/claude-haiku-4-5-future"]) assert.equal(cap(k)[0], 128000, k);
assert.equal(cap("anthropic/claude-haiku-5-5")[0], 1000000); assert.equal(cap("openrouter/anthropic/claude-opus-5.5")[0], 200000, "no metadata: capped");
// 1.10.61 pre-release: Gemini / Vertex are judged by exact verified id, never by generation number.
for (const k of ["gemini/gemini-4.999-unknown", "vertex/gemini-3-unknown", "gemini/gemini-3.5-flash-preview-0514", "gemini/gemini-3.5-flash-exp", "gemini/gemini-4-carbon-001", "gemini/gemini-9-pro", "vertex/gemini-3.5-flash-lite-latest"]) assert.equal(cap(k)[0], 128000, k + " must stay conservative");
for (const k of ["gemini/gemini-3.8-flash", "gemini/gemini-4-carbon", "gemini/gemini-4-neon", "gemini/gemini-4-hydrogen", "gemini/gemini-3.6-flash", "vertex/gemini-3.1-pro-preview", "gemini/gemini-2.5-pro"]) assert.equal(cap(k)[0], 1000000, k);
// newest Claude and GPT ids are registered, unknown dated / future ones are not
assert.equal(cap("anthropic/claude-opus-5-6")[0], 1000000); assert.equal(cap("anthropic/claude-sonnet-5-6")[0], 1000000); assert.equal(cap("anthropic/claude-opus-5-6-20261221")[0], 1000000, "a date stamp on a listed id");
assert.equal(cap("anthropic/claude-opus-5-7")[0], 128000); assert.equal(cap("anthropic/claude-opus-5-6-preview")[0], 128000);
for (const k of ["openai/gpt-6.3-astra", "openai/gpt-6.2-astra", "openai/gpt-6.2-sol", "openai/gpt-6.1-sol", "openai/gpt-6.1-terra", "openai/gpt-6-luna"]) assert.equal(cap(k)[0], 922000, k);
assert.equal(cap("openai/gpt-6.9-unknown")[0], 128000); assert.equal(cap("openai/gpt-6")[0], 128000);
// ChatGPT subscription is not assumed to equal the API: only the id with a documented ChatGPT context is raised
assert.equal(cap("chatgpt/gpt-6.1-sol")[0], 500000); assert.equal(cap("chatgpt/gpt-6.2-sol")[0], 128000); assert.equal(cap("chatgpt/gpt-6.3-astra")[0], 128000);
assert.ok(cap("openai/gpt-6.1-sol")[1] === 24000 && cap("anthropic/claude-opus-5-6")[1] > 0);
// provider metadata: validated, and it wins over the table
{
  const v = vm.runInContext("validModelMeta", ctx);
  assert.equal(v(0, 0), null); assert.equal(v(-5, 10), null); assert.equal(v("x", 1), null); assert.equal(v(99999999, 10), null); assert.equal(v(NaN, 1), null);
  assert.deepEqual({ ...v(1048576, 65536) }, { contextTokens: 1048576, outputTokens: 65536 });
  assert.equal(v(1048576, 5000000).outputTokens, 0, "an absurd output is dropped, the context kept");
  ctx.modelMeta.set("gemini/gemini-3.8-flash", v(1048576, 65536));
  assert.deepEqual(cap("gemini/gemini-3.8-flash"), [1048576, 32768], "output we request never exceeds the verified request size");
  ctx.modelMeta.set("gemini/some-new-model", v(2000000, 65536));
  assert.deepEqual(cap("gemini/some-new-model"), [2000000, 65536], "published numbers rule for an id the table lacks");
  ctx.modelMeta.delete("gemini/gemini-3.8-flash"); ctx.modelMeta.delete("gemini/some-new-model");
}
// failure paths of the loader keep the last good value and never write an empty list over the cache
assert.ok(/throw Error\("empty model list"\)/.test(src) && /modelMetaFail/.test(src) && /MODEL_META_KEY2/.test(src));
// the metadata loader makes at most one list request per day and none per request
assert.ok(/MODEL_META_AGE=86400000/.test(src) && /modelMeta\.has\(key\)\)return/.test(src));
console.log("model capacity ok");
// loadModelMeta against a mock server: cache, expiry, failure, bad numbers (no real request, no key sent anywhere)
(async () => {
  const store = new Map(), calls = [];
  let mode = "ok", now = 1e12;
  const sb = { console: { warn() {} }, Date: { now: () => now }, store, calls, JSON, Math, Object, Number, encodeURIComponent, Map };
  vm.createContext(sb);
  vm.runInContext(
    "const modelMeta=new Map(),MODEL_META_KEY='k1',MODEL_META_AGE=86400000;\n" +
    "const get=async(k,fb)=>store.has(k)?JSON.parse(JSON.stringify(store.get(k))):fb,set=async(k,v)=>{store.set(k,JSON.parse(JSON.stringify(v)));};\n" +
    "const getSecrets=async()=>({geminiKey:'fake-g',anthropicKey:'fake-a'});\n" +
    "const request=async o=>{calls.push(o.url);if(globalThis.__mode==='fail')throw Error('net');if(globalThis.__mode==='bad')return {status:200,responseText:JSON.stringify({inputTokenLimit:-1,max_input_tokens:'x'})};" +
    "if(o.url.includes('generativelanguage'))return {status:200,responseText:JSON.stringify({inputTokenLimit:1048576,outputTokenLimit:65536})};" +
    "if(o.url.includes('api.anthropic'))return {status:200,responseText:JSON.stringify({max_input_tokens:1000000,max_tokens:128000})};" +
    "return {status:200,responseText:JSON.stringify({data:globalThis.__list||[]})};};\n" +
    ["validModelMeta", "loadModelMeta"].map(n => extract((n === "loadModelMeta" ? "async function " : "function ") + n + "(")).join("\n") + "\nconst modelMetaFail=new Map(),MODEL_META_KEY2='k2';this.loadModelMeta=loadModelMeta;this.modelMeta=modelMeta;this.modelMetaFail=modelMetaFail;", sb);
  const load = (k) => { sb.modelMeta.clear(); return sb.loadModelMeta(k); };
  sb.__mode = "ok";
  assert.deepEqual({ ...(await load("gemini/gemini-4-carbon")) }, { contextTokens: 1048576, outputTokens: 65536 });
  assert.deepEqual({ ...(await load("anthropic/claude-opus-5-6")) }, { contextTokens: 1000000, outputTokens: 128000 });
  const n = calls.length; await load("gemini/gemini-4-carbon"); assert.equal(calls.length, n, "a fresh cache makes no second request");
  now += 86400000 + 1; sb.modelMetaFail.clear(); sb.__mode = "fail";
  assert.equal((await load("gemini/gemini-4-carbon")).contextTokens, 1048576, "expired cache + failed refresh keeps the last good value");
  assert.ok(calls.length === n + 1 && JSON.parse(JSON.stringify(store.get("k2")))["gemini/gemini-4-carbon"].c === 1048576, "the good cache entry is not overwritten");
  sb.modelMetaFail.clear(); sb.__mode = "bad";
  assert.equal((await load("gemini/gemini-new-x")), null, "invalid numbers are ignored");
  sb.modelMetaFail.clear(); sb.__mode = "ok"; sb.__list = [];
  store.set("k1", { at: now, models: { "vendor/good": [32768, 4096] } });
  await load("openrouter/vendor/other"); assert.ok(store.get("k1").models["vendor/good"], "an empty OpenRouter list never wipes the cache");
  assert.ok(calls.every(u => !/key=|fake-/.test(u)), "no key in any URL");
  console.log("model metadata loader ok");
})().catch(e => { console.error(e); process.exit(1); });

