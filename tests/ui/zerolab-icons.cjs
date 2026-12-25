// After an update the toolbar fetches the catalog once and shows the new app icons without opening the settings.
// Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), fs = require("node:fs"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
const root = path.join(__dirname, "..", ".."), icon = k => fs.readFileSync(path.join(root, "addons/resources/icons", k + ".svg"), "utf8");
(async () => {
  const b = await pw.chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } }), errors = []; p.on("pageerror", e => errors.push(String(e)));
    await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
    const shown = () => p.evaluate(() => [...document.querySelectorAll(".zlb-btn img")].map(i => i.src));
    const want = await p.evaluate(l => l.map(addonSvgDataUri), ["community", "tarot", "loveit"].map(icon));
    // An install from before the update: the stored icon list points at files that no longer match.
    await p.evaluate(async () => {
      await H.boot(); await H.installAll();
      window.__reqs = () => H.requests;
      await mutateAddon(null, async tx => { const z = ensureZeroLabState(tx.manifest); z.catalogSeen = "older"; z.iconCatalog = { commit: "0".repeat(40), icons: {} }; });
      zeroLabIconMemCache.clear(); H.before = H.requests; await addonEngineInst.refresh(); await new Promise(r => setTimeout(r, 900));
    });
    const got = await shown(); for (const w of want) assert.ok(got.includes(w), "the toolbar shows each new icon");
    // Seen for this version: drawing the bar again asks for nothing.
    assert.equal(await p.evaluate(async () => { const n = H.requests; for (let i = 0; i < 3; i++) { await addonEngineInst.refresh(); await new Promise(r => setTimeout(r, 150)); } return H.requests - n; }), 0);
    assert.equal(await p.evaluate(async () => (await readAddonManifest()).zerolab.catalogSeen === ZEROBOOK_VERSION), true);
    assert.deepEqual(errors, []); console.log("zerolab icons: ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
