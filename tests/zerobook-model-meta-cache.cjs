// Model metadata cache: the memory copy AND the stored copy expire after 24 hours, a failure keeps the last good value
// and is not retried for 10 minutes, a bad answer never overwrites a good cache, simultaneous callers share one request,
// and a page reload restores the stored cache. Nothing here clears the in-memory cache between steps - a tab that stays
// open for days is exactly the case that used to keep a stale value forever. (No real request, no real key.)
"use strict";
const assert = require("node:assert/strict"), vm = require("node:vm"), fs = require("node:fs");
const src = fs.readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
function extract(start) {
  const i = src.indexOf(start); assert.ok(i >= 0, start);
  let k = src.indexOf("(", i), pd = 0; for (; k < src.length; k++) { if (src[k] === "(") pd++; else if (src[k] === ")" && --pd === 0) break; }
  let d = 0, j = src.indexOf("{", k); for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && --d === 0) break; }
  return src.slice(i, j + 1);
}
const line = re => { const m = src.match(re); assert.ok(m, String(re)); return m[0]; };
const HASH = extract("function hashText(");
const DECLS = [line(/^ *const modelMeta=new Map\(\),MODEL_META_KEY=.*$/m), line(/^ *const MODEL_META_KEY2=.*$/m)].join("\n");
const FNS = ["function validModelMeta(", "function modelMetaFresh(", "function modelMetaShared(", "async function openRouterModels(", "async function loadModelMeta(", "async function loadModelMetaNow("].map(extract).join("\n");
const H = 3600000, MIN = 60000, DAY = 24 * H;

// one browser tab. `store` is the persistent storage (survives a reload), `clock` is shared real-world time.
function openTab(store, clock, net) {
  const sb = { console: { warn() {} }, Date: { now: () => clock.t }, store, net, JSON, Math, Object, Number, Array, Promise, encodeURIComponent, Map };
  vm.createContext(sb);
  vm.runInContext(HASH + "\n" + DECLS + "\n" +
    "const get=async(k,fb)=>store.has(k)?JSON.parse(JSON.stringify(store.get(k))):fb,set=async(k,v)=>{store.set(k,JSON.parse(JSON.stringify(v)));};\n" +
    "const getSecrets=async()=>net.secrets;\n" +
    "const request=async o=>net.handle(o);\n" + FNS +
    "\nthis.loadModelMeta=loadModelMeta;this.modelMeta=modelMeta;this.modelMetaFresh=modelMetaFresh;this.modelMetaFail=modelMetaFail;", sb);
  return sb;
}
function makeNet() {
  const net = {
    calls: [], mode: "ok", c: 1048576, o: 65536, secrets: { geminiKey: "fake-g1", anthropicKey: "fake-a1" }, gate: null, extra: 0,
    async handle(o) {
      net.calls.push(o.url);
      if (net.gate) await net.gate;
      if (net.mode === "fail") throw Error("net");
      if (net.mode === "http500") return { status: 500, responseText: "{}" };
      const bad = net.mode === "bad";
      if (o.url.includes("generativelanguage")) return { status: 200, responseText: JSON.stringify(bad ? { inputTokenLimit: -1, outputTokenLimit: "x" } : { inputTokenLimit: net.c, outputTokenLimit: net.o }) };
      if (o.url.includes("api.anthropic")) return { status: 200, responseText: JSON.stringify(bad ? { max_input_tokens: "x" } : { max_input_tokens: net.c, max_tokens: net.o }) };
      if (net.mode === "empty") return { status: 200, responseText: JSON.stringify({ data: [] }) };
      if (net.mode === "garbage") return { status: 200, responseText: JSON.stringify({ data: { not: "a list" } }) };
      const data = [{ id: "vendor/big", context_length: net.c, top_provider: { max_completion_tokens: net.o } }, { id: "vendor/other", context_length: 65536, top_provider: { max_completion_tokens: 8192 } }];
      for (let i = 0; i < net.extra; i++) data.push({ id: "vendor/m" + i, context_length: 32768, top_provider: { max_completion_tokens: 4096 } });
      return { status: 200, responseText: JSON.stringify({ data }) };
    }
  };
  return net;
}
const val = v => v && { c: v.contextTokens, o: v.outputTokens };
const PROVIDERS = {
  gemini: { key: "gemini/gemini-4-carbon", store: "zetaMemory.v2.modelMeta2" },
  anthropic: { key: "anthropic/claude-opus-5-6", store: "zetaMemory.v2.modelMeta2" },
  openrouter: { key: "openrouter/vendor/big", store: "zetaMemory.v2.modelMeta" }
};

