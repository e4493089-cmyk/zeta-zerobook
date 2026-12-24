#!/usr/bin/env node
// Real-browser performance comparison (Playwright + Chromium, offline, fictional data, no Zeta, no real API):
//   node tools/measure-performance.cjs [--repeat 5] [--json]
// Runs the same script three ways: the working copy of zerobook-beta.user.js, the last release (docs/size-baseline.json label ->
// its commit is given with --prev <rev>, default a6ef297 = 1.10.61) and the latest stable (origin/main zerobook.user.js).
// Reports: top-level script time, time until the first panel opens, warm open/close, memory, DOM nodes, event listeners,
// intervals, timers, observers, network requests, storage reads, and what Zero Lab did before anyone opened it.
// Numbers are from this machine's headless Chromium: compare versions with each other, never with other machines.
"use strict";
const fs = require("node:fs"), os = require("node:os"), path = require("node:path"), cp = require("node:child_process");
const ROOT = path.resolve(__dirname, ".."), args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const REPEAT = Number(opt("--repeat", 5)), PREV = opt("--prev", "a6ef297"), AS_JSON = args.includes("--json");
const gitShow = (rev, file) => { const r = cp.spawnSync("git", ["show", rev + ":" + file], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 << 20 }); return r.status === 0 ? r.stdout : null; };
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const r1 = n => Math.round(n * 10) / 10;

const INSTRUMENT = () => {
  const reg = new WeakMap(); let live = 0;
  const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function (t, f, o) { const cap = typeof o === "object" ? !!o?.capture : !!o, once = typeof o === "object" && o?.once; if (f && !once) { let m = reg.get(this); if (!m) reg.set(this, m = { fs: new Map() }); const k = t + "|" + cap; let set = m.fs.get(k); if (!set) m.fs.set(k, set = new Set()); if (!set.has(f)) { set.add(f); live++; } } return add.call(this, t, f, o); };
  EventTarget.prototype.removeEventListener = function (t, f, o) { const cap = typeof o === "object" ? !!o?.capture : !!o, m = reg.get(this), set = m?.fs?.get(t + "|" + cap); if (set?.delete(f)) live--; return rem.call(this, t, f, o); };
  const iv = new Set(), si = setInterval, ci = clearInterval, st = setTimeout;
  const c = window.__c = { timeoutsSet: 0, timerRuns: 0, storageReads: {}, storageWrites: 0 };
  window.setInterval = (f, t, ...a) => { const id = si(() => { c.timerRuns++; return f(); }, t, ...a); iv.add(id); return id; };
  window.clearInterval = id => { iv.delete(id); return ci(id); };
  window.setTimeout = (f, t, ...a) => { c.timeoutsSet++; return st(typeof f === "function" ? () => { c.timerRuns++; return f(...a); } : f, t); };
  const NativeMO = MutationObserver, obs = new Set();
  window.MutationObserver = class extends NativeMO { observe(...a) { obs.add(this); return super.observe(...a); } disconnect() { obs.delete(this); return super.disconnect(); } };
  const m = new Map();
  const group = k => /addon|zerolab|zl/i.test(k) ? "zerolab" : "core";
  Object.assign(window, {
    GM_getValue: (k, v) => { const g = group(String(k)); c.storageReads[g] = (c.storageReads[g] || 0) + 1; return m.get(k) ?? v; },
    GM_setValue: (k, v) => { c.storageWrites++; m.set(k, v); }, GM_deleteValue: k => m.delete(k), GM_listValues: () => [...m.keys()],
    GM_registerMenuCommand: () => 0, GM_info: { script: { version: "0" } },
    GM_xmlhttpRequest: r => { window.__c.gmRequests = (window.__c.gmRequests || 0) + 1; queueMicrotask(() => r.onerror?.({ status: 0 })); return { abort() {} }; }
  });
  window.__live = () => ({ listeners: live, intervals: iv.size, observers: obs.size, nodes: document.getElementsByTagName("*").length,
    zerolabNodes: document.querySelectorAll('[id^="zlm-zerolab"],.zae-mgr-bg,.zae-sheet-bg,.zl-sub-bg,.zae-viewer').length, heapMb: (performance.memory?.usedJSHeapSize || 0) / 1048576 });
};

