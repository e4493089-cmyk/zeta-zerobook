// Modules by other users in the store tab, against the real store server code: receiving, the "new" and "popular" marks,
// updates, edited and imported copies, modules taken down, reports, and lists or files that were tampered with.
// Needs Playwright + Chromium. Fictional data only.
const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process"), { pathToFileURL } = require("node:url");
const pw = require("playwright"), root = path.join(__dirname, "..", ".."), out = path.join(__dirname, "out");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
(async () => {
  const at = f => pathToFileURL(path.join(root, f)).href, worker = (await import(at("store/worker.mjs"))).default, L = await import(at("store/local.mjs"));
  const env = await L.localEnv(), mails = [], real = globalThis.fetch; globalThis.fetch = async (u, o) => { assert.equal(String(u), "https://api.resend.com/emails"); mails.push(JSON.parse(o.body)); return new Response("{}"); };
  const call = (u, o) => worker.fetch(new Request(u, o), env), base = "https://store.test", A = await L.makeMaker(), nick = "가상 제작자", id = `user.${A.id}.pocket-letter`;
  const decide = (action, m = mails.at(-1)) => call(/https:\S+\/decide\/\S+/.exec(m.text)[0], { method: "POST", body: new URLSearchParams({ action, reason: "기타" }) });
  const publish = async over => { env.DB.db.exec("DELETE FROM counters WHERE k NOT LIKE 'report%'"); const r = await call(base + "/submit", { method: "POST", body: JSON.stringify(await A.body("/submit", { nick, agree: true, module: JSON.stringify(L.sample(A.id, nick, over)) })) }); assert.equal(r.status, 200, await r.text()); await decide("approve"); };
  const key = (await (await call(base + "/")).json()).catalogKey, html = fs.readFileSync(path.join(out, "zerolab.html"), "utf8"), pinned = /ZL_STORE_KEY="([^"]+)"/.exec(html)[1];
  const file = path.join(out, "zerolab-user-store.html"); fs.writeFileSync(file, html.replace(pinned, () => key));
  let bend = null; const seen = [];
  const b = await pw.chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 740 } }), errors = []; p.on("pageerror", e => errors.push(String(e)));
    await p.exposeFunction("storeNet", async o => { seen.push(o.method + " " + new URL(o.url).pathname + new URL(o.url).search); const r = await call(base + new URL(o.url).pathname + new URL(o.url).search, { method: o.method, body: o.data }); let t = await r.text(); if (bend) t = bend(o.url, t); return { status: r.status, responseText: t }; });
    await p.goto(pathToFileURL(file).href);
    await p.evaluate(async () => { H.net = window.storeNet; await H.boot(); await H.installAll(); });
    const wait = ms => p.waitForTimeout(ms);
    const open = async () => { await p.evaluate(async () => { await addonEngineInst.openModal(); [...document.querySelectorAll('[role="tab"]')].find(x => x.textContent === "스토어").click(); }); await wait(400); };
    const fresh = async () => { await p.evaluate(async () => { await fetchStoreCatalog(); const tab = t => [...document.querySelectorAll('[role="tab"]')].find(x => x.textContent === t).click(); tab("내 모듈"); await new Promise(r => setTimeout(r, 150)); [...document.querySelectorAll('[role="tab"]')].find(x => x.textContent === "스토어").click(); }); await wait(300); };
    const cards = () => p.evaluate(() => [...document.querySelectorAll(".zae-item-cat")].filter(x => !x.hidden).map(x => ({ name: x.querySelector("h4").textContent, tags: [...x.querySelectorAll(".zae-tag")].map(t => t.textContent), desc: x.querySelector(".zae-item-desc").textContent, cta: x.querySelector(".zl-cta").textContent, wide: x.scrollWidth > x.clientWidth, nameW: x.querySelector("h4").clientWidth })));
    const mine = async () => (await cards()).find(x => x.name === "주머니 속 쪽지"), head = () => p.evaluate(() => { const h = document.querySelector(".zl-user-h"); return !!h && h.checkVisibility(); });
    const cta = async () => { await p.evaluate(() => [...document.querySelectorAll(".zae-item-cat")].find(x => x.querySelector("h4").textContent === "주머니 속 쪽지").querySelector(".zl-cta").click()); await wait(400); };
    const dialog = () => p.evaluate(() => document.querySelector(".zl-sub-modal")?.innerText || ""), answer = async t => { await p.evaluate(t => [...document.querySelectorAll(".zl-sub-modal button")].find(x => x.textContent === t).click(), t); await wait(500); };
    const saved = i => p.evaluate(i => addonRawRead("preset." + i), i), ids = () => p.evaluate(async () => Object.keys((await readAddonManifest()).presets));
    const shot = n => p.screenshot({ path: path.join(out, n) });
    const chip = async t => { await p.evaluate(t => [...document.querySelectorAll(".zae-chip")].find(x => x.textContent === t).click(), t); await wait(200); };

    // an empty store looks as before
    await open(); assert.equal((await cards()).length, 3); assert.equal(await head(), false);
    // a new module: marked new, not popular, listed after the official ones with its maker
    await publish(); await fresh();
    let c = await cards(); assert.equal(c.length, 4); assert.equal(c[3].name, "주머니 속 쪽지"); assert.deepEqual(c[3].tags, ["신규"]); assert.ok(c[3].desc.includes("v1.0.0 · 가상 제작자 · ")); assert.equal(c[3].cta, "받기"); assert.ok(await head());
    await chip("새 모듈"); assert.deepEqual((await cards()).map(x => x.name), ["주머니 속 쪽지"]); await chip("인기"); assert.equal((await cards()).length, 0); await chip("전체");
    // receiving says what it reads; cancelling installs nothing
    await cta(); assert.ok(/가상 제작자/.test(await dialog()) && /최근 대화 \d+개/.test(await dialog()) && /기억 카드\(인물 카드/.test(await dialog()), await dialog()); await answer("취소"); assert.ok(!await saved(id));
    await cta(); await answer("받기"); let s = await saved(id); assert.equal(s.version, "1.0.0"); assert.equal(s._meta.official, false); assert.ok(s._meta.source.sha256);
    assert.equal(seen.filter(x => x.endsWith("?get=1")).length, 1, "one install is counted once");
    await fresh(); c = await mine(); assert.equal(c.cta, "열기"); assert.deepEqual(c.tags, ["인기", "신규"]); await chip("인기"); assert.deepEqual((await cards()).map(x => x.name), ["주머니 속 쪽지"]); await chip("전체");
    for (const x of await cards()) assert.equal(x.wide, false, "no overflow at 320"); 
    assert.equal(await p.evaluate(() => /[0-9]+\s*회/.test(document.querySelector(".zae-mgr").innerText)), false, "no download numbers on screen");
    assert.ok((await mine()).nameW >= 70, "the name stays readable"); await p.evaluate(() => document.querySelector(".zl-user-h").scrollIntoView()); await shot("user-store-320.png");
    // an update waits for the button, asks when it reads more, and keeps the chosen icon
    await p.evaluate(async i => mutateAddon(null, async tx => { const s = await addonRawRead("preset." + i); s._meta.iconKey = "letter"; await tx.stageWrite("preset." + i, s); }), id);
    const wider = L.sample(A.id, nick).references.map(r => r.source === "turns.recent" ? { ...r, count: r.count + 4 } : r); await publish({ version: "1.1.0", references: wider }); await fresh();
    c = await mine(); assert.ok(c.tags.includes("업데이트")); assert.equal(c.cta, "업데이트"); assert.equal((await saved(id)).version, "1.0.0");
    await cta(); assert.ok((await dialog()).includes("넓은 권한")); await answer("취소"); assert.equal((await saved(id)).version, "1.0.0");
    await cta(); await answer("승인"); s = await saved(id); assert.equal(s.version, "1.1.0"); assert.equal(s._meta.iconKey, "letter"); assert.equal(seen.filter(x => x.endsWith("?get=1")).length, 1, "updates are not counted");
    // edited by hand: the edit is kept as a copy
    await p.evaluate(async i => { const o = JSON.parse(await exportPresetJson(i)); o.description = "직접 고친 설명"; await installUserPreset(o, "직접 수정"); }, id);
    await publish({ version: "1.2.0", references: wider }); await fresh(); await cta(); assert.ok((await dialog()).includes("직접 고친")); await answer("사본 남기고 받기"); assert.equal((await saved(id)).version, "1.2.0");
    const copy = (await ids()).find(x => /^user\.pocket-letter-copy-\d+$/.test(x)); assert.ok(copy); assert.equal((await saved(copy)).description, "직접 고친 설명");
    // a pasted file cannot take the place of a store module, whatever prefix it uses
    for (const raw of [id, id.slice(5), "official." + id.slice(5)]) assert.ok(/^user\.pocket-letter-copy-\d+$/.test(await p.evaluate(r => importedPreset({ id: r }).id, raw)), raw);
    assert.equal(await p.evaluate(() => importedPreset({ id: "user.my-own" }).id), "user.my-own");
    // a changed file or list is refused and what is installed stays
    await publish({ version: "1.3.0", references: wider }); bend = (u, t) => u.includes("/m/") ? t.replace("주머니", "주머나") : t; await fresh(); await cta(); assert.equal((await saved(id)).version, "1.2.0");
    bend = (u, t) => u.endsWith("/catalog") ? t.replace("1.3.0", "9.9.9") : t; assert.ok(/서명/.test(await p.evaluate(() => fetchStoreCatalog().then(() => "", e => e.message))));
    // an older list is refused too
    bend = null; const oldList = await (await call(base + "/catalog")).text(); await publish({ version: "1.4.0", references: wider }); await fresh(); bend = (u, t) => u.endsWith("/catalog") ? oldList : t; assert.ok(/예전/.test(await p.evaluate(() => fetchStoreCatalog().then(() => "", e => e.message)))); bend = null;
    // a report reaches the operator
    await p.evaluate(() => { const r = [...document.querySelectorAll(".zae-item-cat")].at(-1); r.querySelector(".zl-detail-t").click(); }); await wait(300);
    await p.evaluate(() => [...document.querySelectorAll(".zl-detail button")].find(x => x.textContent === "신고").click()); await wait(200); await p.screenshot({ path: path.join(out, "user-store-report-320.png") });
    const n = mails.length; await p.evaluate(() => { const x = document.querySelector(".zae-sheet"); x.querySelector("textarea").value = "가상 신고 내용"; [...x.querySelectorAll("button")].find(b => b.textContent === "신고 보내기").click(); }); await wait(500);
    assert.equal(mails.length, n + 1); assert.ok(mails.at(-1).subject.includes("신고") && mails.at(-1).text.includes("가상 신고 내용"));
    // taken down: gone from the list, marked in "my modules", makes nothing new, stays installed
    await decide("takedown", mails.at(-2)); await fresh(); assert.equal(await mine(), undefined); assert.ok(await saved(id));
    assert.ok(/내려간 모듈/.test(await p.evaluate(async i => storeCheck({ id: i }).then(() => "", e => e.message), id))); assert.equal(await p.evaluate(async i => storeCheck({ id: i }).then(() => "ok"), copy), "ok");
    await p.evaluate(() => [...document.querySelectorAll('[role="tab"]')].find(x => x.textContent === "내 모듈").click()); await wait(300); assert.ok(await p.evaluate(() => [...document.querySelectorAll(".zae-tag")].some(x => x.textContent === "내려감")));
    const asked = await p.evaluate(async i => { const a = H.asked || 0; try { await H.gen(i); } catch (_) {} return (H.asked || 0) - a; }, id); assert.equal(asked, 0, "no AI request for a module taken down");
    assert.deepEqual(errors, []); await p.close();
    // the user store is down: the official modules stay, with a way to try again
    const q = await b.newPage({ viewport: { width: 390, height: 844 } }); let up = false; await q.exposeFunction("storeNet", async o => { if (!up) return { status: 503, responseText: "" }; const r = await call(base + new URL(o.url).pathname); return { status: r.status, responseText: await r.text() }; });
    await publish({ id: `user.${A.id}.second`, name: "두 번째 쪽지", version: "1.0.0" });
    await q.goto(pathToFileURL(file).href); await q.evaluate(async () => { H.net = window.storeNet; await H.boot(); await addonEngineInst.openModal(); [...document.querySelectorAll('[role="tab"]')].find(x => x.textContent === "스토어").click(); }); await q.waitForTimeout(500);
    const look = () => q.evaluate(() => [document.querySelectorAll(".zae-item-cat").length, [...document.querySelectorAll(".zl-note")].some(x => x.textContent.includes("사용자 모듈 목록을 불러오지 못했어요"))]);
    assert.deepEqual(await look(), [3, true]); up = true; await q.evaluate(() => [...document.querySelectorAll(".zl-note button")].find(x => x.textContent === "다시 불러오기").click()); await q.waitForTimeout(500); assert.deepEqual(await look(), [4, false]);
    await q.screenshot({ path: path.join(out, "user-store-390.png") });
    console.log("zero lab user store ok");
  } finally { await b.close(); globalThis.fetch = real; fs.rmSync(file, { force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
