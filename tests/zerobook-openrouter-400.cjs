// OpenRouter 400: show the provider's short reason without leaking key-like text, and treat an unusable model
// as model-not-found so automatic summaries pause. Other 400s stay ordinary. Fictional data only.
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
const ctx = { Error };
vm.createContext(ctx);
vm.runInContext(extract("function openRouterError(") + "\n" + extract("function annotateProviderError(") + "\nthis.mk=(s,b)=>annotateProviderError(openRouterError(s,b),{status:s,responseText:b});", ctx);
const body = (message, code = 400) => JSON.stringify({ error: { message, code } });

let e = ctx.mk(400, body("example/fake-model is not a valid model ID"));
assert.match(e.message, /HTTP 400/); assert.match(e.message, /사유 example\/fake-model is not a valid model ID/);
assert.equal(e.zlmReason, "model-not-found", "invalid model ID pauses auto summary");

e = ctx.mk(400, body("No endpoints found for example/fake-model"));
assert.equal(e.zlmReason, "model-not-found");

e = ctx.mk(404, body("No endpoints found that support the requested parameters", 404));
assert.equal(e.zlmReason, "model-not-found", "404 no endpoints is also an unusable model");

e = ctx.mk(400, body("max_tokens must be less than 8192"));
assert.equal(e.zlmReason, undefined, "an ordinary 400 is not blocked");
assert.match(e.message, /사유 max_tokens must be less than 8192/);

e = ctx.mk(400, body("bad key sk-abcdefghijklmnopqrstuvwxyz0123456789 at https://example.test/x?token=abc"));
assert.doesNotMatch(e.message, /sk-|abcdefghijklmnop|https?:|example\.test/, "key-like text and addresses are dropped");

e = ctx.mk(400, body("x".repeat(500)));
assert.ok(e.message.length < 200, "reason is short");

e = ctx.mk(401, body("Invalid credentials", 401));
assert.doesNotMatch(e.message, /사유/, "only 400 shows the reason");
e = ctx.mk(400, "not json");
assert.match(e.message, /HTTP 400/);
console.log("openrouter-400 ok");
