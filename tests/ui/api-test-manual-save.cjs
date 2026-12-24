// 1.10.88, real clicks in Chromium: the connection test can be cancelled and stops after 20 seconds, a pasted result is
// saved by the second press while confirm() always answers "no" (iOS), and a refused key is not asked about twice.
// Only the network and the re-read of the chat from the server are replaced. Fictional data only.
"use strict";
const fs = require("fs"), pw = require("playwright"), path = require("node:path"), assert = require("node:assert/strict");
const root = path.resolve(__dirname, "../..");
(async () => {
  const b = await pw.chromium.launch();
  try {
    let s = fs.readFileSync(process.env.ZEROBOOK_FILE || path.join(root, "zerobook-beta.user.js"), "utf8").replace(/\r\n/g, "\n");
    const swap = (a, c) => { assert.equal(s.split(a).length, 2, a.slice(0, 60)); s = s.replace(a, () => c); };
    swap('  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI', '  window.testBook={openPanel,selectArchiveTab,emptyState,normalizeRoom,getState,saveState,getSettings,set,get,STORE,archiveTurns,isOoc,narrativeManualManifest,notePromptContext,noteVersion,loadModelMeta,errorDetails,diagMetrics:()=>diagMetrics};\n  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI');
    swap('.length});const {room}=await reconcileArchive(id,true),job=room.initialBuild;', '.length});const room=(await getState()).rooms[id],job=room.initialBuild;await new Promise(r=>setTimeout(r,300));');
    const p = await b.newPage(); await p.clock.install();
    await p.route("**/*", r => r.request().isNavigationRequest() ? r.fulfill({ contentType: "text/html", body: "<!doctype html><html><head><meta charset=utf-8></head><body></body></html>" }) : r.abort());
    await p.goto("https://zeta-ai.io/ko/rooms/demo");
    await p.evaluate(() => {
      const m = new Map(); window.__calls = []; window.__mode = "hang"; window.__confirms = 0; window.confirm = () => { window.__confirms++; return false; };
      Object.assign(window, { GM_getValue: (k, v) => m.get(k) ?? v, GM_setValue: (k, v) => m.set(k, v), GM_deleteValue: k => m.delete(k), GM_listValues: () => [...m.keys()],
        GM_xmlhttpRequest: r => {
          if (!/generativelanguage/.test(r.url)) { queueMicrotask(() => r.onerror?.({ status: 0 })); return { abort() {} }; }
          const meta = !/generateContent/.test(r.url); window.__calls.push({ meta, timeout: r.timeout });
          if (!meta && window.__mode === "hang") return { abort() { window.__aborted = true; } };
          queueMicrotask(() => window.__mode === "ok" ? r.onload({ status: 200, responseHeaders: "", responseText: JSON.stringify(meta ? { inputTokenLimit: 1000000, outputTokenLimit: 60000 } : { candidates: [{ finishReason: "STOP", content: { parts: [{ text: "OK" }] } }] }) })
            : r.onload({ status: 400, responseHeaders: "", responseText: JSON.stringify({ error: { status: "INVALID_ARGUMENT", message: "API key not valid. Please pass a valid API key." } }) }));
          return { abort() {} };
        } });
    });
    await p.addScriptTag({ content: s });
    const run = (fn, a) => p.evaluate(fn, a), tick = async ms => { await p.clock.runFor(ms); await run(() => Promise.resolve()); };
    const wait = async (fn, why) => { for (let i = 0; i < 200; i++) { if (await run(fn)) return; await tick(100); } assert.fail(why + " · " + await run(() => document.getElementById("zlm-status")?.textContent)); };
    const packet = await run(async () => {
      const T = window.testBook, rows = [];
      for (let i = 0; i < 4; i++) rows.push({ id: "u" + i, role: "user", text: "질문 " + i, hash: "hu" + i }, { id: "a" + i, role: "assistant", text: "답변 " + i, hash: "ha" + i });
      const st = T.emptyState("test"); st.revision = (await T.getState()).revision || 0;
      const turns = T.archiveTurns(rows), base = "가람은 길을 나섰다.", room = T.normalizeRoom({ fullImport: { completedAt: 1 }, archiveLedger: { verifiedAt: 1, fullAt: 1, rows }, narrative: { text: base, refs: turns.slice(0, 2).map(t => t.ref), updatedAt: 5 } }, "demo");
      const refs = turns.slice(2).map(t => t.ref), context = T.notePromptContext(room.cards, turns.slice(2)), manifest = T.narrativeManualManifest("job", 1, 1, refs, base, 6000, "continue", context);
      room.archiveDraft = { format: "narrative-manual", memoryVersion: T.noteVersion(room.cards), memoryIds: [], manifest, refs, baseText: base, baseRefs: room.narrative.refs, baseVersion: 5, max: 6000, createdAt: 7, stale: false, raw: "" };
      st.rooms.demo = room; await T.saveState(st, "시험");
      const cfg = await T.getSettings(); await T.set(T.STORE.settings, { ...cfg, apiProvider: "gemini", apiModels: { ...cfg.apiModels, gemini: "gemini-3-flash" } }); await T.set(T.STORE.secrets, { geminiKey: "fake-key-one" });
      await T.openPanel(); document.querySelectorAll("dialog[open]").forEach(d => d.close());
      const note = t => ({ id: "", type: "event", title: t, body: t + "이 있었다.", date: "", keywords: "", source: [1] });
      return JSON.stringify({ ...manifest, summary: base + " 나루를 만났다.", segment: "나루를 만났다.", cards: [], updates: [note("첫 만남"), note("둘째 일")] });
    });
    await tick(3000);
    const btn = sel => run(q => { const x = document.querySelector(q); return { text: x.textContent, off: x.disabled }; }, sel), click = sel => run(q => document.querySelector(q).click(), sel), status = () => run(() => document.getElementById("zlm-status").textContent);

    // (1) cancel, then the 20 second limit, then success
    await wait(() => !document.getElementById("zlm-api-test").disabled, "ready");
    await run(() => { window.__calls = []; }); await click("#zlm-api-test"); await wait(() => window.__calls.some(c => !c.meta), "test request sent");
    assert.deepEqual(await btn("#zlm-api-test"), { text: "시험 취소", off: false });
    assert.equal(await run(() => window.__calls.find(c => !c.meta).timeout), 20000);
    const errors = await run(() => window.testBook.diagMetrics().apiErrors || 0);
    // Zeta itself is unreachable here, so the chat reader may report its own failure on the same line right after: keep every line shown.
    await run(() => { const n = document.getElementById("zlm-status"); window.__said = []; new MutationObserver(() => window.__said.push(n.textContent)).observe(n, { childList: true, subtree: true, characterData: true }); });
    await click("#zlm-api-test"); await wait(() => document.getElementById("zlm-api-test").textContent === "연결 시험", "cancel releases the button");
    assert.match((await run(() => window.__said)).join("\n"), /연결 시험을 취소했습니다/); assert.equal(await run(() => window.__aborted), true);
    assert.equal(await run(() => window.testBook.diagMetrics().apiErrors || 0), errors, "a cancel is not an API error");
    await click("#zlm-api-test"); await wait(() => window.__calls.filter(c => !c.meta).length === 2, "not locked: a second test starts");
    await tick(19000); assert.equal((await btn("#zlm-api-test")).text, "시험 취소"); await tick(2500);
    await wait(() => document.getElementById("zlm-api-test").textContent === "연결 시험", "20 second limit"); assert.match(await status(), /20초 안에 답이/);

    // (3) + (4) a refused key: right words, one model lookup only, even after a reload of the memory copy; test success clears it
    await run(() => { window.__mode = "bad"; window.__calls = []; });
    const metaCalls = () => run(() => window.__calls.filter(c => c.meta).length), ask = () => run(async () => { await window.testBook.loadModelMeta("gemini/gemini-3-flash"); });
    const before = await run(() => window.testBook.diagMetrics().apiErrors || 0);
    await run(async () => { const k = "zetaMemory.v2.modelMeta2"; await window.testBook.set(k, {}); });
    await run(async () => { const T = window.testBook; await T.set(T.STORE.secrets, { geminiKey: "fake-key-two" }); });
    await ask(); const first = await metaCalls(); assert.equal(first, 1); assert.equal(await run(() => window.__calls[0].timeout), 10000);
    await tick(3600000); await ask(); await ask(); assert.equal(await metaCalls(), 1, "same wrong key is not asked again");
    assert.equal(await run(() => window.testBook.diagMetrics().apiErrors || 0), before, "not counted as the user's API error");
    assert.ok(!JSON.stringify(await run(() => window.testBook.get("zetaMemory.v2.modelMeta2", {}))).includes("fake-key"), "no part of the key is stored");
    await click("#zlm-api-test"); await wait(() => /API 키가 올바르지/.test(document.getElementById("zlm-status").textContent), "wrong key message");
    assert.match(await status(), /설정에서 API 연결·키·모델을 확인하세요/); assert.doesNotMatch(await status(), /모델 ID와 요청 형식/);
    await wait(() => document.getElementById("zlm-api-test").textContent === "연결 시험", "released");
    for (const e of [null, { zlmReason: "api-auth-or-key" }]) assert.deepEqual(await run(e => { const d = window.testBook.errorDetails("Gemini API HTTP 400 · API 키가 올바르지 않아요. 키를 다시 복사해 저장하세요", e && Object.assign(Error("Gemini API HTTP 400"), e)); return [d.code, d.reason, d.help]; }, e), ["api-auth-or-key", "API 인증 또는 권한 오류", "설정에서 API 연결·키·모델을 확인하세요."]);
    assert.equal(await run(() => window.testBook.errorDetails("Gemini API HTTP 400 · 요청 설정 확인").code), "http-400");
    await run(async () => { const T = window.testBook; await T.set(T.STORE.secrets, { geminiKey: "fake-key-three" }); }); await ask(); assert.equal(await metaCalls(), 2, "another key is asked at once");
    await run(() => { window.__mode = "ok"; }); await click("#zlm-api-test"); await wait(() => /성공/.test(document.getElementById("zlm-status").textContent), "success");
    await wait(() => document.getElementById("zlm-api-test").textContent === "연결 시험", "released"); await ask(); assert.equal(await metaCalls(), 3, "a passed test lets it ask again");

    // (2) pasted result: compare, relabel, reset on edit, save without confirm()
    const S = '[data-action="save-text-build"]', cards = () => run(async () => (await window.testBook.getState()).rooms.demo.cards.map(c => c.title));
    const paste = t => run(v => { const x = document.getElementById("zlm-text-summary"); x.value = v; x.dispatchEvent(new Event("input", { bubbles: true })); }, t);
    await run(() => window.testBook.selectArchiveTab("overview")); await paste(packet); await click(S); await wait(() => document.querySelector('[data-action="save-text-build"]').textContent === "선택 항목 저장 확정", "compared");
    assert.deepEqual(await cards(), []);
    await paste(packet + " "); assert.equal((await btn(S)).text, "검증 및 저장", "an edit asks for a new comparison");
    await wait(() => !document.querySelector('[data-action="save-text-build"]').disabled, "free"); await click(S); await wait(() => document.querySelector('[data-action="save-text-build"]').textContent === "선택 항목 저장 확정", "compared again");
    await run(() => { document.querySelectorAll('[data-review-kind="note"]')[1].checked = false; }); await wait(() => !document.querySelector('[data-action="save-text-build"]').disabled, "free"); await click(S);
    await wait(() => /서사 요약 저장 완료/.test(document.getElementById("zlm-status").textContent), "saved");
    assert.deepEqual(await cards(), ["첫 만남"], "only the chosen item"); assert.equal((await btn(S)).text, "검증 및 저장"); assert.equal(await run(() => window.__confirms), 0, "confirm() was never needed");
    console.log("connection test cancel/limit, manual save, key errors and model lookups ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e.message.slice(0, 900)); process.exitCode = 1; });