async function scenario(name, P) {
  const store = new Map(), clock = { t: 1e12 }, net = makeNet(), tab = openTab(store, clock, net), K = P.key;
  const calls = () => net.calls.length;
  // first lookup
  assert.deepEqual(val(await tab.loadModelMeta(K)), { c: 1048576, o: 65536 }, name + ": first lookup"); assert.equal(calls(), 1);
  assert.ok(tab.modelMetaFresh(K));
  // 1 hour, 23h59m: still fresh - no request, memory NOT cleared by the test
  clock.t += H; await tab.loadModelMeta(K); assert.equal(calls(), 1, name + ": 1h later makes no request");
  clock.t += 22 * H + 58 * MIN; await tab.loadModelMeta(K); assert.equal(calls(), 1, name + ": 23h58m after the first lookup is still cached");
  clock.t += 1 * MIN; // 23h59m after fetch
  net.c = 2000000; net.o = 100000;
  assert.equal((await tab.loadModelMeta(K)).contextTokens, 1048576, name + ": 23h59m still serves the cached value"); assert.equal(calls(), 1);
  // 24 hours: the open tab asks again and picks up the new number
  clock.t += 1 * MIN; assert.equal(tab.modelMetaFresh(K), false, name + ": expired after 24h");
  assert.deepEqual(val(await tab.loadModelMeta(K)), { c: 2000000, o: 100000 }, name + ": 24h later the new numbers arrive"); assert.equal(calls(), 2);
  assert.ok(tab.modelMetaFresh(K));
  // 48 hours of silence, then one lookup
  clock.t += 2 * DAY; net.c = 1500000; net.o = 64000;
  assert.deepEqual(val(await tab.loadModelMeta(K)), { c: 1500000, o: 64000 }, name + ": after 48h it refreshes"); assert.equal(calls(), 3);
  // refresh fails: the last good value stays, the stored copy is untouched, and nothing is retried for 10 minutes
  clock.t += DAY; net.mode = "fail"; const before = JSON.stringify(store.get(P.store));
  assert.deepEqual(val(await tab.loadModelMeta(K)), { c: 1500000, o: 64000 }, name + ": failed refresh keeps the last good value"); assert.equal(calls(), 4);
  assert.equal(JSON.stringify(store.get(P.store)), before, name + ": the stored cache is not touched by a failure");
  await tab.loadModelMeta(K); await tab.loadModelMeta(K); assert.equal(calls(), 4, name + ": no retry inside the 10 minute pause");
  clock.t += 9 * MIN + 59000; await tab.loadModelMeta(K); assert.equal(calls(), 4, name + ": still paused at 9m59s");
  clock.t += 1000; await tab.loadModelMeta(K); assert.equal(calls(), 5, name + ": retried after 10 minutes"); // fails again
  // an HTTP error and a wrong-shaped answer are failures too, and never replace the good cache
  clock.t += 10 * MIN; net.mode = "http500"; await tab.loadModelMeta(K); assert.equal(calls(), 6);
  clock.t += 10 * MIN; net.mode = P.key.startsWith("openrouter") ? "garbage" : "bad"; await tab.loadModelMeta(K); assert.equal(calls(), 7);
  assert.deepEqual(val(tab.modelMeta.get(K)), { c: 1500000, o: 64000 }, name + ": invalid metadata is ignored");
  assert.equal(JSON.stringify(store.get(P.store)), before, name + ": invalid metadata never overwrites the stored cache");
  // the network comes back
  clock.t += 10 * MIN; net.mode = "ok"; net.c = 1000000; net.o = 32000;
  assert.deepEqual(val(await tab.loadModelMeta(K)), { c: 1000000, o: 32000 }, name + ": recovery takes the new numbers"); assert.equal(calls(), 8);
  assert.ok(tab.modelMetaFresh(K));
  // reload: a new tab restores the stored cache without a request, and refreshes only once it is 24 hours old
  const t2 = openTab(store, clock, net); clock.t += 5 * H;
  assert.deepEqual(val(await t2.loadModelMeta(K)), { c: 1000000, o: 32000 }, name + ": reload restores the stored cache"); assert.equal(calls(), 8, name + ": reload within 24h makes no request");
  assert.ok(t2.modelMetaFresh(K));
  clock.t += 19 * H; net.c = 900000; net.o = 16000; // 24h after the stored fetch
  assert.deepEqual(val(await openTab(store, clock, net).loadModelMeta(K)), { c: 900000, o: 16000 }, name + ": reload after 24h refreshes"); assert.equal(calls(), 9);
  // ten simultaneous lookups of one model send one request
  clock.t += DAY; net.c = 800000; let open; net.gate = new Promise(r => { open = r; });
  const t3 = openTab(store, clock, net), results = Array.from({ length: 10 }, () => t3.loadModelMeta(K));
  if (K.startsWith("openrouter")) results.push(t3.loadModelMeta("openrouter/vendor/other"), t3.loadModelMeta("openrouter/vendor/unknown"));
  await Promise.resolve(); open(); net.gate = null; const out = await Promise.all(results);
  assert.equal(calls(), 10, name + ": ten simultaneous lookups share one request");
  assert.ok(out.slice(0, 10).every(v => v.contextTokens === 800000), name + ": every caller gets the answer");
  // the clock moving backwards is not treated as "fresh forever"
  clock.t -= 3 * DAY; assert.equal(t3.modelMetaFresh(K), false, name + ": a clock set back does not freeze the cache");
}

