// A user module in the dark theme: one without colours of its own turns dark, one with its own colours keeps them.
// Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process"), { pathToFileURL } = require("node:url");
const pw = require("playwright"), out = path.join(__dirname, "out");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
(async () => {
  const L = await import(pathToFileURL(path.join(__dirname, "..", "..", "store/local.mjs")).href), b = await pw.chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 800 } }), errors = []; p.on("pageerror", e => errors.push(String(e)));
    await p.goto(pathToFileURL(path.join(out, "zerolab.html")).href); await p.evaluate(async () => { await H.boot(); await H.installAll(); });
    const look = async (css, dark) => {
      const m = { ...L.sample("0".repeat(12), "아무개", { id: "user.frame-test", name: "가상 쪽지" }) }; m.styles = { ...m.styles, css };
      if (m.template) m.template = { ...m.template }; await p.evaluate(async m => { await installUserPreset(m, "시험"); }, m);
      await p.evaluate(async dark => { await addonEngineInst.openModal(); for (let i = 0; i < 3 && (document.querySelector("#zlm-zerolab-host").dataset.theme === "dark") !== dark; i++) { document.querySelector(".zae-mgr-acts button").click(); await new Promise(r => setTimeout(r, 200)); } [...document.querySelectorAll(".zae-mgr-acts button")].at(-1).click(); }, dark);
      await p.evaluate(async () => { H.nextPreset = "user.frame-test"; await H.open("user.frame-test"); }); await p.waitForTimeout(400);
      const f = await (await p.$(".zae-viewer iframe")).contentFrame(), r = await f.evaluate(() => { const s = getComputedStyle(document.body); return { bg: s.backgroundColor, ink: s.color, v: getComputedStyle(document.documentElement).getPropertyValue("--zl-ink").trim() }; });
      r.host = await p.evaluate(() => { const s = getComputedStyle(document.querySelector("#zlm-zerolab-host")); return s.getPropertyValue("--zl-ink").trim(); }); return r;
    }, light = c => c.match(/\d+/g).slice(0, 3).reduce((a, x) => a + +x, 0) > 380;
    let r = await look(".note{padding:12px}", true); assert.ok(!light(r.bg) && light(r.ink), JSON.stringify(r)); assert.equal(r.v, r.host);
    r = await look(".note{padding:12px;color:var(--zl-sub)}", true); assert.ok(!light(r.bg) && light(r.ink), JSON.stringify(r));
    r = await look("body{background:#ffffff;color:#202020}", true); assert.ok(light(r.bg) && !light(r.ink), "its own colours stay: " + JSON.stringify(r));
    r = await look(".note{padding:12px}", false); assert.ok(!light(r.ink), JSON.stringify(r)); assert.equal(r.v, r.host);
    assert.deepEqual(errors, []); console.log("zero lab dark frame ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
