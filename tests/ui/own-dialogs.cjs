// ZeroBook's own confirm / alert / prompt window: no browser popup is left, deleting a card asks in our window on PC and
// phone widths, and the answer acts on the newest saved state. Needs Playwright + Chromium. Fictional data only.
const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict"), pw = require("playwright");
const root = path.resolve(__dirname, "../.."), read = f => fs.readFileSync(path.join(root, f), "utf8");
for (const f of ["zerobook.user.js", "zerobook-beta.user.js"]) {
  const code = read(f).split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n");
  assert.deepEqual(code.match(/(?<![A-Za-z_$.])(?:(?:window|globalThis)\.)?(?:alert|confirm|prompt)\(/g), null, f + ": browser popup call");
}
(async () => {
  const b = await pw.chromium.launch();
  try {
    for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
      const p = await b.newPage({ viewport: size }), errors = [];
      p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => { errors.push("browser dialog"); d.dismiss(); });
      await p.route("**/*", r => r.request().isNavigationRequest() ? r.fulfill({ contentType: "text/html", body: "<!doctype html><html><head><meta charset=utf-8></head><body></body></html>" }) : r.abort());
      await p.goto("https://zeta-ai.io/ko/rooms/demo");
      await p.evaluate(() => { const m = new Map(); Object.assign(window, { GM_getValue: (k, v) => m.get(k) ?? v, GM_setValue: (k, v) => m.set(k, v), GM_deleteValue: k => m.delete(k), GM_listValues: () => [...m.keys()], GM_xmlhttpRequest: r => { queueMicrotask(() => r.onerror?.({ status: 0 })); return { abort() {} }; } }); });
      const mark = '  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI', src = read("zerobook-beta.user.js"); assert.equal(src.split(mark).length, 2);
      await p.addScriptTag({ content: src.replace(mark, "  window.T={openPanel,refreshPanel,selectArchiveTab,getState,saveState,hostRoomId,visibleCards,zlmConfirm,zlmAlert,zlmPrompt,zlmDelete};\n" + mark) });
      const card = (id, title) => ({ id, type: "event", title, body: title + " 설명", collection: "memory", mode: "auto", keywords: "", rules: {}, updatedAt: 1e12, createdAt: 1e12, importance: 3, sourceRefs: [], people: [], source: "memory-manual" });
      await p.evaluate(async cards => { await T.openPanel(); const d = document.getElementById("zlm-release-notes"); d?.close?.(); d?.remove(); const st = await T.getState(); st.rooms.demo = { ...(st.rooms.demo || {}), cards }; await T.saveState(st, "시험"); await T.refreshPanel(); T.selectArchiveTab("classified"); }, [card("a", "가상 사건"), card("b", "가상 약속")]);
      const live = () => p.evaluate(async () => T.visibleCards((await T.getState()).rooms.demo).map(c => c.id).sort());
      const shown = () => p.locator("#zlm-confirm-card").count(), press = () => p.evaluate(() => { const x = document.querySelector('[data-action="delete-card"][data-card-id="a"]'); x.click(); });
      const gone = () => p.waitForFunction(() => !document.getElementById("zlm-confirm-bg"));
      const ready = () => p.waitForFunction(() => !document.querySelector('[data-action="delete-card"][data-card-id="a"]')?.disabled);

      // delete: cancel, backdrop and Esc keep the card
      await press(); await p.waitForSelector("#zlm-confirm-card");
      const look = await p.evaluate(() => { const q = s => document.querySelector(s), c = q("#zlm-confirm-card").getBoundingClientRect(), ok = q("#zlm-confirm-foot .ok"), r = ok.getBoundingClientRect(); return { inside: c.left >= 0 && c.right <= innerWidth && c.top >= 0 && c.bottom <= innerHeight, w: Math.round(c.width), ok: ok.textContent, bg: getComputedStyle(ok).backgroundColor, focus: document.activeElement.textContent, ring: getComputedStyle(document.activeElement).outlineStyle, top: document.elementFromPoint(r.x + 5, r.y + 5) === ok, role: q("#zlm-confirm-bg").getAttribute("role"), font: getComputedStyle(ok).fontFamily }; });
      assert.match(look.font, /Pretendard/); delete look.font;
      assert.deepEqual(look, { inside: true, w: Math.min(380, size.width - 32), ok: "삭제", bg: "rgb(201, 59, 66)", focus: "취소", ring: "none", top: true, role: "alertdialog" });
      if (process.env.ZLM_SHOT) await p.screenshot({ path: process.env.ZLM_SHOT + "-delete-" + size.width + ".png" });
      await p.keyboard.press("Tab"); assert.deepEqual(await p.evaluate(() => [document.activeElement.textContent, getComputedStyle(document.activeElement).outlineStyle]), ["삭제", "none"], "no focus ring, by the user's choice");
      await p.click("#zlm-confirm-foot button:first-child"); await gone(); await ready(); assert.deepEqual(await live(), ["a", "b"], "cancel keeps it");
      await press(); await p.waitForSelector("#zlm-confirm-card"); await p.mouse.click(3, 3); await gone(); await ready(); assert.deepEqual(await live(), ["a", "b"], "backdrop keeps it");
      await press(); await p.waitForSelector("#zlm-confirm-card"); await p.keyboard.press("Escape"); await gone(); await ready(); assert.deepEqual(await live(), ["a", "b"], "Esc keeps it");
      assert.equal(await p.evaluate(() => document.getElementById("zlm-overlay").hidden), false, "Esc closes only the question");
      // yes: something saved meanwhile is not lost
      await press(); await p.waitForSelector("#zlm-confirm-card");
      await p.evaluate(async c => { const st = await T.getState(); st.rooms.demo.cards.push(c); await T.saveState(st, "뒤에서 저장"); }, card("c", "가상 소식"));
      await p.click("#zlm-confirm-foot .ok"); await gone(); for (let i = 0; i < 50 && (await live()).includes("a"); i++) await p.waitForTimeout(100); assert.deepEqual(await live(), ["b", "c"], "deleted, newer card kept");

      // above another modal window; text is never HTML; a second question answers the first with no
      const over = await p.evaluate(async () => {
        const d = document.createElement("dialog"); d.textContent = "다른 창"; document.body.append(d); d.showModal();
        const first = T.zlmConfirm("첫 질문"), second = T.zlmConfirm("<b>굵게</b>\n둘째 줄"), one = document.querySelectorAll("#zlm-confirm-bg").length, ok = document.querySelector("#zlm-confirm-foot .ok"), r = ok.getBoundingClientRect(), body = document.getElementById("zlm-confirm-body");
        const out = { one, top: document.elementFromPoint(r.x + 5, r.y + 5) === ok, focus: document.activeElement === ok, html: body.children.length, text: body.textContent }; ok.click();
        out.answers = [await first, await second]; d.remove(); return out;
      });
      assert.deepEqual(over, { one: 1, top: true, focus: true, html: 0, text: "<b>굵게</b>\n둘째 줄", answers: [false, true] });
      // alert: one button
      assert.deepEqual(await p.evaluate(async () => { const a = T.zlmAlert("알려 드려요"), n = [...document.querySelectorAll("#zlm-confirm-foot button")].map(x => x.textContent); document.querySelector("#zlm-confirm-foot .ok").click(); return [n, await a]; }), [["확인"], true]);
      // prompt: Enter answers, Esc / cancel are null, an empty text is an answer, Enter inside a Korean syllable is not
      const ask = async act => { await p.evaluate(() => { window.answer = T.zlmPrompt("이름을 적어 주세요.", "가람"); }); await p.waitForSelector("#zlm-confirm-input"); await act(); return p.evaluate(() => window.answer); };
      assert.equal(await p.evaluate(() => { void T.zlmPrompt("크기"); const x = document.getElementById("zlm-confirm-input"); return getComputedStyle(x).fontSize; }), "16px"); if (process.env.ZLM_SHOT) await p.screenshot({ path: process.env.ZLM_SHOT + "-prompt-" + size.width + ".png" });
      assert.equal(await ask(async () => { await p.keyboard.type("나루"); await p.keyboard.press("Enter"); }), "나루"); assert.equal(await ask(() => p.keyboard.press("Enter")), "가람");
      assert.equal(await ask(() => p.keyboard.press("Escape")), null); assert.equal(await ask(() => p.click("#zlm-confirm-foot button:first-child")), null); assert.equal(await ask(async () => { await p.fill("#zlm-confirm-input", ""); await p.click("#zlm-confirm-foot .ok"); }), "");
      assert.equal(await ask(async () => { await p.evaluate(() => document.getElementById("zlm-confirm-input").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true }))); assert.equal(await shown(), 1); await p.keyboard.press("Enter"); }), "가람");
      // the room changed while the question was open
      assert.match(await p.evaluate(async () => { const q = T.zlmDelete("지울까요?").catch(e => e.message); history.pushState({}, "", "/ko/rooms/other"); document.querySelector("#zlm-confirm-foot .ok").click(); const m = await q; history.pushState({}, "", "/ko/rooms/demo"); return m; }), /대화방이 변경/);
      assert.deepEqual(errors, []); await p.close();
    }
    console.log("own dialogs ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
