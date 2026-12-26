// The ? button in the ZeroLab settings header: where it sits, what it says, that it closes, and that it fits a phone in both
// themes. Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
(async () => {
  const b = await pw.chromium.launch();
  try {
    for (const [width, height] of [[320, 568], [390, 844], [1280, 800]]) {
      const p = await b.newPage({ viewport: { width, height } }), errors = []; p.on("pageerror", e => errors.push(String(e)));
      await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
      await p.evaluate(async () => { await H.boot(); await addonEngineInst.openModal(); });
      const labels = () => p.evaluate(() => [...document.querySelectorAll(".zae-mgr-acts button")].map(x => x.getAttribute("aria-label")));
      const l = await labels(); assert.equal(l.length, 3); assert.deepEqual(l.slice(1), ["제로랩 도움말", "닫기"]);
      for (const theme of ["light", "dark"]) {
        await p.evaluate(async t => { const b = document.querySelector(".zae-mgr-acts button"), h = document.querySelector("[data-theme]"); for (let i = 0; i < 3 && h.dataset.theme !== t; i++) { b.click(); await new Promise(r => setTimeout(r, 120)); } }, theme);
        await p.click('.zae-mgr-acts [aria-label="제로랩 도움말"]');
        const s = await p.evaluate(() => { const x = document.querySelector(".zae-sheet"), r = x.getBoundingClientRect(), bd = x.querySelector(".zae-sheet-body"); return { text: x.innerText, inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, wide: bd.scrollWidth > bd.clientWidth + 1, top: x.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) }; });
        assert.ok(s.inside && !s.wide && s.top, JSON.stringify([width, theme, s])); for (const w of ["제로랩 안내", "요금이나 무료 한도", "한 번 더 요청", "스크립트는 실행하지 않아요", "아직 본편 기억에는 반영되지 않아요"]) assert.ok(s.text.includes(w), w);
        // 1.11.50: a small window on wide screens, small text everywhere
        const size = await p.evaluate(() => { const x = document.querySelector(".zae-sheet"); return [x.getBoundingClientRect().width, parseFloat(getComputedStyle(x.querySelector(".zae-sheet-body strong")).fontSize)]; }); assert.equal(size[1], 12.5); assert.equal(size[0], width >= 640 ? 380 : width); assert.equal(await p.evaluate(() => [...document.querySelectorAll(".zl-steps li")].filter(x => getComputedStyle(x).borderRadius === "9px").length), 3);
        await p.screenshot({ path: path.join(__dirname, "out", `help-${width}-${theme}.png`) });
        await p.evaluate(() => [...document.querySelectorAll(".zae-sheet button")].at(-1).click());
        assert.equal(await p.evaluate(() => !!document.querySelector(".zae-sheet") || !document.querySelector(".zae-mgr").checkVisibility()), false, "closing the help leaves the settings open");
      }
      // Says "not reflected yet" only while that is true.
      assert.equal(await p.evaluate(() => ADDON_MEMORY_INJECTION_ENABLED), false); assert.deepEqual(errors, []); await p.close();
    }
    console.log("zerolab help: ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
