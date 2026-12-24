/* Mock-only checks for situations a real device is needed to see directly: two tabs, returning from the background,
   a network that drops and comes back, a server that accepts a backup but cannot confirm it, a restore that must not
   bring back what the user deleted, and a Zero Lab app that closes. Fictional data, no network, no real account. */
"use strict";
const vm = require("node:vm"), fs = require("node:fs"), assert = require("node:assert/strict");
const source = fs.readFileSync(__dirname + "/../zerobook.user.js", "utf8");
const copy = x => JSON.parse(JSON.stringify(x)), tick = () => new Promise(r => setImmediate(r));
function boot(overrides = "", props = {}) {
  const src = source.replace("globalThis.__ZLM_TEST_API__ = {", () => overrides + "\n    globalThis.__ZLM_TEST_API__ = {");
  const context = { crypto, URL, URLSearchParams, console, TextEncoder, TextDecoder, document: {}, window: {}, navigator: { locks: { request: async (k, o, f) => f({}) } },
    __ZLM_TEST__: true, location: { origin: "https://zeta-ai.io", pathname: "/ko/rooms/a" }, setTimeout, clearTimeout, GM_getValue: async (k, d) => d, GM_setValue: async () => {}, GM_deleteValue: async () => {}, ...props };
  vm.runInNewContext(src, context);
  return context;
}
// one Web Locks implementation shared by two "tabs": a held lock blocks the other tab's request with the same name
function sharedLocks() {
  const tails = new Map(), order = [];
  return { order, request: (name, opts, fn) => {
    const prev = tails.get(name) || Promise.resolve();
    const run = prev.then(async () => { order.push("in:" + name); try { return await fn({ name }); } finally { order.push("out:" + name); } });
    tails.set(name, run.catch(() => {})); return run;
  } };
}

