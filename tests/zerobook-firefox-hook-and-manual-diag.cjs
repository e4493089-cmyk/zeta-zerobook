"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(root, "zerobook.user.js"), "utf8");

function extract(start) {
  const i = src.indexOf(start);
  assert.ok(i >= 0, "missing: " + start);
  let depth = 0, end = i;
  for (let j = src.indexOf("{", i); j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}") { depth--; if (depth === 0) { end = j + 1; break; } }
  }
  return src.slice(i, end) + "\n";
}

// 1. Test Firefox exportFunction + page-compartment W.Promise bridge & ensureFetchHook recovery
(async () => {
  class PagePromise {
    constructor(exec) { this._p = new Promise(exec); }
    then(a, b) { return this._p.then(a, b); }
    catch(b) { return this._p.catch(b); }
  }
  class PageError extends Error {}

  let exportCalls = 0;
  let fetchValue = async () => ({ status: 200, ok: true });
  let throwOnRead = false;
  const pageW = {
    Promise: PagePromise,
    Error: PageError,
    Response: class { constructor(b, o) { this.status = o?.status || 200; } },
    get fetch() { if (throwOnRead) throw new Error("Permission denied"); return fetchValue; },
    set fetch(v) { fetchValue = v; }
  };
  const diagEvents = [];
  const ctx = {
    W: pageW,
    window: { fetch: async () => ({ status: 200, ok: true }) },
    document: { hidden: false },
    Date, Promise, Error, setTimeout, clearTimeout,
    exportFunction(fn, target, opts) {
      exportCalls++;
      assert.equal(target, pageW);
      assert.equal(opts.defineAs, "fetch");
      const wrapped = function (...args) { return fn.apply(this, args); };
      target[opts.defineAs] = wrapped;
      return wrapped;
    },
    diagHookRef: null, chainedFetch: null, hookProbe: null, nativeFetchRef: null,
    hookEpoch: 0, hookRecoveryAt: 0, inChatFrame: false,
    location: { href: "https://zeta-ai.io/chat/room-1" },
    URL, Headers, Response: pageW.Response, Map, Set, String, Number, Boolean, Array, Object,
    carrierTasks: new Map(),
    lifecycleRoute: () => null, roomIdFromUrl: () => "room-1",
    runtimeDiag: (ev, data) => diagEvents.push({ ev, ...data }),
    diagnosticErrorName: e => e?.name || "Error",
  };
  vm.createContext(ctx);
  vm.runInContext(
    extract("  function fetchHookPresent()") +
    extract("  async function ensureFetchHook()") +
    extract("  function installFetchHook()"),
    ctx
  );

  // Initial install via exportFunction
  ctx.installFetchHook();
  assert.equal(exportCalls, 1, "must use exportFunction when W !== window");
  assert.equal(ctx.fetchHookPresent(), true, "fetchHookPresent must be true after exportFunction");

  // Calling exported fetch must return PagePromise (page compartment), not sandbox Promise
  const ret = pageW.fetch("https://example.com");
  assert.ok(ret instanceof PagePromise, "exported fetch must return page-compartment W.Promise");
  const res = await ret;
  assert.equal(res.status, 200);

  // Simulate Android Firefox resume where W.fetch becomes undefined/unreadable
  fetchValue = undefined;
  assert.equal(ctx.fetchHookPresent(), false);
  ctx.hookRecoveryAt = 0;
  await ctx.ensureFetchHook();
  assert.equal(exportCalls, 2, "ensureFetchHook must re-export fetch using nativeFetchRef when W.fetch disappears");
  assert.equal(ctx.fetchHookPresent(), true, "fetchHookPresent must recover to true");
  assert.ok(diagEvents.some(e => e.ev === "hook-recovery" && e.ok === true && e.hookPresent === true));

  // Simulate W.fetch getter throwing Permission denied
  throwOnRead = true;
  assert.equal(ctx.fetchHookPresent(), false, "fetchHookPresent must safely return false on Xray throw");
  throwOnRead = false;

  // 2. Test save-text-build / diagReason classification (no longer collapsing into "other")
  const enumLine = src.split("\n").find(l => l.includes("const DIAG_ENUMS="));
  assert.ok(enumLine, "DIAG_ENUMS missing");
  const dCtx = { console };
  vm.createContext(dCtx);
  vm.runInContext(enumLine + "\n" + extract("  function diagReason(error)") + ";globalThis.DIAG_ENUMS=DIAG_ENUMS;globalThis.diagReason=diagReason;", dCtx);

  assert.ok(dCtx.DIAG_ENUMS.reason.includes("manual-draft-missing"), "DIAG_ENUMS must allow manual-draft-missing");
  assert.ok(dCtx.DIAG_ENUMS.reason.includes("manual-mode-mismatch"), "DIAG_ENUMS must allow manual-mode-mismatch");

  assert.equal(dCtx.diagReason(Error("홈에서 ① TXT 자료 받기를 먼저 누르거나 최근 구간 다시 요약 (TXT)을 실행하세요.")), "manual-draft-missing");
  assert.equal(dCtx.diagReason(Error("홈에서 ① TXT 자료 받기로 현재 구간의 새 TXT를 먼저 받아 주세요.")), "manual-draft-missing");
  assert.equal(dCtx.diagReason(Object.assign(Error("홈에서 ① TXT 자료 받기를 먼저 누르거나 최근 구간 다시 요약 (TXT)을 실행하세요."), { zlmReason: "stale-summary" })), "stale-summary");
  assert.equal(dCtx.diagReason(Error("API 구축 이어하기를 사용하세요.")), "manual-mode-mismatch");

  // Verify savePastedBuild tags zlmReason
  assert.ok(src.includes('{zlmReason:"manual-mode-mismatch"}'), "savePastedBuild must tag manual-mode-mismatch");
  assert.ok(src.includes('{zlmReason:"manual-draft-missing"}'), "savePastedBuild must tag manual-draft-missing");
  const checkDraft = Function("draft",src.slice(src.indexOf("    if(!draft)throw Object.assign",src.indexOf("async function savePastedBuild(")),src.indexOf("\n",src.indexOf('    if(draft.format!=="narrative-manual")',src.indexOf("async function savePastedBuild(")))));
  assert.throws(()=>checkDraft(null),e=>e.zlmReason==="manual-draft-missing"&&e.message.includes("기다리는"));
  assert.throws(()=>checkDraft({stale:true}),e=>e.zlmReason==="stale-summary");
  assert.throws(()=>checkDraft({format:"other"}),e=>e.zlmReason==="manual-draft-missing"&&e.message.includes("다른 방식"));
  assert.doesNotThrow(()=>checkDraft({format:"narrative-manual"}));

  console.log("PASS zerobook-firefox-hook-and-manual-diag");
})().catch(e => { console.error(e); process.exit(1); });