async function measureOne(browser, label, code, hasZeroLab) {
  const out = { exec: [], bootMs: [], boot: null };
  let last = null;
  for (let rep = 0; rep < REPEAT; rep++) {
    const ctx = await browser.newContext(), p = await ctx.newPage(), net = [];
    await p.addInitScript(INSTRUMENT);
    await p.route("**/*", route => { const r = route.request(); if (r.isNavigationRequest()) return route.fulfill({ contentType: "text/html", body: "<!doctype html><html><head><meta charset='utf-8'></head><body></body></html>" }); net.push(new URL(r.url()).host); return route.abort(); });
    await p.goto("https://zeta-ai.io/ko/rooms/demo");
    const patched = code.replace('  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI', '  window.testBook={openPanel,selectArchiveTab};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI');
    const execMs = await p.evaluate(src => { const t = performance.now(); const s = document.createElement("script"); s.textContent = src; document.documentElement.append(s); return performance.now() - t; }, patched);
    out.exec.push(execMs);
    const m = {};
    const snap = async () => { await p.evaluate(() => window.gc && window.gc()); return p.evaluate(() => ({ ...window.__live(), ...JSON.parse(JSON.stringify(window.__c)) })); };
    // boot: let the asynchronous start settle, then look at what exists and what went out
    await p.waitForTimeout(1500);
    const netBoot = net.length, b = await snap(); m.boot = b; m.netBoot = netBoot;
    // idle 6 s: timers fired and requests made with nobody doing anything
    const t0 = b.timerRuns; await p.waitForTimeout(6000); const idle = await snap(); m.idleTimerRuns = idle.timerRuns - t0; m.netIdle = net.length - netBoot; m.idleHeapDelta = idle.heapMb - b.heapMb;
    // first panel open
    const hasPanel = await p.evaluate(() => !!window.testBook);
    if (hasPanel) {
      const nb = net.length, n0 = (await snap()).nodes;
      m.firstOpenMs = await p.evaluate(async () => { const t = performance.now(); await window.testBook.openPanel(); return performance.now() - t; });
      await p.evaluate(() => { document.querySelectorAll("[role=dialog]").forEach(x => { if (!x.closest("#zlm-overlay")) x.remove(); }); });
      const a = await snap(); m.panelNodes = a.nodes - n0; m.netPanel = net.length - nb;
      // warm open/close x40
      m.warmMs = await p.evaluate(async () => { const o = document.querySelector("#zlm-overlay"); const t = performance.now(); for (let i = 0; i < 40; i++) { await window.testBook.openPanel(); const x = document.querySelector('#zlm-overlay [data-action="close"]'); if (x) x.click(); else if (o) o.hidden = true; } return (performance.now() - t) / 40; });
      // memory after repeated use: 120 more cycles, heap and listeners compared before/after
      const before = await snap();
      await p.evaluate(async () => { for (let i = 0; i < 120; i++) { await window.testBook.openPanel(); const x = document.querySelector('#zlm-overlay [data-action="close"]'); if (x) x.click(); } });
      const after = await snap(); m.repeat = { heapMb: after.heapMb - before.heapMb, listeners: after.listeners - before.listeners, nodes: after.nodes - before.nodes, intervals: after.intervals - before.intervals, observers: after.observers - before.observers };
    }
    if (hasZeroLab && hasPanel) {
      // Zero Lab: nothing exists until the "addons" tab is shown; then the gear opens the manager window
      const nb = net.length, g0 = await snap();
      m.zlRowMs = await p.evaluate(async () => { const t = performance.now(); window.testBook.selectArchiveTab("addons"); for (let i = 0; i < 200 && !document.querySelector("#zlm-addon-engine .zae-gear"); i++) await new Promise(r => setTimeout(r, 5)); return performance.now() - t; });
      const g1 = await snap();
      m.zlFirstOpenMs = await p.evaluate(async () => { const t = performance.now(); document.querySelector("#zlm-addon-engine .zae-gear")?.click(); for (let i = 0; i < 400; i++) { const bg = document.querySelector(".zae-mgr-bg"); if (bg && !bg.hidden && document.querySelector(".zae-mgr .zae-item, .zae-mgr .zl-empty")) break; await new Promise(r => setTimeout(r, 5)); } return performance.now() - t; });
      await p.waitForTimeout(400); const g2 = await snap();
      m.zlRowNodes = g1.nodes - g0.nodes; m.zlNodes = g2.nodes - g1.nodes; m.zlListeners = g2.listeners - g0.listeners; m.netZl = net.length - nb; m.gmZl = (g2.gmRequests || 0) - (g0.gmRequests || 0);
      // open / close the manager 60 times: anything that keeps growing is a leak
      await p.evaluate(async () => { for (let i = 0; i < 10; i++) { document.querySelector("#zlm-addon-engine .zae-gear")?.click(); await new Promise(r => setTimeout(r, 30)); document.querySelector('.zae-mgr-head .zae-vico')?.click(); await new Promise(r => setTimeout(r, 10)); } });
      const z0 = await snap();
      await p.evaluate(async () => { for (let i = 0; i < 60; i++) { document.querySelector("#zlm-addon-engine .zae-gear")?.click(); await new Promise(r => setTimeout(r, 30)); document.querySelector('.zae-mgr-head .zae-vico')?.click(); await new Promise(r => setTimeout(r, 10)); } });
      const z1 = await snap(); m.zlRepeat = { heapMb: z1.heapMb - z0.heapMb, listeners: z1.listeners - z0.listeners, nodes: z1.nodes - z0.nodes, intervals: z1.intervals - z0.intervals, observers: z1.observers - z0.observers };
    }
    m.heapMb = (await snap()).heapMb; m.hosts = [...new Set(net)];
    out.boot = m; last = m; await ctx.close();
  }
  out.execMed = r1(median(out.exec)); out.execMin = r1(Math.min(...out.exec)); out.m = last;
  return out;
}

