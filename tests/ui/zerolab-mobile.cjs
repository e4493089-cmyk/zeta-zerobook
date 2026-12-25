// Zero Lab apps on phones: one confirm window instead of the browser's own, room for the home bar, the on-screen
// keyboard, one full-screen width (520px), a readable smallest text and reduced motion. Needs Playwright + Chromium.
// ZL_SHOTS=<folder> also saves pictures. Fictional data only.
const fs = require("fs"), path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright"), root = path.resolve(__dirname, "../..");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
const APPS = { "official.love-it": ".loveit-shell", "official.couple-tarot": ".arcana-frame", "official.community-reaction": ".zcb-app" };
const shots = process.env.ZL_SHOTS || "";
(async () => {
  const b = await pw.chromium.launch(), problems = [];
  const ok = (cond, what) => { if (!cond) problems.push(what); };
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }), errors = [], dialogs = [];
    p.on("pageerror", e => errors.push(e.message.slice(0, 160))); p.on("dialog", d => { dialogs.push(d.message()); d.dismiss(); });
    // A visual viewport the test can shrink, like iOS does for the keyboard (the page itself keeps its height).
    await p.addInitScript(() => {
      const vv = new EventTarget(); let h = 0; vv.scale = 1; vv.offsetTop = 0;
      Object.defineProperty(vv, "height", { get: () => h || innerHeight }); Object.defineProperty(vv, "width", { get: () => innerWidth });
      Object.defineProperty(window, "visualViewport", { value: vv }); addEventListener("resize", () => vv.dispatchEvent(new Event("resize")));
      window.__kb = (height, top = 0) => { h = height; vv.offsetTop = top; vv.dispatchEvent(new Event("resize")); vv.dispatchEvent(new Event("scroll")); };
    });
    await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
    await p.evaluate(async () => { await H.boot(); await H.installAll(); });
    await p.evaluate(() => {
      window.__w = ms => new Promise(r => setTimeout(r, ms));
      window.__root = sel => { const e = document.querySelector(".zae-viewer " + sel); return e?.shadowRoot || [...(e?.querySelectorAll("*") || [])].find(x => x.shadowRoot)?.shadowRoot || e; };
      window.__rect = e => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; };
      window.__nav = r => [...r.querySelectorAll(".nav-btn,.zcb-nav-btn")].map(__rect);
    });
    const cdp = await p.context().newCDPSession(p);
    const inset = async bottom => cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom } });
    const open = async id => { await p.evaluate(async id => { await H.open(id); await __w(350); }, id); };
    const pic = async n => { if (shots) await p.screenshot({ path: path.join(shots, n + ".png") }); };

    // 1. one full-screen width for all three apps
    for (const [w, h, full] of [[390, 844, true], [480, 900, true], [520, 900, true], [560, 900, false], [1280, 900, false]]) {
      await p.setViewportSize({ width: w, height: h });
      for (const [id, sel] of Object.entries(APPS)) {
        await open(id);
        const r = await p.evaluate(sel => { const r = __root(sel), f = r.querySelector?.(".app-frame") || document.querySelector(".zae-viewer " + sel); return { ...__rect(f), nav: __nav(r) }; }, sel);
        const name = id.slice(9) + " " + w;
        ok(full ? r.l === 0 && r.r === w : r.l > 0 && r.r < w, name + ": " + (full ? "full width" : "framed") + " " + JSON.stringify([r.l, r.r]));
        ok(r.nav.length >= 3 && r.nav.every(n => n.b <= h && n.t >= 0), name + ": bottom tabs inside the screen");
        await pic(id.slice(9) + "-" + w);
      }
    }
    // 2. home bar: tabs move up by the inset on a phone and nothing changes in the framed layout
    for (const [w, h, moves] of [[390, 844, true], [1280, 900, false]]) {
      await p.setViewportSize({ width: w, height: h });
      for (const [id, sel] of Object.entries(APPS)) {
        await inset(0); await open(id); const a = await p.evaluate(s => __nav(__root(s))[0], sel);
        await inset(34); await p.waitForTimeout(60); const c = await p.evaluate(s => __nav(__root(s))[0], sel);
        ok(a.b - c.b === (moves ? 34 : 0), id.slice(9) + " " + w + ": tabs move " + (a.b - c.b)); if (moves) await pic(id.slice(9) + "-homebar");
      }
    }
    await inset(0);
    // 3. keyboard: everything stays inside the part of the screen that is still visible
    await p.setViewportSize({ width: 390, height: 844 });
    for (const [id, sel] of Object.entries(APPS)) {
      await open(id); await p.evaluate(() => __kb(500, 120)); await p.waitForTimeout(60);
      const n = await p.evaluate(s => __nav(__root(s)), sel);
      ok(n.every(x => x.b <= 620 && x.t >= 120), id.slice(9) + ": tabs above the keyboard " + JSON.stringify(n[0])); await pic(id.slice(9) + "-keyboard"); await p.evaluate(() => __kb(0, 0));
    }
    await p.evaluate(async () => { await addonRawWrite("app.room-A.official.community-reaction.board", { posts: [{ id: "p1", title: "가상 글", body: "가상 본문", category: "떡밥", likes: 1, views: 3, comments: [{ id: "c1", anonNum: 1, text: "가상 댓글", likes: 0 }] }] }); });
    await open("official.community-reaction");
    const edge = await p.evaluate(() => __rect(document.querySelector(".zcb-app"))); ok(edge.b === 844 && edge.t === 0, "community board fills the screen " + JSON.stringify(edge));
    const bar = await p.evaluate(async () => {
      const r = document.querySelector(".zcb-app"); H.nextPreset = "official.community-reaction";
      const input = () => r.querySelector(".zcb-comment-bar-wrap:not(.zcb-hidden) .zcb-comment-input");
      r.querySelector(".zcb-post-row").click(); await __w(400); __kb(500, 120); await __w(60); const i = input(); const v = i ? __rect(i) : "no input"; __kb(0, 0); return v;
    });
    ok(bar.b <= 620 && bar.t >= 120, "comment box above the keyboard " + JSON.stringify(bar));

    // 4. one confirm window: cancel, Esc and backdrop all mean no, the app stays open and can ask again; yes acts once
    const ask = { "official.love-it": "#reset-generated", "official.couple-tarot": "#btn-delete-logs" };
    for (const [id, btn] of Object.entries(ask)) {
      await open(id); const sel = APPS[id];
      const r = await p.evaluate(async ({ sel, btn }) => {
        const r = __root(sel); r.querySelector(".settings-btn,#settings-open-btn")?.click(); await __w(200);
        const bg = document.querySelector(".zl-sub-bg"), out = [], up = async () => { r.querySelector(btn).click(); await __w(80); return !bg.hidden && !!bg.querySelector("[role=alertdialog]"); };
        H.log.length = 0; const said = () => H.log.some(x => /삭제했|비웠/.test(x)) || /삭제했|비웠/.test(__root(sel).querySelector("#toast.show,.toast.show,#toast,.toast")?.textContent || ""); const no = [() => bg.querySelector(".zl-sbtn").click(), () => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })), () => bg.click()];
        for (const f of no) { const shown = await up(); f(); await __w(150); out.push([shown, bg.hidden, !said(), !document.querySelector(".zae-viewer").hidden]); }
        const shown = await up(), focused = document.activeElement?.textContent; bg.querySelector(".zl-sbtn.danger").click(); await __w(500);
        return { out, yes: [shown, bg.hidden, said()], focused };
      }, { sel, btn });
      ok(r.out.every(x => x.every(Boolean)), id.slice(9) + ": saying no " + JSON.stringify(r.out)); ok(r.yes.every(Boolean), id.slice(9) + ": saying yes " + JSON.stringify(r.yes)); ok(r.focused === "취소", id.slice(9) + ": focus starts on cancel, got " + r.focused);
    }
    await open("official.love-it"); await p.evaluate(async () => { __root(".loveit-shell").querySelector("#reset-generated").click(); await __w(80); }); await pic("confirm");
    // restoring a backup goes through the same window
    for (const [id, input] of [["official.love-it", "#input-import-json"], ["official.couple-tarot", "input[type=file]"]]) {
      const r = await p.evaluate(async ({ id, input, sel }) => {
        document.querySelector(".zl-sub-bg .zl-sbtn")?.click(); await H.open(id); await __w(300);
        const r = __root(sel); if (!r.querySelector(input)) return "no input"; r.querySelector(".settings-btn")?.click(); await __w(150);
        const urls = []; const oc = URL.createObjectURL; URL.createObjectURL = x => { urls.push(x); return oc.call(URL, x); }; r.querySelector("#btn-export-data").click(); await __w(200); URL.createObjectURL = oc; if (!urls[0]) return "no export";
        const dt = new DataTransfer(); dt.items.add(new File([urls[0]], "b.json", { type: "application/json" })); const el = r.querySelector(input); el.files = dt.files; el.dispatchEvent(new Event("change")); await __w(300);
        const bg = document.querySelector(".zl-sub-bg"), shown = !bg.hidden, title = bg.querySelector(".zl-sub-t")?.textContent, w = H.writes; bg.querySelector(".zl-sbtn.danger")?.click(); await __w(500); return { shown, title, wrote: H.writes > w };
      }, { id, input, sel: APPS[id] });
      ok(r.shown && r.title === "백업 불러오기" && r.wrote, id.slice(9) + ": restore " + JSON.stringify(r));
    }
    // a preset that asks for more rights than the installed one
    const rights = await p.evaluate(async () => {
      const cat = await fetchAddonCatalog(true), e = cat.presets[0]; const key = "preset." + e.id;
      const cur = await addonRawRead(key); const less = clone(cur); less.references = []; less.memory = undefined; await addonRawWrite(key, less);
      const go = installOfficialPreset(cat, e); await __w(300); const bg = document.querySelector(".zl-sub-bg"); if (bg.hidden) { await go; return "not asked"; }
      const primary = !!bg.querySelector(".zl-sbtn.primary"); bg.querySelector(".zl-sbtn").click(); return { primary, installed: await go };
    });
    ok(rights.primary === true && rights.installed === false, "wider rights: " + JSON.stringify(rights));

    // 5. smallest text, reduced motion, and which fonts the page really knows
    for (const [id, sel] of Object.entries(APPS)) {
      await open(id);
      const small = await p.evaluate(sel => [...__root(sel).querySelectorAll("*")].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && !/^(STYLE|SCRIPT)$/.test(e.tagName) && parseFloat(getComputedStyle(e).fontSize) < 11).map(e => e.className + ":" + getComputedStyle(e).fontSize), sel);
      ok(!small.length, id.slice(9) + ": text under 11px " + small.slice(0, 4));
    }
    await p.emulateMedia({ reducedMotion: "reduce" });
    for (const [id, sel] of Object.entries(APPS)) {
      await open(id);
      const slow = await p.evaluate(sel => [...__root(sel).querySelectorAll("*")].filter(e => Math.max(...getComputedStyle(e).transitionDuration.split(",").map(parseFloat)) > .01).length, sel);
      ok(slow === 0, id.slice(9) + ": " + slow + " elements still animate");
    }
    ok(!dialogs.length, "browser dialogs: " + dialogs); ok(!errors.length, "errors: " + errors);
  } finally { await b.close(); }
  for (const x of problems) console.log("FAIL " + x);
  assert.equal(problems.length, 0);
  console.log("Zero Lab on phones: confirm window, home bar, keyboard, width, text size, motion");
})().catch(e => { console.error(String(e.stack || e).slice(0, 900)); process.exitCode = 1; });
