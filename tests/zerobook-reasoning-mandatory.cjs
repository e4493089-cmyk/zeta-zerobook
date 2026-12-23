// Some OpenRouter models answer HTTP 400 "Reasoning is mandatory for this endpoint and cannot be disabled" to the
// first summary variant (reasoning effort "none"). That must fall through to the next variant instead of failing the
// whole auto summary. An unrelated 400 must still be returned as it is. Fictional data only.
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
const sent = []; let mode = "mandatory";
const ctx = {
  JSON, Date, Error, Promise,
  buildPauseError: () => Error("pause"), watchChatGPTSummary: () => null,
  request: async d => {
    const body = JSON.parse(d.data); sent.push(body.reasoning ? body.reasoning.effort : "none-sent");
    const err = m => ({ status: 400, responseText: JSON.stringify({ error: { message: m, code: 400 } }) });
    if (mode === "other") return err("max_tokens must be less than 8192");
    if (body.reasoning?.effort === "none" && mode === "mandatory") return err("Reasoning is mandatory for this endpoint and cannot be disabled.");
    return { status: 200, responseText: "{}" };
  }
};
vm.createContext(ctx);
vm.runInContext([extract("function summaryVariants("), extract("async function memoryRequest(")].join("\n") + "\nthis.run=(p,d)=>memoryRequest({memoryTask:true},p,d);", ctx);
(async () => {
  const details = { method: "POST", url: "https://openrouter.ai/api/v1/chat/completions", data: JSON.stringify({ model: "example/model", messages: [] }) };
  let res = await ctx.run("OpenRouter", details);
  assert.equal(res.status, 200, "falls through to a variant that works");
  assert.deepEqual(sent, ["none", "low"], "second variant is tried after the mandatory-reasoning refusal");
  sent.length = 0; mode = "other";
  res = await ctx.run("OpenRouter", details);
  assert.equal(res.status, 400, "an unrelated 400 is returned");
  assert.deepEqual(sent, ["none"], "and does not trigger more variants");
  console.log("reasoning-mandatory ok");
})().catch(e => { console.error(e); process.exitCode = 1; });
