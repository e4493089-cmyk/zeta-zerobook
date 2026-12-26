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
    const fresh = async () => { await p.evaluate(async () => { await fetchStoreCatalog(); const tab = t => [...document.querySelectorAll('[role="tab"]')].find(x => x.textContent === t).click(); tab("내 모듈"); await new Promise(r => setTimeout(r, 150)); [...document.querySelectorAll('[role="tab"]')].find(x => x.textContent === "관리").click(); }); await wait(300); };
    const cards = () => p.evaluate(() => [...document.querySelectorAll(".zae-item-cat")].filter(x => !x.hidden && x.querySelector(".zl-cta")).map(x => ({ name: x.querySelector("h4").textContent, tags: [...x.querySelectorAll(".zae-tag")].map(t => t.textContent), desc: x.querySelector(".zae-item-desc").textContent, cta: x.querySelector(".zl-cta").textContent, wide: x.scrollWidth > x.clientWidth, nameW: x.querySelector("h4").clientWidth })));
    const mine = async () => (await cards()).find(x => x.name === "주머니 속 쪽지"), head = () => p.evaluate(() => { const h = document.querySelector(".zl-user-h"); return !!h && h.checkVisibility(); });
    const cta = async () => { await p.evaluate(() => [...document.querySelectorAll(".zae-item-cat")].find(x => x.querySelector("h4").textContent === "주머니 속 쪽지").querySelector(".zl-cta").click()); await wait(400); };
    const dialog = () => p.evaluate(() => document.querySelector(".zl-sub-modal")?.innerText || ""), answer = async t => { await p.evaluate(t => [...document.querySelectorAll(".zl-sub-modal button")].find(x => x.textContent === t).click(), t); await wait(500); };
    const saved = i => p.evaluate(i => addonRawRead("preset." + i), i), ids = () => p.evaluate(async () => Object.keys((await readAddonManifest()).presets));
    const shot = n => p.screenshot({ path: path.join(out, n) });
    const find = async t => { await p.evaluate(t => { const i = document.querySelector(".zl-search input"); i.value = t; i.oninput(); }, t); await wait(100); };

    // an empty store looks as before
    await open(); assert.equal((await cards()).length, 3); assert.ok((await cards()).every(x => !x.tags.includes("설치됨") && x.cta === "열기")); assert.equal(await head(), false);
    // a new module: not in the store tab, listed under "관리" as shared, marked new, not popular, with its maker
    await publish(); await p.evaluate(() => fetchStoreCatalog()); await open(); assert.equal((await cards()).length, 3, "the store tab holds official modules only"); await fresh();
    let c = await cards(); assert.equal(c.length, 1); assert.equal(c[0].name, "주머니 속 쪽지"); assert.deepEqual(c[0].tags, ["공유", "신규"]); assert.ok(c[0].desc.includes("v1.0.0 · 가상 제작자 · ")); assert.equal(c[0].cta, "받기"); assert.ok(await head());
    await find("주머니"); assert.equal((await cards()).length, 1); await find("없는 이름"); assert.equal((await cards()).length, 0); assert.equal(await head(), false); await find("");
    // receiving says what it reads; cancelling installs nothing
    await cta(); assert.ok(/가상 제작자/.test(await dialog()) && /최근 대화 \d+개/.test(await dialog()) && /기억 카드\(인물 카드/.test(await dialog()), await dialog()); await answer("취소"); assert.ok(!await saved(id));
    await cta(); await answer("받기"); let s = await saved(id); assert.equal(s.version, "1.0.0"); assert.equal(s._meta.official, false); assert.ok(s._meta.source.sha256);
    assert.equal(seen.filter(x => x.endsWith("?get=1")).length, 1, "one install is counted once");
    await fresh(); c = await mine(); assert.equal(c.cta, "열기"); assert.deepEqual(c.tags, ["공유", "인기", "신규"]);
    for (const x of await cards()) assert.equal(x.wide, false, "no overflow at 320"); 
    assert.equal(await p.evaluate(() => /[0-9]+\s*회/.test(document.querySelector(".zae-mgr").innerText)), false, "no download numbers on screen");
    assert.ok((await mine()).nameW >= 70, "the name stays readable"); await p.evaluate(() => document.querySelector(".zl-user-h").scrollIntoView()); await shot("user-store-320.png");
    // tags: words centred in the tag, the tags on a row of their own under the name
    const tagOff = await p.evaluate(() => { const g = document.createRange(), box = n => { g.selectNodeContents(n); return g.getBoundingClientRect(); }, mx = r => (r.left + r.right) / 2, my = r => (r.top + r.bottom) / 2; return [...document.querySelectorAll(".zae-item-cat .zae-tag")].map(t => { const r = t.getBoundingClientRect(), w = box(t), row = t.parentNode, h = box(row.closest(".zae-item").querySelector("h4")); return [t.textContent, Math.abs(mx(r) - mx(w)), Math.abs(my(r) - my(w)), row.className === "zl-tags" ? Math.max(0, h.bottom - r.top - 2) : Math.abs(my(r) - my(h))]; }); });
    assert.equal(tagOff.length, 3); for (const [n, ...v] of tagOff) assert.ok(v.every(x => x <= 1), "tag off centre: " + n + " " + v);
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
    await p.evaluate(() => { const r = [...document.querySelectorAll(".zae-item-cat")].filter(x => x.querySelector(".zl-cta")).at(-1); r.querySelector(".zl-detail-t").click(); }); await wait(300);
    await p.evaluate(() => [...document.querySelectorAll(".zl-detail button")].find(x => x.textContent === "신고").click()); await wait(200); await p.screenshot({ path: path.join(out, "user-store-report-320.png") });
    const n = mails.length; await p.evaluate(() => { const x = document.querySelector(".zae-sheet"); x.querySelector("textarea").value = "가상 신고 내용"; [...x.querySelectorAll("button")].find(b => b.textContent === "신고 보내기").click(); }); await wait(500);
    assert.equal(mails.length, n + 1); assert.ok(mails.at(-1).subject.includes("신고") && mails.at(-1).text.includes("가상 신고 내용"));
    // taken down: gone from the list, marked in "my modules", makes nothing new, stays installed
    await decide("takedown", mails.at(-2)); await fresh(); assert.equal(await mine(), undefined); assert.ok(await saved(id));
    assert.ok(/내려간 모듈/.test(await p.evaluate(async i => storeCheck({ id: i }).then(() => "", e => e.message), id))); assert.equal(await p.evaluate(async i => storeCheck({ id: i }).then(() => "ok"), copy), "ok");
    await p.evaluate(() => [...document.querySelectorAll('[role="tab"]')].find(x => x.textContent === "내 모듈").click()); await wait(300); assert.ok(await p.evaluate(() => [...document.querySelectorAll(".zae-tag")].some(x => x.textContent === "내려감")));
    const asked = await p.evaluate(async i => { const a = H.asked || 0; try { await H.gen(i); } catch (_) {} return (H.asked || 0) - a; }, id); assert.equal(asked, 0, "no AI request for a module taken down");
    assert.deepEqual(errors, []); await p.close();
    // the user store is down: the 관리 tab says so, with a way to try again, and the official modules stay
    const q = await b.newPage({ viewport: { width: 390, height: 844 } }); let up = false; await q.exposeFunction("storeNet", async o => { if (!up) return { status: 503, responseText: "" }; const r = await call(base + new URL(o.url).pathname); return { status: r.status, responseText: await r.text() }; });
    await publish({ id: `user.${A.id}.second`, name: "두 번째 쪽지", version: "1.0.0" });
    await q.goto(pathToFileURL(file).href); await q.evaluate(async () => { H.net = window.storeNet; await H.boot(); await addonEngineInst.openModal(); [...document.querySelectorAll('[role="tab"]')].find(x => x.textContent === "관리").click(); }); await q.waitForTimeout(500);
    const look = () => q.evaluate(() => [document.querySelectorAll(".zae-item-cat").length, [...document.querySelectorAll(".zl-note")].some(x => x.textContent.includes("공유된 모듈 목록을 불러오지 못했어요"))]);
    assert.deepEqual(await look(), [0, true]); assert.ok(await q.evaluate(() => [...document.querySelectorAll(".zl-empty")].some(x => !x.hidden && x.textContent.includes("직접 만들거나 가져온 모듈이 여기에")))); const go = async t => { await q.evaluate(t => [...document.querySelectorAll('[role="tab"]')].find(x => x.textContent === t).click(), t); await q.waitForTimeout(300); }; await go("스토어"); assert.deepEqual(await look(), [3, false]); await go("관리"); up = true; await q.evaluate(() => [...document.querySelectorAll(".zl-note button")].find(x => x.textContent === "다시 불러오기").click()); await q.waitForTimeout(500); assert.deepEqual(await look(), [1, false]);
    await q.screenshot({ path: path.join(out, "user-store-390.png") });
    await q.close();

    // MY: from the first upload to approval, a new version, a refusal and taking it down
    let cutAnswer = false; const u = await b.newPage({ viewport: { width: 320, height: 740 }, acceptDownloads: true }), bad = []; u.on("pageerror", e => bad.push(String(e)));
    await u.exposeFunction("storeNet", async o => { env.DB.db.exec("DELETE FROM counters"); const r = await call(base + new URL(o.url).pathname, { method: o.method, body: o.data }); if (cutAnswer && o.url.endsWith("/submit")) { cutAnswer = false; throw Error("끊김"); } return { status: r.status, responseText: await r.text() }; });
    await u.goto(pathToFileURL(file).href); await u.evaluate(async () => { H.net = window.storeNet; await H.boot(); await H.installAll(); });
    const own = L.sample("0".repeat(12), "아무개", { id: "user.my-note", name: "내가 만든 쪽지", description: "가상 설명", icon: "🌙" });
    const uw = ms => u.waitForTimeout(ms), tab = async t => { await u.evaluate(async t => { await addonEngineInst.openModal(); [...document.querySelectorAll('[role="tab"]')].find(x => x.textContent === t).click(); }, t); await uw(350); };
    const press = async (box, t) => { await u.evaluate(([box, t]) => [...document.querySelectorAll(box + " button")].find(x => x.textContent === t).click(), [box, t]); await uw(450); };
    const text = c => u.evaluate(c => document.querySelector(c)?.innerText || "", c), sheet = ".zae-sheet", body = ".zae-mgr-body";
    const fields = () => u.evaluate(() => [...document.querySelectorAll(".zl-form :is(label:not(.zl-agree),.zl-icon-field)")].map(l => l.querySelector("input,select,textarea").value));
    const type = (label, v) => u.evaluate(([label, v]) => { const i = [...document.querySelectorAll(".zl-form :is(label,.zl-icon-field)")].find(l => l.firstChild.textContent.startsWith(label)).querySelector("input,textarea"); i.value = v; i.oninput?.(); }, [label, v]), agree = () => u.evaluate(() => { document.querySelector(".zl-agree input").checked = true; });
    await tab("관리"); assert.deepEqual(await u.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map(x => x.textContent)), ["내 모듈", "스토어", "관리", "설정"]);
    assert.ok(await u.evaluate(() => [...document.querySelectorAll(".zl-mine .zae-item")].every(x => x.querySelector(".zl-cta"))), "nothing of one's own yet"); assert.equal(await u.evaluate(() => addonRawRead("maker")), null, "no key before the first upload");
    await press(body, "모듈 공유하기"); assert.equal(await u.evaluate(() => !!document.querySelector(".zl-form")), false, "nothing of one's own to upload");
    await u.evaluate(o => installUserPreset(o, "로컬 가져오기"), own); await tab("내 모듈"); await tab("관리");
    // a module kept to oneself is managed here too, with no mark and no key
    const card = () => u.evaluate(() => { const c = document.querySelector(".zl-mine .zae-item"); return { name: c.querySelector("h4").textContent, tags: [...c.querySelectorAll(".zae-tag")].map(x => x.textContent), acts: [...c.querySelectorAll(".zl-detail-a button")].map(x => x.textContent) }; });
    assert.deepEqual(await card(), { name: "내가 만든 쪽지", tags: [], acts: ["수정", "공유하기", "더 보기"] });
    // buttons and their words are centred
    const off = await u.evaluate(() => { const mid = r => [(r.left + r.right) / 2, (r.top + r.bottom) / 2], g = document.createRange(); return [...document.querySelectorAll(".zae-mgr-body .zl-grid2 button")].map(b => { g.selectNodeContents(b); const [x, y] = mid(b.getBoundingClientRect()), [a, c] = mid(g.getBoundingClientRect()); return [Math.abs(x - a), Math.abs(y - c)]; }); });
    assert.equal(off.length, 2); for (const x of off.flat()) assert.ok(x <= 1, "off centre: " + JSON.stringify(off));
    await press(".zl-mine", "수정"); await type("이름", ""); await press(sheet, "저장"); assert.equal((await u.evaluate(() => addonRawRead("preset.user.my-note"))).name, "내가 만든 쪽지", "a name is needed");
    await type("이름", "혼자 보는 쪽지"); await type("설명", "바꾼 설명"); await u.evaluate(() => [...document.querySelectorAll(".zae-icon-opt")].find(x => x.textContent === "편지 봉투").click()); await press(sheet, "저장");
    let mineNow = await u.evaluate(() => addonRawRead("preset.user.my-note")); assert.deepEqual([mineNow.name, mineNow.description, mineNow._meta.iconKey, mineNow.icon, mineNow.version], ["혼자 보는 쪽지", "바꾼 설명", "letter", "🌙", "1.0.0"]); assert.equal((await card()).name, "혼자 보는 쪽지"); await u.screenshot({ path: path.join(out, "own-320.png") });
    await press(".zl-mine", "수정"); await type("아이콘", "🌙"); await type("이름", "내가 만든 쪽지"); await type("설명", "가상 설명"); await press(sheet, "저장"); mineNow = await u.evaluate(() => addonRawRead("preset.user.my-note")); assert.deepEqual([mineNow.name, mineNow._meta.iconKey, mineNow.icon], ["내가 만든 쪽지", undefined, "🌙"]);
    await press(".zl-mine", "더 보기"); assert.ok((await text(".zl-sub-modal")).includes("모듈 삭제")); await press(".zl-sub-modal", "닫기"); assert.equal(await u.evaluate(() => addonRawRead("maker")), null, "no key for a module kept to oneself");
    await press(body, "모듈 공유하기");
    assert.deepEqual(await fields(), ["user.my-note", "🌙", "내가 만든 쪽지", "가상 설명", ""]); assert.ok((await text(sheet)).includes("승인까지 최대 하루 걸려요") && !(await text(sheet)).includes("수동"));
    // the server took it but the answer was lost: pressing again does not make a second module
    { const db = env.DB.db, list = () => db.prepare("SELECT id FROM versions WHERE id LIKE '%my-note%'").all().map(x => x.id); await type("만든 사람", "나상 제작자"); await agree(); cutAnswer = true;
      await press(sheet, "올리기"); const once = list(); await press(sheet, "올리기"); assert.equal(cutAnswer, false); assert.equal(once.length, 1); assert.equal(new Set(list()).size, 1, "one module after a retry"); await press(".zl-sub-modal", "취소");
      const kept = await u.evaluate(() => addonRawRead("maker")); assert.equal(kept.links["user.my-note"], once[0]);
      // another key is loaded while an upload is on its way: the loaded key stays
      const other = await u.evaluate(async () => { const a = await addonRawRead("maker"), pair = await crypto.subtle.generateKey(STORE_ALG, true, ["sign", "verify"]), b = await storeMakerOf({ jwk: await crypto.subtle.exportKey("jwk", pair.privateKey) }); await addonRawWrite("maker", b); return { b: b.id, r: await storePatchMaker(a.id, k => { k.nick = "덮어씀"; }), now: await addonRawRead("maker") }; }); assert.equal(other.r, null); assert.equal(other.now.id, other.b); assert.equal(other.now.nick, "");
      db.exec("DELETE FROM versions WHERE id LIKE '%my-note%'"); db.exec("DELETE FROM makers WHERE id='" + kept.id + "'"); db.exec("DELETE FROM counters WHERE k NOT LIKE 'report%'"); await u.evaluate(() => addonRawDelete("maker")); await tab("내 모듈"); await tab("관리"); await press(body, "모듈 공유하기"); }
    const before = mails.length; await type("만든 사람", "나상 제작자"); await press(sheet, "올리기"); assert.equal(mails.length, before, "nothing leaves without consent");
    await press(sheet, "그림 고르기"); await u.evaluate(() => [...document.querySelectorAll(".zae-icon-opt")].find(x => x.textContent === "편지 봉투").click()); await u.screenshot({ path: path.join(out, "my-upload-320.png") }); assert.equal(await u.evaluate(() => { const x = document.querySelector(".zae-sheet-body"); return x.scrollWidth > x.clientWidth; }), false);
    await type("이름", "스토어용 쪽지"); await agree(); await press(sheet, "올리기"); assert.equal(mails.length, before + 1); assert.ok(mails.at(-1).subject.includes("스토어용 쪽지"));
    const [dl] = await Promise.all([u.waitForEvent("download"), press(".zl-sub-modal", "키 저장")]), saved2 = JSON.parse(fs.readFileSync(await dl.path(), "utf8")), maker = await u.evaluate(() => addonRawRead("maker")); assert.equal(saved2.jwk.d, maker.jwk.d); assert.equal(await u.evaluate(async () => JSON.stringify(await (async () => { const m = await readAddonManifest(); return m; })()).includes("jwk")), false);
    const mid = "user." + maker.id + ".my-note"; assert.equal(maker.links["user.my-note"], mid); assert.equal((await u.evaluate(() => addonRawRead("preset.user.my-note"))).name, "내가 만든 쪽지", "the module here is not changed");
    assert.ok(/승인을 기다려요[\s\S]*최대 하루/.test(await text(body)) && !(await card()).tags.length, await text(body));
    const reopen = async () => { await tab("내 모듈"); await u.evaluate(() => { const n = Date.now; Date.now = () => n() + 31e3; setTimeout(() => { Date.now = n; }, 250); }); await tab("관리"); await uw(300); };
    await decide("approve"); await reopen(); assert.ok(/v1\.0\.0 · 다른 사람도 받을 수 있어요[\s\S]*공유한 이름은 스토어용 쪽지/.test(await text(body)) && (await card()).tags.join() === "공유", await text(body)); await u.screenshot({ path: path.join(out, "my-320.png") });
    const inStore = async () => JSON.parse((await (await call(base + "/catalog")).json()).body).modules.find(x => x.id === mid); assert.deepEqual([(await inStore()).icon, (await inStore()).name, (await inStore()).author], ["letter", "스토어용 쪽지", "나상 제작자"]);
    // the next version starts from what the store shows, and gets a higher number by itself
    await press(body, "새 버전 올리기"); assert.deepEqual(await fields(), ["user.my-note", "편지 봉투", "스토어용 쪽지", "가상 설명", "나상 제작자"]); await type("설명", "연락은 a@example.invalid"); await agree(); await press(sheet, "올리기"); assert.ok(await u.evaluate(() => !!document.querySelector(".zl-form")?.checkVisibility()), "a refused upload keeps the form"); assert.equal(mails.length, before + 1);
    await type("설명", "바꾼 설명"); await press(sheet, "올리기"); assert.equal(mails.length, before + 2); assert.ok(/v1\.0\.1[\s\S]*지금은 v1\.0\.0/.test(await text(body)), await text(body));
    await decide("reject"); await reopen(); assert.ok(/거절됐어요[\s\S]*이유: 기타/.test(await text(body)), await text(body)); assert.equal((await inStore()).version, "1.0.0");
    for (const x of await u.evaluate(() => [...document.querySelectorAll(".zl-mine .zae-item, .zae-mgr-body")].map(x => x.scrollWidth > x.clientWidth))) assert.equal(x, false, "no overflow at 320");
    // taking it down asks first
    await press(".zl-mine", "내리기"); await press(".zl-sub-modal", "취소"); assert.ok(await inStore()); await press(".zl-mine", "내리기"); await press(".zl-sub-modal", "내리기"); assert.equal(await inStore(), undefined); assert.ok(/공유를 내렸어요/.test(await text(body))); assert.deepEqual((await card()).tags, []);
    // its link is lost: the next version is not sent from some other module by itself, and loading the key again keeps newer links
    await u.evaluate(async () => { window.__links = (await addonRawRead("maker")).links; const k = await addonRawRead("maker"); await addonRawWrite("maker", { ...k, links: {} }); });
    await tab("내 모듈"); await tab("관리"); await press(".zl-mine", "새 버전 올리기"); assert.equal((await fields())[0], ""); assert.equal((await fields())[2], "스토어용 쪽지"); await agree(); await press(sheet, "올리기"); assert.ok(await u.evaluate(() => !!document.querySelector(".zl-form")), "nothing is sent before a module is chosen"); await press(sheet, "취소");
    await u.evaluate(async () => { const k = await addonRawRead("maker"); await addonRawWrite("maker", { ...k, links: window.__links }); const old = { format: STORE_KEY_FILE, ...k, links: { "user.old": "user.old" }, shown: {} }, input = document.createElement("input"); storeLoadKey({ el: () => input, confirm: async () => true, toast() {}, error(e) { throw Error(e); }, render() {}, ui: {} }); Object.defineProperty(input, "files", { value: [new File([JSON.stringify(old)], "k.json")] }); await input.onchange(); });
    assert.deepEqual(await u.evaluate(async () => { const k = await addonRawRead("maker"); return [k.links["user.my-note"] === window.__links["user.my-note"], k.links["user.old"], Object.keys(k.shown).length > 0]; }), [true, "user.old", true]); await tab("내 모듈"); await tab("관리");
    // deleting it here leaves what was uploaded in the list
    await press(".zl-mine", "더 보기"); await u.evaluate(() => [...document.querySelectorAll(".zl-sub-modal .zl-mrow")].find(x => x.textContent.includes("모듈 삭제")).click()); await uw(300); await press(".zl-sub-modal", "모듈 삭제"); assert.equal(await u.evaluate(() => addonRawRead("preset.user.my-note")), null); assert.deepEqual(await card(), { name: "스토어용 쪽지", tags: [], acts: ["새 버전 올리기"] });
    // the saved key works on another device; a wrong file is refused; the key is not in the backup
    assert.equal(JSON.stringify(await u.evaluate(async k => { const a = await storeMakerOf(k); return [a.id, a.pub]; }, saved2)), JSON.stringify([maker.id, maker.pub])); assert.ok(await u.evaluate(() => storeMakerOf({ jwk: { kty: "EC" } }).then(() => false, () => true)));
    assert.deepEqual(bad, []);
    console.log("zero lab user store ok");
  } finally { await b.close(); globalThis.fetch = real; fs.rmSync(file, { force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
