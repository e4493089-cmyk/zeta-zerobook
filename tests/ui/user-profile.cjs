// The profile box on Home: what was read, the switch (off at first, kept), and a room whose profile cannot be read. Fictional data only.
// Needs Playwright + Chromium. SHOT=<prefix> saves screenshots.
const fs = require("fs"), pw = require("playwright"), path = require("node:path"), assert = require("node:assert/strict");
const s = fs.readFileSync(path.resolve(__dirname, "../../zerobook-beta.user.js"), "utf8");
(async () => {
  const b = await pw.chromium.launch(); try {
    await Promise.all([[320, "light"], [375, "light"], [1280, "light"], [1280, "dark"]].map(async ([width, mode]) => {
      const p = await b.newPage({ viewport: { width, height: 850 }, colorScheme: mode }), errors = []; p.on("pageerror", e => errors.push(e.message.slice(0, 120)));
      await p.route("**/*", r => r.request().isNavigationRequest() ? r.fulfill({ contentType: "text/html", body: '<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>' }) : r.abort());
      await p.goto("https://zeta-ai.io/ko/rooms/demo");
      await p.evaluate(() => {
        const m = new Map(); Object.assign(window, { GM_getValue: (k, v) => m.get(k) ?? v, GM_setValue: (k, v) => m.set(k, v), GM_deleteValue: k => m.delete(k), GM_listValues: () => [...m.keys()], GM_xmlhttpRequest: r => { queueMicrotask(() => r.onerror?.({ status: 0 })); return { abort() {} }; } });
        window.reads = []; window.profile = { name: "가상 나", description: "나이: 25세\n성별: \n직업: 화가\n<img src=x onerror=window.bad=1>" + "긴설명".repeat(60) };
        const f = document.createElement("iframe"), src = "https://frame.pingpong.ai/v2/index.html"; f.src = src; f.style.display = "none";
        f.__reactFiber$test = { memoizedProps: { roomId: "demo", src, room: { id: "demo", plot: { id: "P1", name: "가상 플롯" } }, request: async d => { reads.push(d.path); return /user-personas/.test(d.path) && window.profile ? new Response(JSON.stringify(window.profile)) : new Response("{}", { status: 404 }); } } }; document.body.append(f);
      });
      await p.addScriptTag({ content: s.replace('  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI', '  window.T={openPanel,refreshPanel,selectArchiveTab,getSettings,userProfileCache};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI') });
      const clear = () => p.evaluate(() => { document.querySelectorAll("[role=dialog]").forEach(x => { if (!x.closest("#zlm-overlay")) x.remove(); }); const d = document.getElementById("zlm-release-notes"); if (d) { d.close?.(); d.remove(); } });
      await p.waitForFunction(()=>GM_listValues().some(k=>/installedRelease/.test(k)),null,{timeout:20000});
      await p.evaluate(() => T.openPanel()); await clear();
      const name = () => p.textContent("#zlm-profile-name");
      await p.waitForFunction(() => /가상 나/.test(document.getElementById("zlm-profile-name").textContent), null, { timeout: 8000 });
      assert.match(await name(), /^가상 나 · \d+자$/); assert.ok(await p.isVisible("#zlm-user-profile"));
      assert.equal(await p.isChecked("#zlm-profile-summary"), false);
      await p.click("#zlm-profile-more summary"); const text = await p.textContent("#zlm-profile-text"); assert.ok(text.includes("직업: 화가") && !text.includes("성별") && text.includes("<img")); assert.equal(await p.evaluate(() => window.bad), undefined, "shown as text");
      await p.click("#zlm-profile-summary"); await p.waitForFunction(async () => (await T.getSettings()).profileSummary === true, null, { timeout: 5000 }); assert.equal(await p.locator("#zlm-user-profile input").count(), 1);
      if (process.env.SHOT) { await p.evaluate(() => document.getElementById("zlm-user-profile").scrollIntoView({ block: "center" })); await p.waitForTimeout(300); await p.screenshot({ path: process.env.SHOT + width + mode + ".png" }); }
      const wide = await p.evaluate(() => { const x = document.getElementById("zlm-user-profile"), r = x.getBoundingClientRect(); return x.scrollWidth > x.clientWidth + 1 || [...x.querySelectorAll("*")].some(e => e.getClientRects().length && e.getBoundingClientRect().right > r.right + 1); }); assert.equal(wide, false, "fits at " + width);
      // 1.11.50: a line above the switch, none below it
      assert.deepEqual(await p.evaluate(() => { const l = document.getElementById("zlm-profile-summary").closest("label"); return [getComputedStyle(l.parentElement).borderTopWidth, getComputedStyle(l).borderBottomWidth]; }), ["1px", "0px"]);
      // 1.11.50: the question mark by the summary instructions opens the help and leaves the section as it was
      const g = await p.evaluate(async () => { const m = document.getElementById("zlm-guide-manager"); for (let n = m; n && n.id !== "zlm-overlay"; n = n.parentElement) { if (n.dataset.archivePage) T.selectArchiveTab(n.dataset.archivePage); } await new Promise(r => setTimeout(r, 300)); { const s = m.closest("[data-story-page]"); const b = s && [...document.querySelectorAll("#zlm-story-tabs button")].find(x => Object.values(x.dataset).includes(s.dataset.storyPage)); b?.click(); } await new Promise(r => setTimeout(r, 300)); m.scrollIntoView({ block: "center" }); return { seen: m.checkVisibility(), open: m.open }; });
      assert.equal(g.seen, true);
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + "guide" + width + mode + ".png" });
      await p.click('[data-action="guide-help"]'); const help = await p.evaluate(() => { const s = document.getElementById("zerobook-cloud-help-modal").shadowRoot, r = s.querySelector("section").getBoundingClientRect(); return { h: s.querySelector("h2").textContent, n: s.querySelectorAll("li").length, extra: s.querySelectorAll("a,textarea").length, sub: s.querySelector(".sub").textContent, inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, open: document.getElementById("zlm-guide-manager").open }; });
      assert.deepEqual(help, { h: "요약 지침 사용법", n: 5, extra: 0, sub: "AI가 기억을 정리할 때 지킬 기준", inside: true, open: g.open });
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + "help" + width + mode + ".png" });
      await p.keyboard.press("Escape"); assert.equal(await p.evaluate(() => !!document.getElementById("zerobook-cloud-help-modal")), false);
      // 1.11.50: the two add-on cards are drawn alike (the first one's state word is ::after of its title)
      const cards = await p.evaluate(async () => { T.selectArchiveTab("addons"); const w = ms => new Promise(r => setTimeout(r, ms)); for (let i = 0; i < 40 && !document.querySelector("#zlm-addon-engine .zlb-state"); i++) await w(100); await w(200);
        const a = document.getElementById("zlm-addon-manager"), z = document.getElementById("zlm-addon-engine"), h = a.querySelector("h3"), s = z.querySelector(".zlb-state"), t = z.querySelector("h3"), x = getComputedStyle(h, "::after"), y = getComputedStyle(s), top = (e, c) => Math.round(e.getBoundingClientRect().top - c.getBoundingClientRect().top), base = e => { const m = document.createElement("i"); m.style.cssText = "display:inline-block;width:0;height:0"; e.append(m); const b = m.getBoundingClientRect().bottom; m.remove(); return b; };
        return [[x.marginLeft, x.fontSize, x.fontWeight, x.color, x.letterSpacing, top(h, a), getComputedStyle(a).padding + top(a.querySelector("p"), a), 0], [Math.round(s.getBoundingClientRect().left - t.getBoundingClientRect().right) + "px", y.fontSize, y.fontWeight, y.color, y.letterSpacing, top(t, z), getComputedStyle(z).padding + top(z.querySelector(".zlb-desc"), z), Math.round(base(s) - base(t))]]; });
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + "addons" + width + mode + ".png" });
      assert.deepEqual(cards[1], cards[0]);
      await p.evaluate(() => T.selectArchiveTab(document.getElementById("zlm-user-profile").closest("[data-archive-page]").dataset.archivePage));
      await p.evaluate(() => T.refreshPanel()); await p.waitForTimeout(300); assert.equal(await p.isChecked("#zlm-profile-summary"), true);
      await p.click("#zlm-profile-summary"); await p.waitForFunction(async () => (await T.getSettings()).profileSummary === false, null, { timeout: 5000 });
      await p.evaluate(async () => { window.profile = null; T.userProfileCache.clear(); await T.refreshPanel(); });
      await p.waitForFunction(() => /읽지 못했어요/.test(document.getElementById("zlm-profile-name").textContent), null, { timeout: 8000 }); assert.equal(await p.isVisible("#zlm-profile-more"), false);
      assert.ok((await p.evaluate(() => reads)).filter(x => /user-personas/.test(x)).every(x => x === "/v1/plots/P1/rooms/demo/user-personas/selected")); assert.deepEqual(errors, []); await p.close();
    }));
    console.log("user profile home ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
