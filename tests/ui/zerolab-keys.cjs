// Keys in the ZeroLab settings window: Esc closes the front window one at a time, Tab stays inside, focus goes back.
// Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process"), { pathToFileURL } = require("node:url");
const pw = require("playwright"), out = path.join(__dirname, "out");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
(async () => {
  const b = await pw.chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1000, height: 800 } }), errors = []; p.on("pageerror", e => errors.push(String(e)));
    await p.goto(pathToFileURL(path.join(out, "zerolab.html")).href); await p.evaluate(async () => { await H.boot(); await H.installAll(); });
    await p.evaluate(() => { const a = document.createElement("button"); a.id = "behind"; a.textContent = "뒤쪽"; document.body.prepend(a); });
    const open = () => p.evaluate(async () => { document.querySelector("#behind").focus(); await addonEngineInst.openModal(); }), key = async k => { await p.keyboard.press(k); await p.waitForTimeout(60); };
    const st = () => p.evaluate(() => { const v = s => !document.querySelector(s).hidden, a = document.activeElement; return { mgr: v(".zae-mgr-bg"), sheet: v(".zae-sheet-bg"), sub: v(".zl-sub-bg"), viewer: v(".zae-viewer"), at: a.id || a.tagName, inMgr: !!a.closest(".zae-mgr"), inSheet: !!a.closest(".zae-sheet") }; });
    await open(); let s = await st(); assert.ok(s.mgr && s.inMgr, "focus moves in: " + JSON.stringify(s));
    for (let i = 0; i < 45; i++) { await key("Tab"); s = await st(); assert.ok(s.inMgr, "Tab " + i + " left the window: " + s.at); }
    await key("Shift+Tab"); assert.ok((await st()).inMgr);
    await key("Escape"); s = await st(); assert.equal(s.mgr, false, "Esc closes it"); assert.equal(s.at, "behind", "focus goes back");
    await key("Tab"); assert.equal((await st()).mgr, false, "a closed window leaves the keys alone");
    // A window on top closes first, and text being typed is not lost by one key.
    await open(); await p.click('.zae-mgr-acts [aria-label="제로랩 도움말"]'); assert.ok((await st()).sheet); await key("Tab"); assert.ok((await st()).inSheet, "Tab goes to the front window");
    await key("Escape"); s = await st(); assert.deepEqual([s.sheet, s.mgr], [false, true]);
    await p.fill(".zae-mgr input", "가상 검색"); await p.focus(".zae-mgr input"); await key("Escape"); s = await st(); assert.equal(s.mgr, true, "the first Esc only leaves the field"); assert.equal(await p.inputValue(".zae-mgr input"), "가상 검색");
    await key("Escape"); assert.equal((await st()).mgr, false);
    // Keys of an open app stay with the app.
    await open(); await p.evaluate(() => H.open("official.love-it")); await p.waitForTimeout(300); s = await st(); assert.ok(s.viewer && s.mgr, JSON.stringify(s));
    await key("Escape"); assert.equal((await st()).mgr, true, "the settings window behind an app is not closed");
    assert.deepEqual(errors, []); console.log("zero lab keys ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