(async () => {
  for (const [n, P] of Object.entries(PROVIDERS)) await scenario(n, P);

  // reload after the stored copy expired AND the network is down: the stored (stale) value is still used, not dropped
  for (const [n, P] of Object.entries(PROVIDERS)) {
    const store = new Map(), clock = { t: 1e12 }, net = makeNet(); await openTab(store, clock, net).loadModelMeta(P.key);
    clock.t += 3 * DAY; net.mode = "fail";
    assert.deepEqual(val(await openTab(store, clock, net).loadModelMeta(P.key)), { c: 1048576, o: 65536 }, n + ": a reload with no network still has the last good value");
  }
  // first ever lookup fails: nothing breaks and nothing is invented
  for (const [n, P] of Object.entries(PROVIDERS)) {
    const net = makeNet(), clock = { t: 5e11 }, tab = openTab(new Map(), clock, net); net.mode = "fail";
    assert.equal(await tab.loadModelMeta(P.key), null, n + ": no data and no network gives null");
    assert.equal(net.calls.length, 1); await tab.loadModelMeta(P.key); assert.equal(net.calls.length, 1, n + ": and does not hammer the server");
  }
  // Gemini / Claude: connecting a different key is a new connection - the pause does not apply to it
  for (const [prov, field] of [["gemini", "geminiKey"], ["anthropic", "anthropicKey"]]) {
    const net = makeNet(), clock = { t: 5e11 }, tab = openTab(new Map(), clock, net), K = PROVIDERS[prov].key; net.mode = "fail";
    await tab.loadModelMeta(K); await tab.loadModelMeta(K); assert.equal(net.calls.length, 1);
    net.secrets = { ...net.secrets, [field]: "fake-new-key-2" }; net.mode = "ok";
    assert.equal((await tab.loadModelMeta(K)).contextTokens, 1048576, prov + ": a new key is tried at once"); assert.equal(net.calls.length, 2);
    // no saved key: no request at all, no crash
    const n2 = makeNet(); n2.secrets = {}; const t2 = openTab(new Map(), clock, n2);
    assert.equal(await t2.loadModelMeta(K), null); assert.equal(n2.calls.length, 0, prov + ": without a key nothing is sent");
  }
  // OpenRouter protections: an empty list and a list that suddenly shrinks never replace a good cache
  {
    const store = new Map(), clock = { t: 1e12 }, net = makeNet(); net.extra = 40; const tab = openTab(store, clock, net);
    await tab.loadModelMeta("openrouter/vendor/big"); const good = JSON.stringify(store.get("zetaMemory.v2.modelMeta")); assert.ok(Object.keys(JSON.parse(good).models).length >= 40);
    clock.t += DAY + 1; net.mode = "empty"; await tab.loadModelMeta("openrouter/vendor/big"); assert.equal(JSON.stringify(store.get("zetaMemory.v2.modelMeta")), good, "an empty list never wipes the cache");
    clock.t += 11 * MIN; net.mode = "ok"; net.extra = 0; await tab.loadModelMeta("openrouter/vendor/big"); assert.equal(JSON.stringify(store.get("zetaMemory.v2.modelMeta")), good, "a list that lost most of its models is not trusted");
    assert.equal((await tab.loadModelMeta("openrouter/vendor/big")).contextTokens, 1048576);
  }
  // storage that fails to read or to write: the fresh answer is still used in memory, nothing throws
  for (const [n, P] of Object.entries(PROVIDERS)) for (const broken of ["read", "write"]) {
    const store = new Map(), clock = { t: 1e12 }, net = makeNet(), tab = openTab(store, clock, net);
    const bad = new Proxy(store, { get(t, k) { if (k === "has" && broken === "read") return () => { throw Error("read denied"); }; if (k === "set" && broken === "write") return () => { throw Error("quota"); }; const v = t[k]; return typeof v === "function" ? v.bind(t) : v; } });
    const t2 = openTab(bad, clock, net);
    assert.equal((await t2.loadModelMeta(P.key)).contextTokens, 1048576, n + ": storage " + broken + " error still yields the fetched value");
    assert.ok(t2.modelMetaFresh(P.key), n + ": and it is served from memory afterwards"); const c = net.calls.length; await t2.loadModelMeta(P.key); assert.equal(net.calls.length, c);
  }
  // a prototype-looking id is never read from the list object
  { const net = makeNet(), tab = openTab(new Map(), { t: 1e12 }, net); assert.equal(await tab.loadModelMeta("openrouter/constructor"), null); assert.equal(await tab.loadModelMeta("openrouter/__proto__"), null); }
  // the setup screen uses the same cache as real requests (it asks only when the shared entry is not fresh)
  assert.ok(/!modelMetaFresh\(model\)\)loadModelMeta\(model\)/.test(src), "settings screen goes through modelMetaFresh + loadModelMeta");
  assert.ok(/async function initialSizing\(\)\{[^}]*loadModelMeta\(/.test(src), "a real request goes through loadModelMeta");
  assert.ok(!/const key=String\(modelKey\|\|""\)\.toLowerCase\(\);if\(modelMeta\.has\(key\)\)return/.test(src), "the old 'memory copy never expires' shortcut is gone");
  console.log("model metadata cache ok");
})().catch(e => { console.error(e); process.exit(1); });
