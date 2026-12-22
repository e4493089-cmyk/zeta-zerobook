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
vm.runInContext(src.match(/^ *const INITIAL_MAX_OUTPUT_TOKENS.*$/m)[0] + "\nconst modelMeta=new Map();\n" + ["memoryApiProfile", "modelIdRules", "modelCapacity"].map(n => extract("function " + n + "(")).join("\n") + "\nthis.modelMeta=modelMeta;", ctx);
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
// the metadata loader makes at most one list request per day and none per request
assert.ok(/MODEL_META_AGE=86400000/.test(src) && /modelMeta\.has\(key\)\)return/.test(src));
console.log("model capacity ok");
