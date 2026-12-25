// A community app installed before its 3.3.0 redesign: opening it brings the matching design and keeps the user's posts;
// when the download fails it says so instead of showing an unstyled screen. Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
(async () => {
  const b = await pw.chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1000, height: 800 } }), errors = []; p.on("pageerror", e => errors.push(e.message.slice(0, 160)));
    await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
    await p.evaluate(async () => { await H.boot(); await H.installAll(); });
    const run = (id, change) => p.evaluate(async ([id, change]) => {
      const key = [...H.store.keys()].find(k => k.endsWith("preset." + id)), full = JSON.parse(JSON.stringify(H.store.get(key)));
      const old = { ...full, version: change.version, styles: { css: ".zcb-old{color:red}" }, _meta: { ...full._meta, official: change.official !== false } };
      H.store.set(key, old); H.store.set("user-post-probe", { text: "내가 쓴 글" });
      if (change.stale) for (const k of Object.keys(FILES)) if (/community-reaction\/preset\.json$/.test(k)) { H.kept = [k, FILES[k]]; delete FILES[k]; }
      document.querySelector(".zae-viewer").hidden = true; H.log.length = 0; const before = [...H.store.keys()].filter(k => /\.app\.|record\.|probe/.test(k)).length, n = H.requests;
      await H.open(id); await new Promise(r => setTimeout(r, 400));
      if (H.kept) { FILES[H.kept[0]] = H.kept[1]; delete H.kept; }
      const app = document.querySelector(".zae-viewer .zcb-app"), nav = app?.querySelector(".zcb-app-nav");
      const out = { open: !document.querySelector(".zae-viewer").hidden, version: H.store.get(key).version, nav: nav ? getComputedStyle(nav).display : "", requests: H.requests - n, log: H.log.filter(x => !x.startsWith("diag")), kept: [...H.store.keys()].filter(k => /\.app\.|record\.|probe/.test(k)).length >= before };
      H.store.set(key, full); return out;
    }, [id, change]);
    const id = "official.community-reaction";
    const old = await run(id, { version: "3.2.0" });
    assert.equal(old.open, true); assert.equal(old.version, "3.4.2"); assert.equal(old.nav, "grid"); assert.equal(old.kept, true);
    const failed = await run(id, { version: "3.2.0", stale: true });
    assert.equal(failed.open, false, "no unstyled screen"); assert.equal(failed.version, "3.2.0"); assert.ok(failed.log.some(x => x.startsWith("ERR ") && x.includes("스토어에서 업데이트")), failed.log.join("|"));
    const current = await run(id, { version: "3.4.2" }); assert.equal(current.open, true); assert.equal(current.requests, 0, "a current app opens without any request");
    const own = await run(id, { version: "3.2.0", official: false }); assert.equal(own.version, "3.2.0", "a user's own copy is never replaced"); assert.equal(own.requests, 0);
    assert.deepEqual(errors, []);
    console.log("Old community design: matched on open, honest on failure, no request when current");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