(async () => {
  // 1. two tabs write the same value: with the cross-tab lock no update is lost
  {
    const locks = sharedLocks(), store = { n: 0 }, envs = [{}, {}];
    const tabs = envs.map(env => boot("env.api={serializedMutation};", { env, navigator: { locks } }));
    const work = async () => { const v = store.n; await tick(); await tick(); store.n = v + 1; };
    await Promise.all([0, 1, 2, 3].map(i => envs[i % 2].api.serializedMutation("archive", work)));
    assert.equal(store.n, 4, "four writes from two tabs: none lost");
    const seq = locks.order.join(","); assert.ok(!/in:[^,]*,in:/.test(seq), "a lock is never held by two tabs at once: " + seq);
    // without Web Locks (old browser) each tab still serializes its own work
    const env = {}; boot("env.api={serializedMutation};", { env, navigator: {} });
    let busy = 0, peak = 0;
    await Promise.all([1, 2, 3].map(() => env.api.serializedMutation("archive", async () => { peak = Math.max(peak, ++busy); await tick(); busy--; })));
    assert.equal(peak, 1, "no overlap inside one tab without Web Locks");
    // a failed write never blocks the next one
    await assert.rejects(env.api.serializedMutation("archive", async () => { throw Error("boom"); }), /boom/);
    assert.equal(await env.api.serializedMutation("archive", async () => "next"), "next");
  }

  // 2. back from the background: the fetch hook is checked again, nothing runs while the tab is hidden
  {
    const listeners = {}, events = [];
    const doc = { hidden: true, addEventListener: (t, f) => (listeners[t] ||= []).push(f), getElementById: () => null, body: null };
    const win = { addEventListener: (t, f) => (listeners["w:" + t] ||= []).push(f) };
    const ctx = boot("runtimeDiag=(n)=>events.push(n);ensureFetchHook=()=>events.push('hook');reportFallbackButton=()=>{};fetchHookPresent=()=>true;env.api={setupDiagnosticBootstrap};", { env: {}, events, document: doc, window: win });
    ctx.env.api.setupDiagnosticBootstrap();
    events.length = 0;
    for (const f of listeners.visibilitychange || []) f();
    assert.ok(!events.includes("hook"), "hidden tab does nothing");
    doc.hidden = false;
    for (const f of listeners.visibilitychange || []) f();
    for (const f of listeners["w:pageshow"] || []) f();
    assert.ok(events.filter(e => e === "hook").length >= 2, "visible again (and pageshow) reconnects the fetch hook: " + events.join());
  }

  // 3. backup: the server answers but does not return the version we sent, or the network drops
  {
    const run = async (answer) => {
      const env = { status: null, calls: 0 };
      const ctx = boot(
        "getCloudSettings=async()=>({provider:'r2',endpoint:'https://sample.test.workers.dev/',token:'x'.repeat(40),password:'y'.repeat(20),auto:true});" +
        "cloudSlot=async id=>id;encryptCloudBackup=async d=>d;" +
        "cloudRequest=async(cfg,action,body)=>{env.calls++;return env.answer(body)};" +
        "env.api={uploadCloudRoom,emptyState,normalizeRoom,validateCloudSettings};", { env, GM_setValue: async (k, v) => { if (/cloud.?status/i.test(k)) env.status = typeof v === "string" ? JSON.parse(v) : v; } });
      env.answer = answer;
      const st = ctx.env.api.emptyState("d"); st.rooms.a = ctx.env.api.normalizeRoom({ turns: [{ turnId: "t1", timestamp: 1, user: "안녕", ai: "반가워" }] }, "a");
      const cfg = { provider: "r2", endpoint: "https://sample.test.workers.dev/", token: "x".repeat(40), password: "y".repeat(20), auto: true };
      return { env, result: await ctx.env.api.uploadCloudRoom("a", st, cfg, false).then(v => ({ ok: v }), e => ({ error: e.message })) };
    };
    let r = await run(body => ({ version: body.version }));
    assert.ok(r.result.ok && r.env.status?.ok === true, "normal upload is recorded as ok");
    r = await run(() => ({ version: "other-version" }));
    assert.match(r.result.error, /백업 버전 확인 실패/, "the server did not return our version: reported as failed");
    assert.ok(!r.env.status || r.env.status.ok !== true, "a failed confirmation is never recorded as success");
    r = await run(() => { throw Error("network"); });
    assert.equal(r.result.error, "network"); assert.ok(!r.env.status || r.env.status.ok !== true, "network drop: not recorded as success");
    // after the network returns the next upload works without any leftover state
    r = await run(body => ({ version: body.version })); assert.ok(r.result.ok);
  }

  // 4. restore from a cloud/Drive copy: a card the user deleted stays deleted; a newer edit made after the backup wins
  {
    const env = {}; boot("env.api={emptyState,normalizeRoom,mergeRoomBackup,mergeStates,normalizeCards};", { env });
    const api = env.api, card = (extra) => ({ id: "c1", type: "fixed", title: "약속", body: "비 오는 날 만나기로 했다", sourceRefs: ["t1"], updatedAt: 100, ...extra });
    const mk = (cards) => { const s = api.emptyState("x"); s.rooms.a = api.normalizeRoom({ turns: [{ turnId: "t1", timestamp: 1, updatedAt: 1, user: "u", ai: "a" }], cards }, "a"); return s; };
    const local = mk([card({ deleted: true, deletedBy: "user", updatedAt: 200 })]), backup = mk([card({ updatedAt: 100 })]);
    const merged = api.mergeRoomBackup(local, backup, "a"), got = api.normalizeCards(merged.rooms.a.cards).find(c => c.id === "c1");
    assert.ok(!got || got.deleted === true, "an older backup does not bring back a card the user deleted");
    // restoring the same backup twice changes nothing more
    const again = api.mergeRoomBackup(merged, backup, "a"); assert.equal(JSON.stringify(api.normalizeCards(again.rooms.a.cards).map(c => [c.id, !!c.deleted])), JSON.stringify(api.normalizeCards(merged.rooms.a.cards).map(c => [c.id, !!c.deleted])));
    // a backup that holds a later edit is taken
    const newer = mk([card({ body: "다른 장소에서 만나기로 했다", updatedAt: 300 })]), m2 = api.mergeRoomBackup(mk([card({ updatedAt: 100 })]), newer, "a");
    assert.match(api.normalizeCards(m2.rooms.a.cards).find(c => c.id === "c1").body, /다른 장소/, "a newer card from the backup wins over an older local one");
    // the AI's own deletion is also kept
    const ai = mk([card({ deleted: true, deletedBy: "ai-delta", updatedAt: 250 })]), m3 = api.mergeRoomBackup(ai, backup, "a");
    assert.ok(api.normalizeCards(m3.rooms.a.cards).find(c => c.id === "c1")?.deleted === true, "ai-delta deletion stays after a restore");
  }

  // 5. network drops during an API request: the retry waits, repeated failures stop, no endless loop
  {
    const env = {}; boot("env.api={apiRetryDelay};", { env });
    const d = [1, 2, 3, 4, 5, 6].map(n => env.api.apiRetryDelay({ zlmReason: "network" }, n));
    assert.ok(d.every(x => Number.isFinite(x) && x >= 0), "delays are numbers: " + d);
    assert.ok(d[5] <= 120000, "the wait never grows without a bound");
  }

  // 6. a Zero Lab app that is opened and closed again leaves no timer or listener behind (static check on the engine block)
  {
    const engine = source.slice(source.indexOf("// ZEROBOOK_ADDON_ENGINE_BEGIN"), source.indexOf("// ZEROBOOK_ADDON_ENGINE_END"));
    const add = (engine.match(/addEventListener\(/g) || []).length, rem = (engine.match(/removeEventListener\(/g) || []).length, once = (engine.match(/\{once:true\}/g) || []).length;
    assert.ok(rem > 0, "the engine removes listeners it adds");
    const intervals = (engine.match(/setInterval\(/g) || []).length, cleared = (engine.match(/clearInterval\(/g) || []).length;
    assert.ok(intervals === 0 || cleared >= 1, "every interval has a clear path");
    console.log("zero lab listeners: add " + add + " / remove " + rem + " / once " + once + " · interval " + intervals + " / clear " + cleared + " (runtime cleanup is in ui/long-use.cjs)");
  }
  console.log("mock lifecycle checks ok");
})().catch(e => { console.error(e); process.exit(1); });
