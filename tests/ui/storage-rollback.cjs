"use strict";
// The script manager goes back to older data (reported on Android). The newer copy in IndexedDB must be noticed, offered again and never replaced silently. Made-up data only.
const fs = require("fs"), path = require("path"), assert = require("node:assert/strict"), { chromium } = require("playwright");
const src = fs.readFileSync(process.env.SRC || path.resolve(__dirname, "../../zerobook.user.js"), "utf8");
const HOOK = '  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI';
const code = src.replace(HOOK, () => "  window.tb={getState,saveState,switchArchiveStorage,storageBackend,openPanel,vaultRead,openVault,resetToLegacyStorage,storageLoss,storageMark,STORAGE_MARK,getSettings,mergeRoomBackup,addonRawRead,addonRawWrite};" + HOOK.trimStart());
(async () => {
  const b = await chromium.launch(); try {
    const scenario = async fn => {
      const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), errors = []; let gm = {};
      await ctx.route("**/*", r => r.request().isNavigationRequest() ? r.fulfill({ contentType: "text/html", body: "<!doctype html><meta charset=utf-8><body></body>" }) : r.abort());
      // answer: what the player presses in each question, in order. Returns the questions asked.
      const run = async (f, arg, answers = []) => {
        const p = await ctx.newPage(); p.on("pageerror", e => errors.push(String(e))); await p.goto("https://zeta-ai.io/ko/rooms/room-a");
        await p.evaluate(gm => { const m = new Map(Object.entries(gm)); window.__gm = m; Object.assign(window, { GM_getValue: (k, v) => m.has(k) ? JSON.parse(m.get(k)) : v, GM_setValue: (k, v) => { m.set(k, JSON.stringify(v)); }, GM_deleteValue: k => { m.delete(k); }, GM_listValues: () => [...m.keys()], GM_xmlhttpRequest: r => { queueMicrotask(() => r.onerror?.({ status: 0 })); return { abort() {} }; } }); }, gm);
        await p.addScriptTag({ content: code }); await p.waitForFunction(() => window.tb); await p.waitForTimeout(400);
        await p.evaluate(answers => { window.asked = []; setInterval(() => { const box = document.getElementById("zlm-confirm-bg"); if (!box || box.dataset.done) return; box.dataset.done = 1; asked.push(box.innerText); const bs = [...box.querySelectorAll("button")], yes = answers.length ? answers.shift() : true; (yes ? bs.at(-1) : bs[0]).click(); }, 30); }, answers);
        const out = await p.evaluate(f, arg), asked = await p.evaluate(() => window.asked); gm = await p.evaluate(() => Object.fromEntries(window.__gm)); await p.close(); return { out, asked };
      };
      const write = text => run(async text => { const s = await tb.getState(); s.rooms["room-a"] = { ...(s.rooms["room-a"] || {}), roomId: "room-a", narrative: { text, refs: ["t0"], updatedAt: 1 } }; await tb.saveState(s, "가상"); }, text);
      const look = () => run(async () => { await tb.openPanel(); await new Promise(r => setTimeout(r, 2400)); const w = document.getElementById("zlm-panel-warnings"); return { text: (await tb.getState()).rooms["room-a"]?.narrative?.text, backend: await tb.storageBackend(), warn: w.hidden ? "" : w.textContent }; });
      const toIdb = answers => run(async () => { try { await tb.switchArchiveStorage("idb"); return "ok"; } catch (e) { return e.message; } }, null, answers);
      await fn({ run, write, look, toIdb, copy: () => ({ ...gm }), rollback: old => { gm = { ...old }; } });
      assert.deepEqual(errors, []); await ctx.close();
    };
    const KEY = "zetaMemory.v2.storageKey", keptAside = () => tb.openVault().then(db => new Promise(r => { const q = db.transaction("vault").objectStore("vault").get("state-before"); q.onsuccess = () => r(q.result ? q.result.revision : null); }));
    const dropKey = () => tb.openVault().then(db => new Promise(r => { const tx = db.transaction("vault", "readwrite"); tx.objectStore("vault").delete("key"); tx.oncomplete = () => r(); }));
    const browserKey = () => tb.openVault().then(db => new Promise(r => { const q = db.transaction("vault").objectStore("vault").get("key"); q.onsuccess = async () => r({ type: q.result?.type, extractable: q.result?.extractable, exported: await crypto.subtle.exportKey("raw", q.result).then(() => true, () => false) }); }));
    await Promise.all([
      // The choice of storage is lost, the key is still there: the newer copy comes back.
      scenario(async t => {
        await t.write("예전"); let old = t.copy(); await t.toIdb(); old = { ...old, [KEY]: t.copy()[KEY] };
        await t.write("새 기억"); assert.deepEqual((await t.look()).out, { text: "새 기억", backend: "idb", warn: "" });
        // 1.11.16: goes on by itself, as often as it happens, and says so once.
        for (let i = 0; i < 3; i++) { t.rollback(old); const x = await t.look(); assert.deepEqual(x.out, { text: i ? "이어서" + (i - 1) : "새 기억", backend: "idb", warn: "" }); assert.deepEqual(x.asked, []); await t.write("이어서" + i); }
        t.rollback(old); assert.match((await t.run(async () => { await tb.openPanel(); await new Promise(r => setTimeout(r, 1200)); return document.getElementById("zlm-overlay").innerText; })).out, /최신 기억으로 다시 이었어요/);
        assert.equal(JSON.parse(t.copy()["zetaMemory.v2.state"]).rooms["room-a"].narrative.text, "예전", "the script manager's copy is left as it was");
      }),
      // Marked by an older version only, or with newer data in the script manager: still asked, never decided alone.
      scenario(async t => {
        await t.write("예전"); let old = t.copy(); await t.toIdb(); old = { ...old, [KEY]: t.copy()[KEY] }; await t.write("새 기억"); await t.run(() => { localStorage.removeItem(tb.STORAGE_MARK); }); t.rollback(old); let x = (await t.look()).out; assert.equal(x.text, "예전"); assert.match(x.warn, /저장소 설정이 풀려서/);
        const r = await t.toIdb(); assert.equal(r.out, "ok"); assert.match(r.asked.join(), /남아 있어요/); assert.deepEqual((await t.look()).out, { text: "새 기억", backend: "idb", warn: "" });
      }),
      scenario(async t => {
        await t.write("예전"); await t.toIdb(); await t.write("새 기억"); const gm = t.copy(), s = JSON.parse(gm["zetaMemory.v2.state"]); s.revision = 99; delete gm["zetaMemory.v2.storageBackend"];
        t.rollback({ ...gm, "zetaMemory.v2.state": JSON.stringify(s) }); const x = (await t.look()).out; assert.equal(x.backend, "gm"); assert.match(x.warn, /저장소 설정이 풀려서/);
      }),
      // The script manager lost the key as well: the browser's own copy opens the memories, also for data written before that copy existed.
      scenario(async t => {
        await t.write("예전"); const old = t.copy(); await t.toIdb(); await t.run(dropKey); await t.write("새 기억");
        assert.deepEqual((await t.run(browserKey)).out, { type: "secret", extractable: false, exported: false });
        t.rollback(old); assert.equal(t.copy()[KEY], undefined); assert.deepEqual((await t.look()).out, { text: "새 기억", backend: "idb", warn: "" });
        await t.write("이어서"); assert.equal((await t.look()).out.text, "이어서", "goes on without the manager's key");
      }),
      // A different key in the manager does not get in the way, and a player who never used IndexedDB has no key here.
      scenario(async t => {
        await t.write("하나"); assert.equal((await t.run(async () => (await indexedDB.databases()).length)).out, 0);
        await t.toIdb(); await t.write("둘"); t.rollback({ ...t.copy(), [KEY]: JSON.stringify(btoa("x".repeat(32))) }); assert.equal((await t.look()).out.text, "둘"); await t.write("셋"); assert.equal((await t.look()).out.text, "셋");
      }),
      // Both copies are gone: cannot be opened, but is kept, and the player can go on.
      scenario(async t => {
        await t.write("예전"); const old = t.copy(); await t.toIdb(); await t.write("새 기억"); await t.run(dropKey); t.rollback(old);
        assert.match((await t.look()).out.warn, /저장소 설정이 풀려서/);
        const no = await t.toIdb([true, false]); assert.match(no.asked.join(), /열쇠가 없어져서/); assert.equal((await t.look()).out.backend, "gm"); assert.equal((await t.run(keptAside)).out, null);
        await t.toIdb(); assert.deepEqual((await t.look()).out, { text: "예전", backend: "idb", warn: "" }); assert.ok((await t.run(keptAside)).out > 0, "the unreadable copy is kept");
      }),
      // No IndexedDB at all: only say that it went back.
      scenario(async t => { await t.write("하나"); const old = t.copy(); assert.equal((await t.look()).out.warn, ""); await t.write("둘"); await t.write("셋"); t.rollback(old); assert.match((await t.look()).out.warn, /예전으로 돌아갔어요/); }),
      // Going back to GM on purpose says nothing, and moving again asks before replacing the other copy.
      scenario(async t => {
        await t.write("하나"); await t.toIdb(); await t.write("둘"); await t.run(() => tb.resetToLegacyStorage()); assert.deepEqual((await t.look()).out, { text: "하나", backend: "gm", warn: "" });
        for (let i = 0; i < 5; i++) await t.write("셋"); const r = await t.toIdb(); assert.match(r.asked.join(), /따로 남겨 두고/); assert.deepEqual((await t.look()).out, { text: "셋", backend: "idb", warn: "" }); assert.ok((await t.run(keptAside)).out > 0);
      }),
      // Declining the other copy must not end there: the next question offers to go on with what is shown.
      scenario(async t => {
        await t.write("하나"); await t.toIdb(); for (let i = 0; i < 4; i++) await t.write("둘"); await t.run(() => tb.resetToLegacyStorage());
        const stop = await t.toIdb([true, false, false]); assert.equal(stop.asked.length, 3); assert.equal((await t.look()).out.backend, "gm"); assert.equal((await t.run(keptAside)).out, null, "nothing is touched when both are declined");
        const r = await t.toIdb([true, false, true]); assert.match(r.asked[2], /지금 보이는 기억으로 바꿀까요/); assert.deepEqual((await t.look()).out, { text: "하나", backend: "idb", warn: "" }); assert.ok((await t.run(keptAside)).out > 0);
      }),
      // Choosing to stay with GM ends the message for good.
      scenario(async t => {
        await t.write("예전"); const old = t.copy(); await t.toIdb(); await t.write("새 기억"); await t.run(() => { localStorage.removeItem(tb.STORAGE_MARK); }); t.rollback(old); assert.match((await t.look()).out.warn, /GM 저장소 전환/);
        await t.run(() => tb.switchArchiveStorage("gm")); assert.equal((await t.look()).out.warn, ""); await t.write("계속"); assert.deepEqual((await t.look()).out, { text: "계속", backend: "gm", warn: "" });
        // Leaving IndexedDB on purpose is kept as well.
        await t.toIdb([true, false, true]); await t.write("넷"); await t.run(() => tb.switchArchiveStorage("gm")); assert.deepEqual((await t.look()).out, { text: "넷", backend: "gm", warn: "" });
      }),
      // 1.11.57: the switch notices a memory saved while the add-ons are being moved, and what is in GM goes only after the switch is saved.
      scenario(async t => {
        const at = () => ({ backend: (window.__gm.get("zetaMemory.v2.storageBackend") || '"gm"'), maker: window.__gm.has("zetaMemory.v2.addon.maker") });
        await t.write("하나"); await t.run(() => tb.addonRawWrite("maker", { id: "가상 키" }));
        let r = await t.run(async () => { const g = window.__gm, real = g.get.bind(g); let once = true; g.get = k => { if (once && k.endsWith("addon.maker")) { once = false; const s = JSON.parse(real("zetaMemory.v2.state")); s.revision++; s.rooms["room-a"].narrative.text = "그사이 저장"; g.set("zetaMemory.v2.state", JSON.stringify(s)); } return real(k); }; try { await tb.switchArchiveStorage("idb"); return "ok"; } catch (e) { return e.message; } });
        assert.match(r.out, /바뀌어 멈췄어요/); assert.deepEqual((await t.run(at)).out, { backend: '"gm"', maker: true }); assert.equal((await t.look()).out.text, "그사이 저장");
        r = await t.run(async () => { const g = window.__gm, real = g.set.bind(g); g.set = (k, v) => k.endsWith("storageBackend") ? g : real(k, v); try { await tb.switchArchiveStorage("idb"); return "ok"; } catch (e) { return e.message; } });
        assert.match(r.out, /저장소를 바꾸지 못했어요/); assert.deepEqual((await t.run(at)).out, { backend: '"gm"', maker: true });
        // the maker key alone, with no module and no record, is taken along
        assert.equal((await t.toIdb()).out, "ok"); r = await t.run(async () => ({ backend: await tb.storageBackend(), maker: (await tb.addonRawRead("maker"))?.id, left: window.__gm.has("zetaMemory.v2.addon.maker") })); assert.deepEqual(r.out, { backend: "idb", maker: "가상 키", left: false });
      }),
      // Another tab saved between the two reads: not a loss. Putting back an older room backup: not a loss either.
      scenario(async t => {
        await t.write("하나"); await t.write("둘");
        assert.equal((await t.run(async () => { const old = await tb.getState(), s = await tb.getState(); await tb.saveState(s, "가상"); return tb.storageLoss(old); })).out, "");
        await t.run(async () => { const old = JSON.parse(JSON.stringify(await tb.getState())); old.revision = 1; for (let i = 0; i < 5; i++) await tb.saveState(await tb.getState(), "가상"); const now = await tb.getState(); await tb.saveState(tb.mergeRoomBackup(now, old, "room-a"), "백업 복원"); });
        assert.equal((await t.look()).out.warn, "");
      }),
    ]);
    console.log("storage rollback ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