(async () => {
  let pw; try { pw = require("playwright"); } catch (_) { try { pw = require("playwright-core"); } catch (e) { console.error("Playwright is not installed here"); process.exit(2); } }
  const cur = fs.readFileSync(path.join(ROOT, "zerobook-beta.user.js"), "utf8").replace(/\r\n/g, "\n");
  const prev = gitShow(PREV, "zerobook-beta.user.js"), stable = gitShow("origin/main", "zerobook.user.js");
  const versions = [["현재 beta", cur, true]];
  if (prev) versions.push(["직전 배포(" + PREV + ")", prev.replace(/\r\n/g, "\n"), true]); if (stable) versions.push(["최신 안정판(main)", stable.replace(/\r\n/g, "\n"), false]);
  const browser = await pw.chromium.launch({ args: ["--js-flags=--expose-gc", "--enable-precise-memory-info"] });
  const res = {};
  try { for (const [label, code, zl] of versions) { res[label] = await measureOne(browser, label, code, zl); } } finally { await browser.close(); }
  if (AS_JSON) { console.log(JSON.stringify(res, null, 1)); return; }
  const L = Object.keys(res), row = (name, f, unit = "") => console.log(name.padEnd(34) + L.map(k => String(f(res[k]) ?? "-").padStart(24)).join("") + (unit ? "  " + unit : ""));
  console.log("측정 환경: 이 컴퓨터의 헤드리스 Chromium, 반복 " + REPEAT + "회(중앙값), 모의 데이터·오프라인. 버전끼리만 비교할 것.");
  console.log("".padEnd(34) + L.map(k => k.padStart(24)).join(""));
  row("스크립트 최상위 실행(ms)", v => v.execMed, "중앙값"); row("스크립트 최상위 실행 최소(ms)", v => v.execMin);
  row("제로북 첫 패널 열기(ms)", v => v.m.firstOpenMs && r1(v.m.firstOpenMs)); row("패널 열고 닫기 평균(ms)", v => v.m.warmMs && r1(v.m.warmMs));
  row("제로랩 탭 첫 표시(ms)", v => v.m.zlRowMs && r1(v.m.zlRowMs)); row("제로랩 설정창 첫 열기(ms)", v => v.m.zlFirstOpenMs && r1(v.m.zlFirstOpenMs));
  row("시작 직후 DOM 요소", v => v.m.boot.nodes); row("  그중 제로랩 요소", v => v.m.boot.zerolabNodes);
  row("시작 직후 이벤트 리스너", v => v.m.boot.listeners); row("시작 직후 interval", v => v.m.boot.intervals); row("시작 직후 MutationObserver", v => v.m.boot.observers);
  row("시작 직후 setTimeout 호출", v => v.m.boot.timeoutsSet);
  row("시작 직후 힙(MB)", v => r1(v.m.boot.heapMb)); row("유휴 6초 힙 변화(MB)", v => r1(v.m.idleHeapDelta)); row("유휴 6초 타이머 실행", v => v.m.idleTimerRuns);
  row("시작 후 저장소 읽기(제로랩)", v => v.m.boot.storageReads.zerolab || 0); row("시작 후 저장소 읽기(본체)", v => v.m.boot.storageReads.core || 0);
  row("시작 때 네트워크 요청", v => v.m.netBoot); row("유휴 6초 네트워크 요청", v => v.m.netIdle); row("패널 첫 열기 네트워크 요청", v => v.m.netPanel); row("제로랩 첫 열기 네트워크 요청", v => v.m.netZl); row("제로랩 첫 열기 확장 요청(GM)", v => v.m.gmZl); row("시작 때 확장 요청(GM)", v => v.m.boot.gmRequests || 0);
  row("패널 첫 열기 DOM 증가", v => v.m.panelNodes); row("제로랩 탭 첫 표시 DOM 증가", v => v.m.zlRowNodes); row("제로랩 설정창 첫 열기 DOM 증가", v => v.m.zlNodes);
  row("120회 반복 후 힙 증가(MB)", v => v.m.repeat && r1(v.m.repeat.heapMb)); row("120회 반복 후 리스너 증가", v => v.m.repeat?.listeners); row("120회 반복 후 DOM 증가", v => v.m.repeat?.nodes);
  row("제로랩 60회 열고닫기 후 힙(MB)", v => v.m.zlRepeat && r1(v.m.zlRepeat.heapMb)); row("제로랩 60회 후 리스너 증가", v => v.m.zlRepeat?.listeners); row("제로랩 60회 후 DOM 증가", v => v.m.zlRepeat?.nodes); row("제로랩 60회 후 interval/observer 증가", v => v.m.zlRepeat && (v.m.zlRepeat.intervals + "/" + v.m.zlRepeat.observers));
  row("120회 반복 후 interval 증가", v => v.m.repeat?.intervals); row("120회 반복 후 observer 증가", v => v.m.repeat?.observers);
  console.log("접속 시도한 호스트: " + L.map(k => k + "=" + (res[k].m.hosts.join(",") || "없음")).join(" | "));
})().catch(e => { console.error(e); process.exit(1); });
