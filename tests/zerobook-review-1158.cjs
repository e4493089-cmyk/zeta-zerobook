/* Findings of the full review from line 3847 on (1.11.59). The real functions run on fictional data only. */
"use strict";
const vm = require("node:vm"), fs = require("node:fs"), assert = require("node:assert/strict");
const source = fs.readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
const plain = v => JSON.parse(JSON.stringify(v));
function boot(names, over = "", props = {}) {
  const env = {}, db = {}, ctx = { crypto, URL, URLSearchParams, console, TextEncoder, TextDecoder, document: {}, window: {}, navigator: { locks: { request: async (k, o, f) => f({}) } }, env, __ZLM_TEST__: true,
    location: { origin: "https://zeta-ai.io", pathname: "/ko/rooms/a" }, setTimeout, clearTimeout, GM_getValue: async (k, d) => k in db ? plain(db[k]) : d, GM_setValue: async (k, v) => { db[k] = plain(v); }, GM_deleteValue: async k => { delete db[k]; }, ...props };
  vm.runInNewContext(source.replace("globalThis.__ZLM_TEST_API__ = {", () => over + "\n    env.api={" + names + "};\n    globalThis.__ZLM_TEST_API__ = {"), ctx);
  return { api: env.api, env, db, ctx };
}
const page = (names = []) => { const els = new Map(names.map(n => [n, { value: "", hidden: true, dataset: {}, scrollIntoView() {}, checked: false, open: true, replaceChildren() {} }])); return { els, document: { getElementById: id => els.get(id) || null, querySelector: () => null, addEventListener() {} } }; };
(async () => {
  // 1. A draft made in one room is not saved in another one, and is still there on the way back.
  {
    const { els, document } = page(["zlm-card-draft", "zlm-card-draft-box"]), loc = { origin: "https://zeta-ai.io", pathname: "/ko/rooms/a" };
    const { api, env } = boot("organizeCards,importCards,syncCardDraft,emptyState,normalizeRoom", "zlmDialog=async()=>true;status=t=>{env.said=t;};getState=async()=>env.state;saveState=async s=>{env.saved=s;};askAI=async p=>{env.prompt=p;return env.answer;};", { document, location: loc });
    const card = (id, x = {}) => ({ id, collection: "memory", source: "memory-ai", type: "event", title: "빨간 우산", body: "빨간 우산은 서점 보관함에 있다.", mode: "auto", createdAt: 1, updatedAt: 1, ...x });
    const st = api.emptyState("d"); st.rooms = { a: api.normalizeRoom({ cards: [card("k1"), card("k2", { title: "파란 모자", body: "파란 모자를 시장에서 골랐다." })] }, "a"), b: api.normalizeRoom({}, "b") }; env.state = st;
    env.answer = JSON.stringify({ cards: [{ from: ["k1"], type: "event", title: "우산", body: "빨간 우산은 서점 보관함에 있다.", keywords: "우산" }] });
    api.syncCardDraft("a"); await api.organizeCards("compress"); assert.equal(JSON.parse(els.get("zlm-card-draft").value)[0].mode, "auto"); assert.match(env.prompt, /from: ids/);
    const draft = els.get("zlm-card-draft").value;
    loc.pathname = "/ko/rooms/b"; await assert.rejects(api.importCards(), /다른 대화방/); assert.equal(env.saved, undefined);
    api.syncCardDraft("b"); assert.deepEqual([els.get("zlm-card-draft").value, els.get("zlm-card-draft-box").hidden], ["", true]);
    loc.pathname = "/ko/rooms/a"; api.syncCardDraft("a"); assert.deepEqual([els.get("zlm-card-draft").value, els.get("zlm-card-draft-box").hidden], [draft, false]);
    await api.importCards(); assert.equal(env.saved.rooms.a.cards.length, 3); assert.equal(env.saved.rooms.b.cards.length, 0);
    // 2. A card written from a secret or a switched-off card starts switched off, also when the origin is missing or wrong.
    const secret = card("s", { type: "knowledge", title: "황금 왕관", body: "황금 왕관은 북쪽 지하실 보관함에 숨겨졌다.", knows: ["가람"], notKnows: ["다온"] });
    env.state.rooms.a = api.normalizeRoom({ cards: [secret, card("off", { mode: "off", title: "은 열쇠", body: "은 열쇠는 우물 아래에 있다." }), card("k2", { title: "파란 모자", body: "파란 모자를 시장에서 골랐다." })] }, "a");
    const row = (from, body) => ({ from, type: "event", title: "정리", body, keywords: "정리" });
    env.answer = JSON.stringify({ cards: [row(["s"], "왕관이 숨겨졌다."), row(["off"], "열쇠가 있다."), row([], "파란 모자를 골랐다."), row(["k2"], "황금 왕관은 북쪽 지하실에 있다."), row(["k2"], "파란 모자를 시장에서 골랐다.")] });
    await api.organizeCards("compress"); assert.deepEqual(JSON.parse(els.get("zlm-card-draft").value).map(c => c.mode), ["off", "off", "off", "off", "auto"]); assert.match(env.said, /4개는 주입 꺼짐/);
  }
  // 3. A secret that is held back does not come in through another automatic note or because it is set to "always".
  {
    const { api } = boot("memoryWithCards,normalizeRoom");
    const base = { collection: "memory", source: "memory-ai", mode: "auto", createdAt: 1, updatedAt: 1, importance: 5 };
    const secret = { ...base, id: "s", type: "knowledge", title: "황금 왕관", body: "황금 왕관은 북쪽 지하실 보관함에 숨겨졌다.", knows: ["가람"], notKnows: ["다온"] };
    const run = (cards, who = "다온", preset = "mixed") => { const r = api.memoryWithCards(api.normalizeRoom({ participantNames: ["가람", "다온"], cards }, "a"), "황금 왕관을 찾아 보자", 6000, "[" + who + "]\n왕관은 어디 있을까?", {}, {}, { preset }); return { ids: plain(r.picked.map(p => p.id)), text: r.text }; };
    const event = { ...base, id: "e", type: "event", title: "왕관을 찾던 날", body: "다온은 시장에서 황금 왕관 그림을 샀다. 황금 왕관은 북쪽 지하실 보관함에 숨겨졌다." };
    const held = run([secret, event]); assert.deepEqual(held.ids, ["e"]); assert.match(held.text, /그림을 샀다/); assert.doesNotMatch(held.text, /지하실/);
    assert.match(run([secret, event], "가람").text, /지하실/, "the one who knows still gets it");
    assert.match(run([secret, { ...event, knows: ["다온"] }]).text, /지하실/, "a note that says the speaker knows is kept");
    assert.match(run([secret, { ...event, source: "memory-manual" }]).text, /지하실/, "a note the user wrote is kept");
    assert.deepEqual(run([{ ...secret, mode: "always" }]).ids, []); assert.deepEqual(run([{ ...secret, mode: "always" }], "가람").ids, ["s"]);
    assert.deepEqual(run([{ ...secret, mode: "always", locked: true }]).ids, ["s"], "locked by the user"); assert.deepEqual(run([{ ...secret, mode: "always" }], "다온", "legacy").ids, ["s"], "the legacy preset is unchanged");
    // 4. The same thing on two days is two events.
    const day = (id, date) => ({ ...base, id, type: "event", title: "왕관", body: "왕관을 꺼냈다.", date });
    assert.deepEqual(run([day("d1", "1월 1일"), day("d2", "1월 2일")]).ids.sort(), ["d1", "d2"]); assert.equal(run([day("d1", "1월 1일"), day("d2", "1월 1일")]).ids.length, 1);
  }
  // 5. The injection switch survives a merge with a copy that has other text, and an undo of an automatic update.
  {
    const { api, env, db } = boot("emptyState,normalizeRoom,mergeStates,switchCardInject,restoreLoreSnapshot,bulkChangeCards", "getState=async()=>env.state;saveState=async s=>{env.state=s;};retryRoomMutation=async(a,b,f)=>f();");
    const lore = x => ({ id: "L", collection: "lore", source: "lore-ai", type: "item", title: "나침반", body: "낡은 나침반이다.", keywords: "나침반", mode: "auto", createdAt: 1, updatedAt: 1, ...x }), st = c => { const s = api.emptyState("d"); s.rooms = { a: api.normalizeRoom({ cards: [c] }, "a") }; return s; };
    env.state = st(lore({ mode: "off" })); const old = plain(env.state); await api.switchCardInject("a", "L", true); assert.deepEqual([env.state.rooms.a.cards[0].mode, env.state.rooms.a.cards[0].updatedAt], ["auto", 1], "the text version does not move");
    for (const [x, y] of [[env.state, old], [old, env.state]]) assert.equal(api.mergeStates(plain(x), plain(y)).rooms.a.cards[0].mode, "auto");
    const later = st(lore({ mode: "off", body: "새 글이다.", updatedAt: 9 })), both = api.mergeStates(later, plain(env.state)).rooms.a.cards[0]; assert.deepEqual([both.mode, both.body], ["auto", "새 글이다."]);
    env.state = st(lore({ body: "고친 글이다.", updatedAt: 5 })); await api.switchCardInject("a", "L", false); api.restoreLoreSnapshot(env.state.rooms.a, [{ id: "L", stamp: 5, before: lore() }]);
    assert.deepEqual([env.state.rooms.a.cards[0].mode, env.state.rooms.a.cards[0].body], ["off", "낡은 나침반이다."]);
    assert.ok(api.bulkChangeCards([lore()], ["L"], { mode: "off" }, 7)[0].modeAt >= 7);
    // 6. An edit that one copy has already dealt with does not come back, whichever copy is first.
    const edit = { turnId: "t1", ref: "t1:b", from: "t1:a", old: ["낡은"], now: ["새"] }, copy = (edits, at, seen = 5) => { const s = api.emptyState("d"); s.rooms = { a: api.normalizeRoom({ pendingEdits: edits, updatedAt: at, archiveLedger: { rows: [], verifiedAt: seen } }, "a") }; return s; };
    for (const [x, y] of [[copy([edit], 1), copy([], 2)], [copy([], 2), copy([edit], 1)]]) assert.equal(api.mergeStates(x, y).rooms.a.pendingEdits.length, 0);
    assert.equal(api.mergeStates(copy([], 9, 5), copy([edit], 1, 6)).rooms.a.pendingEdits.length, 1, "found by a later check");
  }
  // 7. A third version that appears while the overwrite question is open is asked about again.
  {
    const ids = ["type", "title", "body", "date", "keywords", "mode", "retention", "importance", "life", "people", "knows", "uncertain", "availability", "required", "excluded", "cooldown", "not-knows", "knowledge-detail", "lock", "scan", "all", "editor"], { els, document } = page(ids.map(k => "zlm-card-" + k));
    const put = (k, v) => { els.get("zlm-card-" + k).value = v; }; put("type", "event"); put("title", "가상"); put("body", "내가 쓴 글"); put("mode", "auto"); put("availability", "active");
    const { api, env } = boot("saveCard,normalizeRoom,emptyState", "zlmDialog=async()=>{env.asked++;env.onAsk?.();return env.ok;};getState=async()=>env.state;saveState=async s=>{env.saved=s;};status=()=>{};resetCardEditor=()=>{};libraryEditing={roomId:'a',id:'c',updatedAt:1,source:'memory-ai',createdAt:1};archiveTab='classified';", { document });
    const at = v => { const s = api.emptyState("d"); s.rooms = { a: api.normalizeRoom({ cards: [{ id: "c", collection: "memory", source: "memory-ai", type: "event", title: "가상", body: "판 " + v, mode: "auto", createdAt: 1, updatedAt: v }] }, "a") }; return s; };
    env.asked = 0; env.ok = true; env.state = at(2); env.onAsk = () => { if (env.asked === 1) env.state = at(3); else env.ok = false; }; await api.saveCard(); assert.equal(env.asked, 2); assert.equal(env.saved, undefined);
    env.asked = 0; env.ok = true; env.onAsk = null; await api.saveCard(); assert.equal(env.asked, 1); assert.equal(env.saved.rooms.a.cards[0].body, "내가 쓴 글");
  }
  // 8. Every reply is read again right before memory is added. An edit made elsewhere stays, and its old text is not kept as a backup.
  {
    const make = o => boot("putCarrier,writeCarrierPacket,readCarrier,restoreCarrier,detachCarrier,detachedCarriers,detachedCarrierKey,carrierKey", "carrierRequest=async(t,url,method,body)=>{env.calls.push(method);return env.reply(url,method,body);};memoryDiag=()=>{};");
    const num = n => "message-" + n + "-x", row = (text, id = "MESSAGE-50-x", cand = "c1") => ({ id, roomId: "a", candidateId: cand, sender: { type: "BOT" }, contents: [{ type: "TEXT", position: "NARRATOR", speakerName: null, text }] });
    const list = (rows, next = "") => JSON.stringify({ messages: rows, nextCursor: next });
    const j = (text, cand = "c1", id = "MESSAGE-50-x") => ({ roomId: "a", messageId: id, candidateId: cand, original: text, injected: text + "\n\n메모", position: "NARRATOR", speakerName: null, layout: 5, limit: 5000 });
    {
      const { api, env, db } = make(); env.calls = []; env.reply = () => list([row("고친 글")]);
      const packet = { body: "처음 글\n\n메모", usage: {}, selection: { text: "메모", picked: [] } };
      for (const kind of ["send", "reroll"]) { await assert.rejects(api.writeCarrierPacket({}, j("처음 글"), packet, kind, "", 5000, () => null, {}, () => {})); assert.ok(!env.calls.includes("PUT"), kind); assert.equal(db[api.carrierKey("a")], undefined); }
    }
    // 9. "Deleted" needs a readable list that reaches past the reply. A cut-off answer or an old reply keeps the backup.
    {
      const { api, env, db } = make(), key = "a"; env.calls = []; const start = () => { db[api.carrierKey(key)] = j("처음 글"); };
      start(); env.reply = () => '{"messages":[{"id":"MESSAGE-5'; await assert.rejects(api.restoreCarrier({}, j("처음 글")), /백업은 그대로/); assert.ok(db[api.carrierKey(key)]); assert.equal(db[api.detachedCarrierKey(key)], undefined);
      const newer = Array.from({ length: 10 }, (_, i) => row("글", "MESSAGE-" + (90 - i) + "-x", "n" + i));
      env.reply = url => url.includes("cursor=p2") ? list([row("처음 글")]) : list(newer, "p2"); assert.equal(await api.restoreCarrier({}, j("처음 글")), "clean", "found on an older page");
      start(); env.reply = () => list([...newer, row("글", "MESSAGE-40-x", "z")], "p2"); assert.equal(await api.restoreCarrier({}, j("처음 글")), "detached", "an older reply is listed, this one is not");
      // 10. A second reply that could not be restored does not push out the first backup.
      await api.detachCarrier(j("둘째 글", "c2", "MESSAGE-60-x"), "changed"); await api.detachCarrier(j("둘째 글", "c2", "MESSAGE-60-x"), "changed");
      assert.deepEqual(plain(api.detachedCarriers(db[api.detachedCarrierKey(key)])).map(x => [x.original, "older" in x]), [["둘째 글", false], ["처음 글", false]]);
    }
  }
  // 11. No icon for twenty seconds, at any time: the report button comes up, and goes when the icon is back.
  {
    const { env } = boot("checkLauncher", "env.n=0;env.f=[];env.shown=false;diagCoreReady=true;lastRoom='a';ensureButton=()=>{env.n++;};launcherShown=()=>env.shown;reportFallbackButton=(x=false)=>{env.f.push(x);};", { document: { hidden: false, getElementById: () => null, addEventListener() {} } });
    for (let i = 0; i < 3; i++) env.api.checkLauncher(); assert.deepEqual([env.n, plain(env.f)], [3, []]); env.api.checkLauncher(); assert.deepEqual(plain(env.f), [true]); env.shown = true; env.api.checkLauncher(); assert.deepEqual(plain(env.f), [true, false]);
  }
  // 12. A new analysis that arrives while the discard question is open is kept.
  {
    const { api, env } = boot("discardAuxBuild,emptyState,normalizeRoom", "zlmDialog=async()=>{env.onAsk?.();return true;};getState=async()=>env.state;saveState=async s=>{env.saved=s;};status=()=>{};");
    const st = (id, at) => { const s = api.emptyState("d"); s.rooms = { a: api.normalizeRoom({ auxBuilds: { lore: { id, updatedAt: at, parts: [["t1"], ["t2"]], next: 1, cards: [], baseCards: [] } } }, "a") }; return s; };
    env.state = st("A", 1); env.onAsk = () => { env.state = st("B", 2); }; await assert.rejects(api.discardAuxBuild("a", "lore"), /바뀌어 폐기하지/); assert.equal(env.saved, undefined);
    env.onAsk = null; await api.discardAuxBuild("a", "lore"); assert.equal(env.saved.rooms.a.auxBuilds.lore.deleted, true);
  }
  // 13. The awareness button works again even when only the redraw fails, and the message says that it was saved.
  {
    const { api, env } = boot("saveKnowledge", "archiveSerial=async f=>f();saveManagementCards=async()=>{};refreshPanel=async()=>{throw Error('화면');};status=t=>{env.said=t;};showToast=()=>{};", { document: { activeElement: null, getElementById: () => null, querySelector: () => null, addEventListener() {} } });
    const trigger = { disabled: false }; await api.saveKnowledge("a", { id: "c" }, "가람", "", "knows", trigger, () => {}); assert.equal(trigger.disabled, false); assert.match(env.said, /저장했어요/);
  }
  console.log("review 1158 ok");
})().catch(e => { console.error(e); process.exit(1); });
