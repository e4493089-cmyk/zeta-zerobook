// Zero Lab saves (1.11.60): a paid answer survives a failed save and only the save is repeated, a record that could not be
// listed for the backup is said and retried, a backup with holes never replaces anything unasked, two partners with the same
// ids keep their own memories, and "everyone" stays chosen only in its own room. Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
(async () => {
  const b = await pw.chromium.launch(), errors = [];
  const open = async () => {
    const p = await b.newPage({ viewport: { width: 900, height: 840 } }); p.on("pageerror", e => errors.push(String(e)));
    await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
    await p.evaluate(async () => {
      await H.boot(); await H.installAll(); H.connected = true; H.asked ||= 0;
      window.w = ms => new Promise(r => setTimeout(r, ms)); window.failing = null;
      const set = H.store.set.bind(H.store); H.store.set = (k, v) => { if (failing?.(k)) throw Error("가상 저장 실패"); return set(k, v); };
      window.arc = () => document.querySelector(".arcana-frame").shadowRoot;
      window.retry = async () => { const x = [...document.querySelectorAll("#zlm-notify button")].filter(b => /다시/.test(b.textContent)).at(-1); if (!x) throw Error("no retry button: " + document.querySelector("#zlm-notify")?.textContent); x.click(); await w(400); };
      window.notice = () => document.querySelector("#zlm-notify")?.textContent || "";
    });
    return p;
  };
  const K = "app.room-A.official.couple-tarot.tarot";
  try {
    const tarot = async () => {
      const p = await open();
      const r = await p.evaluate(async K => {
        const o = {}, saved = async () => { const v = await addonRawRead(K); return [v?.archive?.length || 0, Object.values(v?.sessions || {}).reduce((n, s) => n + (s.used || 0), 0)]; };
        ANSWERS["official.couple-tarot"] = { toJSON: () => /consult|reader/.test(H.user) && !/"position"/.test(H.user) ? { reply: "가상 상담 답" } : { cards: Array(H.user.split("\"position\"").length - 1).fill({ answer: "가상 답변" }) } };
        await H.open("official.couple-tarot"); await w(500);
        failing = k => k.endsWith(K); let n = H.asked;
        arc().querySelector("#question-form").requestSubmit(); await w(900);
        o.first = [H.asked - n, await saved(), /AI에는 다시 묻지 않아요/.test(notice()), arc().querySelectorAll(".breakdown-label").length];
        arc().querySelector("#question-form").requestSubmit(); await w(900); o.again = [H.asked - n, await saved()];
        failing = null; arc().querySelector("#question-form").requestSubmit(); await w(600); o.kept = [H.asked - n, await saved(), arc().querySelectorAll(".breakdown-label").length];
        arc().querySelector("#question-form").requestSubmit(); await w(900); o.next = [H.asked - n, await saved()];
        // consultation
        arc().querySelectorAll(".nav-btn")[1].click(); await w(200); arc().querySelector(".reader-card-actions button").click(); await w(400);
        const input = () => arc().querySelector("#chat-input"), send = async t => { const i = input(); i.value = t; i.dispatchEvent(new Event("input", { bubbles: true })); i.closest("form").requestSubmit(); await w(700); return input(); };
        n = H.asked; failing = k => k.endsWith(K); const after = await send("가상 상담 질문"); o.consult = [H.asked - n, (await saved())[1], after.value];
        await send("둘째 질문"); o.blocked = H.asked - n;
        failing = null; await retry(); o.consultKept = [H.asked - n, (await saved())[1]];
        // the list for the backup
        const cfg = await addonRawRead("room.room-A"); cfg.appKeys = []; await addonRawWrite("room.room-A", cfg); failing = k => k.endsWith("room.room-A");
        await H.open("official.couple-tarot"); await w(500); o.listTold = /백업에 들어갈 목록/.test(notice()); failing = null; await retry(); o.listed = (await addonRawRead("room.room-A")).appKeys;
        return o;
      }, K);
      assert.deepEqual(r.first, [1, [0, 0], true, 1], "answer on screen, not stored, and said"); assert.deepEqual(r.again, [1, [0, 0]], "no second request while the first answer is unsaved");
      assert.deepEqual(r.kept, [1, [1, 0], 1], "only the save is repeated"); assert.deepEqual(r.next, [2, [2, 0]], "then a new reading");
      assert.deepEqual(r.consult, [1, 0, ""], "the question is not put back once it was answered"); assert.equal(r.blocked, 1, "no new request on top of an unsaved answer"); assert.deepEqual(r.consultKept, [1, 1]);
      assert.equal(r.listTold, true); assert.deepEqual(r.listed, [K]);
    };
    const backup = async () => {
      const p = await open();
      const r = await p.evaluate(async () => {
        const o = {}, app = "app.room-A.official.love-it.x", put = (r, c) => mutateAddon(null, async tx => { await tx.stageWrite("room." + r, c); tx.manifest.rooms[r] = { bytes: 10 }; });
        await addonRawWrite("record.room-A.user.s.r1", { output: "가상" }); await addonRawWrite(app, { qa: [] });
        await put("room-A", { genre: "common", records: [{ id: "r1", presetId: "user.s" }, { id: "r2", presetId: "user.s" }], appKeys: [app, app + "2"] });
        let file; const pickClick = async text => [...document.querySelectorAll(".zae-mgr button")].find(x => x.textContent === text).click();
        await addonEngineInst.openModal(); document.querySelector(".zae-mgr-tabs [data-tab=data]").click(); await w(300);
        const oc = URL.createObjectURL; URL.createObjectURL = x => { file = x; return oc.call(URL, x); }; await pickClick("전체 백업 내보내기"); await w(400);
        const whole = JSON.parse(await file.text()); o.whole = [whole.missing, whole.rooms["room-A"].cfg.records.length, whole.rooms["room-A"].cfg.appKeys.length];
        const load = async (raw, yes) => { const c = HTMLInputElement.prototype.click; let inp; HTMLInputElement.prototype.click = function () { inp = this; }; await pickClick("전체 백업 불러오기"); HTMLInputElement.prototype.click = c; const dt = new DataTransfer(); dt.items.add(new File([JSON.stringify(raw)], "b.json")); inp.files = dt.files; inp.onchange(); await w(300); const asked = []; for (const a of yes) { const bg = document.querySelector(".zl-sub-bg:not([hidden])"); if (!bg) break; asked.push(bg.textContent); [...bg.querySelectorAll("button")].find(x => a ? /그래도 계속|교체/.test(x.textContent) : x.textContent === "취소").click(); await w(400); } return asked; };
        const holed = clone(whole); holed.rooms["room-A"].records = {}; delete holed.missing;
        o.no = (await load(holed, [false])).map(x => x.includes("내용이 빠진 백업") && x.includes("1개")); o.still = await addonRawRead("record.room-A.user.s.r1");
        o.yes = (await load(holed, [true, true])).length; o.replaced = await addonRawRead("record.room-A.user.s.r1");
        o.plain = (await load(whole, [true])).map(x => x.includes("내용이 빠진 백업")); o.back = await addonRawRead("record.room-A.user.s.r1");
        return o;
      });
      assert.deepEqual(r.whole, [2, 1, 1], "a file made here has no holes and says what it lacks"); assert.deepEqual(r.no, [true]); assert.deepEqual(r.still, { output: "가상" }, "nothing is touched before the answer");
      assert.equal(r.yes, 2, "asked twice"); assert.equal(r.replaced, null); assert.deepEqual(r.plain, [false]); assert.deepEqual(r.back, { output: "가상" });
    };
    const love = async () => {
      const p = await open();
      const r = await p.evaluate(async () => {
        const o = {}, k = n => "app.room-A.official.love-it." + encodeURIComponent(n), qa = [{ id: "q1", num: 1, date: "2026-12-24", category: "일상", question: "가상 질문", mode: "direct", userAnswer: "내 답", guessAnswer: "", charAnswer: "상대 답", revealed: true, comments: [], createdAt: 1 }];
        const rec = n => ({ v: 1, profile: { charName: n, userName: "나" }, gen: { categories: ["일상"] }, picked: true, qa: clone(qa), diary: [] });
        await addonRawWrite(k("가상 A"), rec("가상 A")); await addonRawWrite(k("가상 B"), rec("가상 B"));
        const cfg = pick => mutateAddon(null, async tx => { await tx.stageWrite("room.room-A", { genre: "common", records: [], appKeys: [k("가상 A"), k("가상 B")], lovePick: k(pick) }); tx.manifest.rooms["room-A"] = { bytes: 10 }; });
        const root = () => document.querySelector(".loveit-shell>div").shadowRoot, mem = async () => ((await addonRawRead("memory.room-A"))?.items || []).map(x => x.loveKey ? decodeURIComponent(x.loveKey.split(".").at(-1)) : "old").sort();
        const on = () => root().querySelector("#qna-mem-toggle").getAttribute("aria-checked"), tap = async s => { root().querySelector(s).click(); await w(300); };
        const yes = async () => { const bg = document.querySelector(".zl-sub-bg:not([hidden])"); [...bg.querySelectorAll("button")].find(x => /비우기|교체/.test(x.textContent)).click(); await w(500); };
        await cfg("가상 A"); await H.open("official.love-it"); await w(400); await tap("#qna-mem-toggle"); o.a = [on(), await mem()];
        await cfg("가상 B"); await H.open("official.love-it"); await w(400); o.b0 = on(); await tap("#qna-mem-toggle"); o.b = [on(), await mem()];
        await tap("#open-settings"); await tap("#reset-generated"); await yes(); o.reset = [await mem(), (await addonRawRead(k("가상 A"))).qa.length, (await addonRawRead(k("가상 B"))).qa.length];
        // an older memory without the partner: both have the id, so it is left alone
        await addonRawWrite(k("가상 B"), rec("가상 B")); const m = await addonRawRead("memory.room-A"); delete m.items[0].loveKey; await addonRawWrite("memory.room-A", m);
        await H.open("official.love-it"); await w(400); await tap("#open-settings"); await tap("#reset-generated"); await yes(); o.old = await mem();
        // the same backup read for a second partner gets new ids
        const input = root().querySelector("#input-import-json"), dt = new DataTransfer(); dt.items.add(new File([JSON.stringify(rec("가상 A"))], "l.json")); input.files = dt.files; input.dispatchEvent(new Event("change")); await w(400); await yes();
        const got = await addonRawRead(k("가상 B")); o.ids = [got.qa.length, got.qa[0]?.id === "q1", (await addonRawRead(k("가상 A"))).qa[0].id];
        return o;
      });
      assert.deepEqual(r.a, ["true", ["가상 A"]]); assert.equal(r.b0, "false", "the other partner's switch is not shown as on"); assert.deepEqual(r.b, ["true", ["가상 A", "가상 B"]]);
      assert.deepEqual(r.reset, [["가상 A"], 1, 0], "only this partner's memory goes"); assert.deepEqual(r.old, ["old"]); assert.deepEqual(r.ids, [1, false, "q1"]);
    };
    const everyone = async () => {
      const p = await open();
      const r = await p.evaluate(async () => {
        const o = {}, base = { ...JSON.parse(ADDON_AI_GUIDE.match(/```json\n([\s\S]*?)\n```/)[1]), id: "user.all", name: "가상 전체", state: {}, references: [], targets: { modes: ["one", "all"], default: "one" }, prompt: { system: "user.all", user: "가상 대상에게 쪽지", language: "ko" }, output: { mode: "json", schema: { line: { type: "text", max: 40 } } }, template: { main: "<p>{{data.line}}</p>" } };
        await addonEngineInst.openModal(); await w(400); const press = t => { const e = [...document.querySelectorAll("button")].filter(e => e.offsetParent).findLast(x => x.textContent.trim().startsWith(t)); if (!e) throw Error("no button " + t); e.click(); };
        press("+ 가져오기"); await w(200); document.querySelector(".zae-sheet textarea").value = JSON.stringify(base); press("검증 후 설치"); await w(500); if (!await addonRawRead("preset.user.all")) return { refused: document.body.innerText.slice(-600) };
        ANSWERS["user.all"] = { line: "가상 결과" };
        const sheet = async () => { await H.open("user.all"); await w(300); [...document.querySelectorAll(".zae-viewer .zae-vdock .zae-btn")].find(x => x.classList.contains("primary")).click(); await w(200); return document.querySelector(".zae-sheet select"); };
        const go = async () => { press("생성"); await w(500); const c = (await addonRawRead("room.room-A")).records[0]; return (await addonRawRead("record.room-A.user.all." + c.id)).targets; };
        let s = await sheet(); if (!s) return { none: document.querySelector(".zae-sheet")?.textContent, body: document.querySelector(".zae-viewer")?.textContent.slice(0, 200) };
        o.start = s.value; s.value = "*all*"; s.onchange(); o.sent = (await go()).length;
        s = await sheet(); o.shown = s.value; s.value = s.options[0].value; s.onchange(); o.one = await go(); s = await sheet(); o.back = s.value; s.value = "*all*"; s.onchange(); await go();
        H.setRoom("room-B"); H.room && 0; await w(100); s = await sheet(); o.other = s ? s.value : null;
        return o;
      });
      assert.equal(r.start, "가상 A", JSON.stringify(r)); assert.ok(r.sent > 1); assert.equal(r.shown, "*all*", "what will be made is what is shown"); assert.deepEqual(r.one, ["가상 A"]); assert.equal(r.back, "가상 A"); assert.notEqual(r.other, "*all*", "another room starts on its own");
    };
    const res = await Promise.allSettled([tarot(), backup(), love(), everyone()]); for (const x of res) if (x.status === "rejected") console.error(x.reason); assert.ok(res.every(x => x.status === "fulfilled"));
    assert.deepEqual(errors, []); console.log("zero lab save retry ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
