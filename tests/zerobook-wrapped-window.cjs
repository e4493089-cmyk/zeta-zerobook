// Tampermonkey on Firefox gives the script a wrapped `window`; the page's own messages carry the real one.
const assert = require("node:assert/strict"), src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
const at = src.indexOf("\n  function installIsolatedRelay("), code = src.slice(at + 1, src.indexOf("\n  }", at + 3) + 4); assert.ok(at > 0);
const run = async (from, change = {}) => {
  let handle, token; const origin = "https://zeta-ai.io";
  const real = { fetch: async () => {}, addEventListener: (t, f) => { if (t === "message") handle = f; }, postMessage() {} };
  const wrapped = new Proxy({}, { get: (_, k) => real[k] });
  const document = { defaultView: real, readyState: "complete", hidden: false, head: { appendChild: s => { token = s.textContent.match(/"([^"]{8,})",\(/)?.[1]; } }, createElement: () => ({ remove() {} }), querySelector: () => null, addEventListener() {}, removeEventListener() {} };
  const relay = Function("window", "document", "location", "setTimeout", "clearTimeout", "pageRelayBootstrap", "relayRoute", code + ";return installIsolatedRelay()")(wrapped, document, { origin }, f => { queueMicrotask(() => queueMicrotask(f)); return 0; }, () => {}, () => {}, () => false);
  assert.ok(token, "the page script carries a token");
  handle({ source: from === "real" ? real : from === "wrapped" ? wrapped : {}, origin, data: { protocol: "zerobook-ios-relay-v1", token, type: "installed", ok: true }, ...change });
  return relay.ready;
};
(async () => {
  assert.equal(await run("real"), true, "wrapped window: the page's signal is recognised");
  assert.equal(await run("wrapped"), true, "same object still works");
  assert.equal(await run("other"), false, "another window is refused");
  assert.equal(await run("real", { origin: "https://example.test" }), false, "another origin is refused");
  assert.equal(await run("real", { data: { protocol: "zerobook-ios-relay-v1", token: "wrong-token", type: "installed", ok: true } }), false, "a wrong token is refused");
  console.log("wrapped window ok");
})().catch(e => { console.error(e); process.exitCode = 1; });
