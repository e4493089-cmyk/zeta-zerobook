// Time-based pauses and caches inside the real functions, driven by a clock that really moves (the old stubs froze
// now() at one value, so none of these windows was ever crossed): snapshot every 5 min, cloud backup every 60 s,
// ChatGPT sign-in address reused for 10 min, semantic query vector reused for 3 min. Only storage / network are faked.
"use strict";
const assert = require("node:assert/strict"), vm = require("node:vm"), fs = require("node:fs");
const src = fs.readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
function extract(start) {
  const i = src.indexOf(start); assert.ok(i >= 0, start);
  let k = src.indexOf("(", i), pd = 0; for (; k < src.length; k++) { if (src[k] === "(") pd++; else if (src[k] === ")" && --pd === 0) break; }
  let d = 0, j = src.indexOf("{", k); for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && --d === 0) break; }
  return src.slice(i, j + 1);
}
function extractConst(start) {   // const f = (...) => { ... };
  const i = src.indexOf(start); assert.ok(i >= 0, start);
  let d = 0, j = src.indexOf("{", i); for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && --d === 0) break; }
  return src.slice(i, j + 1) + ";";
}
const SEC = 1000, MIN = 60 * SEC;
(async () => {
  // ---- saveSnapshot: at most one snapshot per 5 minutes, newest first, three kept
  {
    let clock = 1e12, snaps = []; const writes = [];
    const ctx = { now: () => clock, readArchiveSnapshots: async () => JSON.parse(JSON.stringify(snaps)), writeArchiveSnapshots: async s => { snaps = JSON.parse(JSON.stringify(s)); writes.push(s.length); }, clone: x => JSON.parse(JSON.stringify(x)) };
    vm.createContext(ctx); vm.runInContext(extract("async function saveSnapshot("), ctx);
    await ctx.saveSnapshot({ v: 1 }); assert.equal(writes.length, 1);
    clock += 5 * MIN - 1; await ctx.saveSnapshot({ v: 2 }); assert.equal(writes.length, 1, "4m59s later: no new snapshot");
    clock += 1; await ctx.saveSnapshot({ v: 3 }); assert.equal(writes.length, 2, "5 minutes later: a new snapshot");
    for (let i = 0; i < 4; i++) { clock += 5 * MIN; await ctx.saveSnapshot({ v: 10 + i }); }
    assert.equal(snaps.length, 3, "only the newest three are kept"); assert.equal(snaps[0].state.v, 13);
  }
  // ---- scheduleCloudBackup: a good backup of the same room is not repeated within 60 s; a failed one is retried
  {
    let clock = 1e12, uploads = 0, fail = false, room = "r1"; const store = new Map(), diag = [];
    const ctx = {
      now: () => clock, hostRoomId: () => room, cloudQueue: Promise.resolve(), CLOUD_STATUS: "cs",
      get: async (k, fb) => store.has(k) ? JSON.parse(JSON.stringify(store.get(k))) : fb, set: async (k, v) => { store.set(k, JSON.parse(JSON.stringify(v))); },
      getCloudSettings: async () => ({ auto: true, provider: "gas" }), getState: async () => ({ rooms: { r1: {} } }), memoryDiag: (_, e) => diag.push(e),
      // the real upload writes the status record on success; this stand-in does the same and can fail on demand
      uploadCloudRoom: async (id, st, cfg) => { uploads++; if (fail) throw Error("net"); await ctx.set("cs", { at: clock, ok: true, provider: cfg.provider, roomId: id }); }
    };
    vm.createContext(ctx); vm.runInContext(extract("function scheduleCloudBackup("), ctx);
    const run = async () => { ctx.scheduleCloudBackup({ rooms: { r1: {} } }, "r1"); await ctx.cloudQueue; };
    await run(); assert.equal(uploads, 1);
    clock += 59 * SEC; await run(); assert.equal(uploads, 1, "59 s after a good backup: skipped");
    clock += 1 * SEC; await run(); assert.equal(uploads, 2, "60 s after: backed up again");
    fail = true; clock += 61 * SEC; await run(); assert.equal(uploads, 3); assert.equal(store.get("cs").ok, false); assert.ok(diag.includes("cloud-backup-error"));
    fail = false; clock += 1 * SEC; await run(); assert.equal(uploads, 4, "a failed backup is retried at once, not paused");
    room = "other"; clock += 5 * MIN; await run(); assert.equal(uploads, 4, "never backs up a room that is not the open one");
  }
  // ---- gptLoginUrl: the same address for 10 minutes, a new one after
  {
    let clock = 1e12; const store = new Map();
    const ctx = {
      now: () => clock, crypto: require("node:crypto").webcrypto, TextEncoder, URLSearchParams, Uint8Array, btoa, String, Number, Array,
      GPT_PENDING: "gp", GPT_HOST: "gh", GPT_AUTH: "https://auth.example", GPT_REDIRECT: "https://cb.example", GPT_API: "https://api.example", GPT_USE: "use", EDITION: { title: "t" },
      get: async (k, fb) => store.has(k) ? JSON.parse(JSON.stringify(store.get(k))) : fb, set: async (k, v) => { store.set(k, JSON.parse(JSON.stringify(v))); }, getSecrets: async () => ({})
    };
    vm.createContext(ctx); vm.runInContext(src.match(/^ *const b64u=.*$/m)[0] + "\n" + extract("async function gptLoginUrl("), ctx);
    const a = await ctx.gptLoginUrl(); assert.ok(/state=/.test(a) && /code_challenge=/.test(a));
    clock += 10 * MIN - 1; assert.equal(await ctx.gptLoginUrl(), a, "inside 10 minutes the same address comes back");
    clock += 1; const b = await ctx.gptLoginUrl(); assert.notEqual(b, a, "after 10 minutes a fresh sign-in is started");
  }
  // ---- semanticRecall: the query vector is reused for 3 minutes; regenerate without a cached vector sends nothing
  {
    let clock = 1e12, embeds = 0; let row;
    const ctx = {
      atob, btoa, Uint8Array, Math, Number, Array, Map, String, Float32Array, now: () => clock, semanticQueryCache: new Map(), isOoc: () => false, semanticEnabled: () => true, getSettings: async () => ({}), readSemanticIndex: async () => [], validSemanticRows: () => [row],
      getSecrets: async () => ({ geminiKey: "fake" }), requestEmbeddings: async () => { embeds++; return [ctx.vec]; }
    };
    vm.createContext(ctx); vm.runInContext(src.match(/^ *const EMBEDDING_MODEL=.*$/m)[0] + "\n" + extractConst("const toB64 = (bytes) =>") + "\n" + src.match(/^ *const fromB64 = .*$/m)[0] + "\n" +
      ["function hashText(", "function quantizeVector(", "function vectorCosine(", "async function semanticRecall("].map(extract).join("\n"), ctx);
    ctx.vec = vm.runInContext("quantizeVector(Array.from({length:EMBEDDING_DIM},(_,i)=>Math.sin(i+1)))", ctx); row = { id: "c1", vector: ctx.vec };
    const ask = (k, q = "same question") => ctx.semanticRecall("room", {}, q, k);
    assert.equal(Object.keys(await ask("regenerate")).length, 0, "no cached vector: a regenerate sends nothing"); assert.equal(embeds, 0);
    assert.ok((await ask("send")).c1 > .9); assert.equal(embeds, 1);
    clock += 3 * MIN - 1; await ask("send"); assert.equal(embeds, 1, "inside 3 minutes the vector is reused");
    assert.ok((await ask("regenerate")).c1 > .9); assert.equal(embeds, 1, "a regenerate reuses it too");
    clock += 1; await ask("send"); assert.equal(embeds, 2, "after 3 minutes a new vector is requested");
    await ask("send", "another question"); assert.equal(embeds, 3, "a different question is never served from the cache");
    clock += 4 * MIN; assert.equal(Object.keys(await ask("regenerate", "another question")).length, 0, "an expired vector is not used by a regenerate"); assert.equal(embeds, 3);
  }
  // ---- requestPlotIdentity: one lookup per room+plot per 60 s (a failed one is remembered for the same time)
  {
    let clock = 1e12, calls = 0, mode = "ok";
    const ctx = {
      Date: { now: () => clock }, inChatFrame: false, hostRoomId: () => "room", roomPlotIdentityCache: new Map(), AbortController, Promise, setTimeout, clearTimeout, encodeURIComponent, Error, String, Array, Object,
      namesFromRoomEntity: p => [p.name], findSceneRequest: () => async () => { calls++; return mode === "fail" ? { ok: false } : { ok: true, json: async () => ({ plot: { id: mode === "wrong" ? "other" : "p1", name: "가상 플롯" } }) }; }
    };
    vm.createContext(ctx); vm.runInContext(extract("async function requestPlotIdentity("), ctx);
    const get = (id = "room", plot = "p1") => ctx.requestPlotIdentity(id, plot);
    assert.equal((await get()).title, "가상 플롯"); assert.equal(calls, 1);
    clock += 60 * SEC - 1; await get(); assert.equal(calls, 1, "inside 60 s the answer is reused");
    clock += 1; await get(); assert.equal(calls, 2, "after 60 s it asks again");
    assert.equal(await get("other-room"), null); assert.equal(await get("room", "bad id!"), null); assert.equal(calls, 2, "another room or an unsafe id never reaches the server");
    clock += 60 * SEC; mode = "wrong"; assert.equal(await get(), null, "an answer for a different plot is refused"); assert.equal(calls, 3);
    clock += 60 * SEC; mode = "fail"; assert.equal(await get(), null); await get(); assert.equal(calls, 4, "a failure is remembered for the same 60 s");
    clock += 60 * SEC; mode = "ok"; assert.equal((await get()).verified, true); assert.equal(calls, 5, "and retried after it");
  }
  console.log("time caches ok");
})().catch(e => { console.error(e); process.exit(1); });
