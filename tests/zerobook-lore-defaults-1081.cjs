/* 1.10.81: defaults for cards the AI makes, lorebook cards in chaining, mixed preset for new rooms, current-state evidence. Fictional data only. */
"use strict";
const assert = require("node:assert/strict");
const { load } = require("./lib/policy-harness.cjs");
const plain = v => JSON.parse(JSON.stringify(v));
let seq = 0;
const ctx = load({ uid: p => p + "-" + ++seq, now: () => 50, legacyCards: () => [], ledgerParticipantNames: () => [] }, ["applyLoreUpdates", "appendLoreCards", "memoryWithCards", "normalizeInjectionBudget", "normalizeCards", "applyNoteUpdates", "chainLinks"]).ctx;
const failures = [], test = async (name, fn) => { try { await fn(); } catch (e) { failures.push(name + ": " + e.message.split("\n").slice(0, 4).join(" ")); } };
const room = (cards = []) => ({ roomId: "r", participantNames: ["가람"], turns: [], cards, narrative: { text: "", refs: [] }, archiveLedger: { rows: [] }, segments: [] });
const add = (o, r = room()) => { ctx.applyLoreUpdates(r, [{ op: "add", id: "", type: "lore", title: "달빛 사진관", keywords: "흑백 인화", body: "흑백만 인화한다.", sourceRefs: [1], ...o }], ["t1"], 60); return plain(r.cards).at(-1); };

(async () => {
await test("new cards stay three turns and answer to their title", () => { const c = add({}); assert.equal(c.retention, 3); assert.equal(c.keywords, "흑백 인화, 달빛 사진관"); assert.equal(c.mode, "auto"); });
await test("title is not repeated and rescues a card with no keywords", () => { assert.equal(add({ keywords: "달빛사진관" }).keywords, "달빛사진관"); const c = add({ keywords: "" }); assert.equal(c.keywords, "달빛 사진관"); assert.equal(c.mode, "auto"); });
await test("titles a player would not type are left out", () => {
  for (const title of ["비밀", "시장", "가람", "가람의 사진관", "1일차 사건", "최근 사건", "사진관: 규칙", "사진관은 월요일에 쉰다고 했다", "사진관이 문을 닫았다", "아주 길고 긴 이름의 오래된 동네 사진관"]) assert.equal(add({ title }).keywords, "흑백 인화", title);
});
await test("objects that end like a verb form keep their title", () => { for (const title of ["진공관 청음기", "낡은 무전기", "푸른 바다", "은빛 보석함"]) assert.ok(add({ title }).keywords.endsWith(title), title); });
await test("everyday words are dropped, but never the last keyword", () => {
  assert.equal(add({ title: "1일차", keywords: "장소, 흑백 인화, 비밀" }).keywords, "흑백 인화");
  const c = add({ title: "1일차", keywords: "비밀" }); assert.equal(c.keywords, "비밀"); assert.equal(c.mode, "auto");
});
await test("an update keeps the card's own words and retention", () => {
  const r = room([{ id: "k", type: "lore", title: "달빛 사진관", keywords: "장소, 사진관", body: "흑백만 인화한다.", collection: "lore", mode: "auto", source: "lore-ai", retention: 1, sourceRefs: ["t0"] }]);
  ctx.applyLoreUpdates(r, [{ op: "update", id: "k", type: "lore", title: "x", keywords: "비밀, 필름", body: "흑백만 인화한다. 월요일에 쉰다.", sourceRefs: [1] }], ["t1"], 60);
  const c = plain(r.cards)[0]; assert.equal(c.keywords, "장소, 사진관, 필름"); assert.equal(c.retention, 1);
});
await test("first build and manual analysis get the same defaults without duplicating saved cards", () => {
  const raw = { type: "lore", title: "달빛 사진관", keywords: "흑백 인화", body: "흑백만 인화한다.", date: "", sourceRefs: ["t1"] }, r = room();
  assert.equal(ctx.appendLoreCards(r, [raw], 60), 1); assert.equal(r.cards[0].retention, 3); assert.equal(ctx.appendLoreCards(r, [raw], 61), 0);
  const old = room([{ ...raw, id: "old", collection: "lore", mode: "auto", source: "lore-ai" }]); assert.equal(ctx.appendLoreCards(old, [raw], 61), 0);
});
await test("a named lorebook entry is pulled in by a link, only in the new presets", () => {
  const base = { type: "lore", collection: "lore", mode: "auto", source: "lore-ai", createdAt: 1, updatedAt: 1 };
  const r = room([{ ...base, id: "a", title: "달빛 사진관", keywords: "사진관", body: "주인은 푸른 항구 출신이다." }, { ...base, id: "b", title: "푸른 항구", keywords: "등대지기", body: "안개가 잦다." }]);
  const run = preset => plain(ctx.memoryWithCards(r, "사진관에 가자", 8000, "", {}, {}, { preset })).picked.map(p => p.id);
  assert.deepEqual(run("mixed"), ["a", "b"]); assert.deepEqual(run("legacy"), ["a"]);
});
await test("current state keeps only the newest evidence; other records keep all", () => {
  for (const [type, refs, scope] of [["state", ["t9"], undefined], ["event", ["t1", "t9"], "chunk"]]) {
    const old = { id: "m", type, title: "현재 상태", body: "옛 장면", collection: "memory", source: "memory-ai", mode: "auto", sourceRefs: ["t1"], evidenceScope: "chunk", updatedAt: 1 };
    const c = plain(ctx.applyNoteUpdates([old], [{ id: "m", type, title: "현재 상태", body: "새 장면", keywords: "", date: "", sourceRefs: ["t9"] }], ["m"], 60, [])).find(x => x.id === "m");
    assert.deepEqual(c.sourceRefs, refs); assert.equal(c.evidenceScope, scope); assert.equal(c.body, "새 장면");
  }
});
await test("only a room that never had injection starts mixed", async () => {
  const start = async (prior, field = "enabled", value = true) => {
    let cfg = { enabled: true, carrierRooms: { other: { enabled: true }, ...(prior ? { r: prior } : {}) } };
    const w = load({ CARRIER_LIMITS: [20000], CARRIER_EVERY: [1], roomIdFromUrl: () => "r", requestCarrierRestore: async () => {}, patchSettings: async f => cfg = { ...cfg, ...f(cfg) } }, ["changeCarrierSetting", "patchCarrierRoom", "normalizeInjectionBudget"]).ctx;
    await w.changeCarrierSetting("r", field, value); cfg = plain(cfg); assert.deepEqual(cfg.carrierRooms.other, { enabled: true });
    return { preset: ctx.normalizeInjectionBudget(cfg.carrierRooms.r.injectionBudget).preset, room: cfg.carrierRooms.r };
  };
  assert.equal((await start(null)).preset, "mixed");
  const noted = await start({ userNote: "메모" }); assert.equal(noted.preset, "mixed"); assert.equal(noted.room.userNote, "메모");
  assert.equal((await start({ enabled: false })).preset, "legacy"); assert.equal((await start({ enabled: true })).preset, "legacy");
  assert.equal((await start({ injectionBudget: { preset: "legacy" } })).preset, "legacy"); assert.equal((await start({ injectionBudget: { preset: "lore" } })).preset, "lore");
  assert.equal((await start(null, "every", 1)).preset, "legacy");
});
for (const f of failures) console.log("FAIL " + f);
assert.equal(failures.length, 0);
console.log("Lorebook defaults, chaining, new-room preset and state evidence");
})().catch(e => { console.error(e.message); process.exit(1); });
