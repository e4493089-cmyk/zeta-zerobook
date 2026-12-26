// Firefox refuses `new ReadableStream({...})` in an isolated script, so the relayed answer must be rebuilt without it.
const assert = require("node:assert/strict"), src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
const at = src.indexOf("\n  function installIsolatedRelay("), code = src.slice(at + 1, src.indexOf("\n  }", at + 3) + 4); assert.ok(at > 0);
const tick = () => new Promise(r => setTimeout(r, 5)), origin = "https://zeta-ai.io";
const start = async () => {
  let handle, token; const sent = [];
  const window = { fetch: async () => {}, addEventListener: (t, f) => { if (t === "message") handle = f; }, postMessage() {} };
  const document = { defaultView: window, readyState: "complete", hidden: false, head: { appendChild: s => { token = s.textContent.match(/"([^"]{8,})",\(/)?.[1]; } }, createElement: () => ({ remove() {} }), querySelector: () => null, addEventListener() {}, removeEventListener() {} };
  const Refused = function () { throw Error('Permission denied to access property "autoAllocateChunkSize"'); };
  const relay = Function("window", "document", "location", "ReadableStream", "setTimeout", "clearTimeout", "pageRelayBootstrap", "relayRoute", code + ";return installIsolatedRelay()")(window, document, { origin }, Refused, () => 0, () => {}, () => {}, () => true);
  const say = (data, ports) => handle({ source: window, origin, data: { protocol: "zerobook-ios-relay-v1", token, ...data }, ports });
  let result; const native = relay.page.fetch;
  relay.page.fetch = (i, n) => (result = native(i, { ...n, body: "changed" })); relay.page.__zetaLongMemoryFetchHook = true;
  say({ type: "installed", ok: true }); assert.equal(relay.activate(), true);
  const port = { postMessage: m => sent.push(m), close() { sent.push({ type: "closed" }); } };
  say({ type: "request", url: "https://api.zeta-ai.io/v1/rooms/r/messages/stream", method: "POST", headers: [], body: "original" }, [port]); await tick();
  assert.deepEqual(sent, [{ type: "go", body: "changed" }]);
  const give = data => port.onmessage({ data }), bytes = t => new TextEncoder().encode(t);
  return { give, bytes, sent, result };
};
(async () => {
  let r = await start(); r.give({ type: "response", status: 200, statusText: "", hasBody: true });
  const res = await r.result; assert.equal(res.status, 200);
  const copy = res.clone(); r.give({ type: "chunk", value: r.bytes("첫 조각 ") }); r.give({ type: "chunk", value: r.bytes("둘째") }); r.give({ type: "end" });
  assert.equal(await res.text(), "첫 조각 둘째"); assert.equal(await copy.text(), "첫 조각 둘째");
  // A chunk made in the page's world is not an instance of this world's Uint8Array.
  r = await start(); r.give({ type: "response", status: 200, hasBody: true }); const other = await r.result;
  const foreign = require("node:vm").runInNewContext("new Uint8Array([104,105])"); assert.equal(foreign instanceof Uint8Array, false);
  // It is handed on as it came: Firefox hides a copy made here from whoever reads the stream.
  const twin = other.clone(); r.give({ type: "chunk", value: foreign }); r.give({ type: "end" }); assert.equal(await other.text(), "hi"); await twin.body.cancel();
  r = await start(); r.give({ type: "response", status: 200, hasBody: true }); const same = await r.result; r.give({ type: "chunk", value: foreign });
  assert.equal((await same.body.getReader().read()).value, foreign);
  r = await start(); r.give({ type: "response", status: 200, hasBody: true }); const odd = await r.result, refused = assert.rejects(odd.text()); r.give({ type: "chunk", value: "text" }); await refused;
  r = await start(); r.give({ type: "response", status: 204, hasBody: false }); assert.equal((await r.result).body, null);
  r = await start(); r.give({ type: "response", status: 200, hasBody: true }); const cut = await r.result;
  const failed = assert.rejects(cut.text()); r.give({ type: "chunk", value: r.bytes("a") }); r.give({ type: "stream-error" }); await failed;
  r = await start(); r.give({ type: "response", status: 200, hasBody: true }); await (await r.result).body.cancel(); await tick();
  assert.ok(r.sent.some(m => m.type === "stop"), "giving up reading tells the page to stop");
  console.log("relay response ok");
})().catch(e => { console.error(e); process.exitCode = 1; });
process.on("unhandledRejection", e => { console.error("unhandled", e); process.exitCode = 1; });
