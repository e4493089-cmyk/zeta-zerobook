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
      await p.evaluate(() => T.refreshPanel()); await p.waitForTimeout(300); assert.equal(await p.isChecked("#zlm-profile-summary"), true);
      await p.click("#zlm-profile-summary"); await p.waitForFunction(async () => (await T.getSettings()).profileSummary === false, null, { timeout: 5000 });
      await p.evaluate(async () => { window.profile = null; T.userProfileCache.clear(); await T.refreshPanel(); });
      await p.waitForFunction(() => /읽지 못했어요/.test(document.getElementById("zlm-profile-name").textContent), null, { timeout: 8000 }); assert.equal(await p.isVisible("#zlm-profile-more"), false);
      assert.ok((await p.evaluate(() => reads)).filter(x => /user-personas/.test(x)).every(x => x === "/v1/plots/P1/rooms/demo/user-personas/selected")); assert.deepEqual(errors, []); await p.close();
    }));
    console.log("user profile home ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
