/* A broken (non-JSON) provider answer must become a readable error, not a raw SyntaxError.
   Loads the shipped functions out of zerobook.user.js; no network. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { load } = require("./lib/policy-harness.cjs");
const src = fs.readFileSync(__dirname + "/../zerobook.user.js", "utf8");
const html = { status: 200, responseText: "<html>502 Bad Gateway</html>" };
const noisy = (name) => ({ [name]: () => {} });

(async () => {
  // requestEmbeddings
  {
    const ctx = load({ request: async () => html, EMBEDDING_MODEL: "m", semanticRequest: () => ({}), quantizeVector: v => v, ...noisy("traceDiag") }, ["requestEmbeddings"]).ctx;
    await assert.rejects(() => ctx.requestEmbeddings(["a"], "key", "RETRIEVAL_QUERY"), e => !(e instanceof SyntaxError) && /의미검색 API 응답 오류/.test(e.message));
    ctx.request = async () => ({ status: 200, responseText: "null" });
    await assert.rejects(() => ctx.requestEmbeddings(["a"], "key", "RETRIEVAL_QUERY"), e => e.constructor === ctx.Error || /의미검색 API 응답 오류/.test(e.message));
  }
  // gptVerifyId: a malformed token must give the same friendly error as any other bad token
  {
    const b64 = o => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
    const ctx = load({ request: async () => ({ status: 200, responseText: "{}" }), GPT_AUTH: "https://auth.example", unb64u: x => Buffer.from(x, "base64url"), crypto: globalThis.crypto, now: () => 1 }, ["gptVerifyId"]).ctx;
    const friendly = e => !(e instanceof SyntaxError) && /ChatGPT 계정 정보를 확인하지 못했어요/.test(e.message);
    await assert.rejects(() => ctx.gptVerifyId("!!!." + b64({}) + ".sig", "c", "n"), friendly);
    await assert.rejects(() => ctx.gptVerifyId(b64("not json") + "." + b64({}) + ".sig", "c", "n"), friendly);
    await assert.rejects(() => ctx.gptVerifyId(b64("null") + "." + b64({}) + ".sig", "c", "n"), friendly);
    await assert.rejects(() => ctx.gptVerifyId(b64({ alg: "RS256" }) + "." + b64("[1]") + ".sig", "c", "n"), friendly);
  }
  // askGemini: the parse of the success body is guarded (static check: the function is large and needs the whole request stack)
  {
    const i = src.indexOf("async function askGemini(");
    const body = src.slice(i, src.indexOf("\n  }\n", i));
    assert(/try\{payload=JSON\.parse\(res\.responseText\);\}catch/.test(body), "askGemini guards JSON.parse");
    assert(!/const payload=JSON\.parse\(res\.responseText\)/.test(body), "no unguarded parse left in askGemini");
  }
  // the iOS refine add-on does not poll while the tab is hidden
  assert(/setInterval\(\(\)=>\{if\(!document\.hidden\)mount\(\);\},500\)/.test(fs.readFileSync(__dirname + "/../zerobook-refine.user.js", "utf8")));
  console.log("Provider parse errors become readable messages (embeddings, ChatGPT token, Gemini guard, hidden-tab polling)");
})().catch(e => { console.error(e); process.exit(1); });
