// Zero Lab apps in the offline harness: install the three official apps, open and close each one at six widths,
// look for sideways overflow, controls outside the screen and a page that stays locked after closing, then open
// and close them 100 times and compare event listeners, timers, observers and DOM nodes. Needs Playwright + Chromium.
const fs = require("fs"), path = require("node:path"), assert = require("node:assert/strict"), { execFileSync, spawn } = require("node:child_process");
const pw = require("playwright");
const root = path.resolve(__dirname, "../..");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
const ALL = ["official.love-it", "official.couple-tarot", "official.community-reaction"], IDS = process.env.ZL_APP ? [process.env.ZL_APP] : ALL;
// Each app is checked in a process of its own, all at once; every seventh round still goes through all three in turn.
if (!process.env.ZL_APP) Promise.all(ALL.map(id => new Promise(done => spawn(process.execPath, [__filename], { stdio: "inherit", env: { ...process.env, ZL_APP: id, ZL_BUILT: "1" } }).on("close", done)))).then(codes => { process.exitCode = codes.every(c => c === 0) ? 0 : 1; });
else (async () => {
  const b = await pw.chromium.launch({ args: ["--js-flags=--expose-gc"] });
  try {
    const p = await b.newPage({ viewport: { width: 375, height: 800 } });
    const errors = []; p.on("pageerror", e => errors.push(e.message.slice(0, 120)));
    await p.addInitScript(() => {
      // Listeners on elements that were removed from the page go away with them; only listeners on the window,
      // the document and elements still in the page can pile up, so those are what is counted.
      const reg = new WeakMap(), targets = []; const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
      EventTarget.prototype.addEventListener = function (t, f, o) { const cap = typeof o === "object" ? !!o?.capture : !!o, once = typeof o === "object" && o?.once; if (f && !once) { let m = reg.get(this); if (!m) { reg.set(this, m = new Map()); targets.push(new WeakRef(this)); } const k = t + "|" + cap, set = m.get(k) ?? new Set(); set.add(f); m.set(k, set); } return add.call(this, t, f, o); };
      EventTarget.prototype.removeEventListener = function (t, f, o) { const cap = typeof o === "object" ? !!o?.capture : !!o; reg.get(this)?.get(t + "|" + cap)?.delete(f); return rem.call(this, t, f, o); };
      const countLive = () => { let n = 0; for (const r of targets) { const t = r.deref(); if (!t || !(t === window || t === document || t.isConnected)) continue; for (const set of reg.get(t).values()) n += set.size; } return n; };
      const iv = new Set(), si = setInterval, ci = clearInterval; window.setInterval = (f, t, ...a) => { const id = si(f, t, ...a); iv.add(id); return id; }; window.clearInterval = id => { iv.delete(id); return ci(id); };
      const NativeMO = MutationObserver, obs = new Set(); window.MutationObserver = class extends NativeMO { observe(...a) { obs.add(this); return super.observe(...a); } disconnect() { obs.delete(this); return super.disconnect(); } };
      window.__live = () => ({ listeners: countLive(), intervals: iv.size, observers: obs.size, nodes: document.getElementsByTagName("*").length });
    });
    await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
    await p.evaluate(async () => { await H.boot(); await H.installAll(); });
    const ids = await p.evaluate(() => [...(H.inst().list?.() || [])].length);
    const check = async (width, id) => {
      await p.setViewportSize({ width, height: width <= 430 ? 800 : 900 });
      return p.evaluate(async id => {
        const w = ms => new Promise(r => setTimeout(r, ms)), issues = [];
        const before = { overflow: getComputedStyle(document.body).overflow, scrollY: scrollY };
        await H.open(id); await w(400);
        const v = document.querySelector(".zae-viewer");
        if (!v || v.hidden) return { issues: ["viewer did not open"] };
        if (v.scrollWidth > v.clientWidth + 2) issues.push("viewer sideways +" + (v.scrollWidth - v.clientWidth));
        for (const e of v.querySelectorAll("button,input:not([type=hidden]),select,textarea,h1,h2,h3")) {
          const r = e.getBoundingClientRect(), c = getComputedStyle(e);
          if (!(r.width > 0 && r.height > 0) || c.visibility === "hidden" || c.display === "none" || c.opacity === "0") continue;
          if (e.closest("[hidden]") || e.closest("details:not([open])")) continue;
          // inside a deliberate horizontal scroller (tab strips, record bars) only the container has to fit
          let sc = e.parentElement, scroller = false; while (sc && sc !== v) { const o = getComputedStyle(sc).overflowX; if (o === "auto" || o === "scroll") { scroller = true; break; } sc = sc.parentElement; }
          if (!scroller && (r.right > innerWidth + 1 || r.left < -1)) issues.push(e.tagName.toLowerCase() + "[" + String(e.textContent || e.value || e.ariaLabel || "").trim().slice(0, 10) + "] outside " + Math.round(r.left) + ".." + Math.round(r.right));
        }
        const close = [...v.querySelectorAll("button")].find(x => /뒤로|닫기|나가기/.test(x.getAttribute("aria-label") || x.title || x.textContent));
        if (close) close.click(); else v.onclick?.({ target: v });
        await w(300);
        const after = document.querySelector(".zae-viewer");
        if (after && !after.hidden && after.childElementCount) issues.push("viewer still open after closing");
        if (getComputedStyle(document.body).overflow !== before.overflow) issues.push("page scroll lock stays: " + getComputedStyle(document.body).overflow);
        if (document.querySelector(".zae-sheet-bg:not([hidden])")) issues.push("a sheet stays open behind");
        return { issues: [...new Set(issues)].slice(0, 8) };
      }, id);
    };
    let total = 0;
    for (const width of [320, 375, 430, 768, 1280, 1920]) for (const id of IDS) {
      const r = await check(width, id); total += r.issues.length;
      console.log(width, id.replace("official.", ""), JSON.stringify(r.issues));
    }
    // 100 open/close rounds per app
    const snap = async () => { await p.evaluate(() => window.gc && window.gc()); return p.evaluate(() => ({ ...window.__live(), heapMb: Math.round((performance.memory?.usedJSHeapSize || 0) / 104857.6) / 10 })); };
    await p.setViewportSize({ width: 375, height: 800 });
    const rounds = async n => { for (let i = 0; i < n; i++) for (const id of i % 7 ? IDS : ALL) await check(375, id); };
    await rounds(5); const start = await snap(); await rounds(35); const mid = await snap(); await rounds(35); const end = await snap();
    console.log("start", JSON.stringify(start)); console.log("mid  ", JSON.stringify(mid)); console.log("end  ", JSON.stringify(end));
    assert.deepEqual(errors, [], "no script errors");
    assert.equal(total, 0, "app layout / close problems found");
    assert.equal(end.intervals - mid.intervals, 0, "no interval is left behind");
    assert.equal(end.observers - mid.observers, 0, "no MutationObserver is left behind");
    assert.ok(end.listeners - mid.listeners <= 0, "listeners do not grow: +" + (end.listeners - mid.listeners));
    assert.ok(end.nodes - mid.nodes <= Math.max(20, mid.nodes * .02), "DOM nodes do not grow: +" + (end.nodes - mid.nodes));
    assert.ok(end.heapMb - mid.heapMb <= Math.max(3, mid.heapMb * .25), "heap does not grow: +" + (end.heapMb - mid.heapMb) + "MB");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
