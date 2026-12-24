/* 1.10.82: places, objects and world rules may be a lorebook card as well as a memory note; only one of the two is injected,
   the note steps in when the card does not go in, and the legacy preset is untouched. Fictional data only. */
"use strict";
const assert = require("node:assert/strict");
const { load } = require("./lib/policy-harness.cjs");
const plain = v => JSON.parse(JSON.stringify(v));
let seq = 0;
const world = { uid: p => p + "-" + ++seq, now: () => 50, legacyCards: () => [], ledgerParticipantNames: () => [], MEMORY_LANGUAGE: "" };
const ctx = load(world, ["applyLoreUpdates", "memoryWithCards", "normalizeInjectionBudget", "normalizeCards"]).ctx;
const room = (cards = []) => ({ roomId: "r", participantNames: [], longMemory: { blocks: [], content: "" }, turns: [], cards, narrative: { text: "", refs: [] }, archiveLedger: { rows: [] }, segments: [] });
const note = (x = {}) => ({ id: "n", type: "place", title: "달빛 사진관", keywords: "사진관", body: "지하에 있는 사진관이다.", collection: "memory", source: "memory-ai", mode: "auto", createdAt: 1, updatedAt: 1, knows: ["가람"], knowledgeDetail: "가람이 언급함", ...x });
const lore = (x = {}) => ({ id: "l", type: "lore", title: "달빛 사진관", keywords: "사진관", body: "지하에 있는 흑백 사진관이다.", collection: "lore", source: "lore-ai", mode: "auto", createdAt: 1, updatedAt: 1, ...x });
const failures = [], test = async (name, fn) => { try { await fn(); } catch (e) { failures.push(name + ": " + e.message.split("\n").slice(0, 4).join(" ")); } };
const add = (cards, share) => { const r = room(cards), { summary } = ctx.applyLoreUpdates(r, [{ op: "add", id: "", type: "lore", title: "달빛 사진관", keywords: "사진관", body: "흑백만 인화한다.", sourceRefs: [1] }], ["t1"], 60, false, share); return { summary, lore: plain(r.cards).filter(c => c.collection === "lore"), notes: plain(r.cards).filter(c => c.collection === "memory") }; };

(async () => {
await test("a place, object or world note no longer blocks the card, and the note is left alone", () => {
  for (const type of ["place", "item", "world"]) { const r = add([note({ type })], true); assert.equal(r.summary.added, 1, type); assert.equal(r.notes[0].availability, "active"); }
});
await test("other notes, secrets and legacy rooms still block it, and the count is told", () => {
  for (const x of [{ type: "character" }, { type: "event" }, { type: "knowledge" }, { notKnows: ["나루"] }, { uncertain: ["나루"] }, { hiding: ["가람"] }, { uncertain: ["나루"], suspects: ["나루"] }, { uncertain: ["나루"], mistaken: ["나루"] }]) { const r = add([note(x)], true); assert.equal(r.summary.added, 0, JSON.stringify(x)); assert.equal(r.summary.noted, 1); }
  assert.equal(add([note(), note({ id: "n2", hiding: ["가람"] })], true).summary.added, 0, "one secret note is enough");
  assert.equal(add([note()], false).summary.noted, 1);
});
const run = (cards, { preset = "mixed", q = "사진관에 가자", limit = 8000, only = false, depth = 1 } = {}) => { const s = plain(ctx.memoryWithCards(room(cards), q, limit, "", {}, {}, { preset, chain: { depth } }, false, null, only)); return { ids: s.picked.map(p => p.id), skipped: s.skipped, text: s.text }; };
await test("only the card is injected, with a reason for the note", () => { const s = run([note(), lore()]); assert.deepEqual(s.ids, ["l"]); assert.equal(s.skipped.find(x => x.id === "n").reason, "같은 제목의 로어북 우선"); });
await test("spacing in the title does not matter", () => assert.deepEqual(run([note({ title: "달빛사진관" }), lore()]).ids, ["l"]));
await test("the note steps in when the card is off, not called or too long", () => {
  assert.deepEqual(run([note(), lore({ mode: "off" })]).ids, ["n"]);
  assert.deepEqual(run([note(), lore({ keywords: "등대" })], { depth: 0 }).ids, ["n"]);
  assert.deepEqual(run([note(), lore({ keywords: "등대" })]).ids, ["l"], "the note's own hit pulls the card in by its title");
  assert.deepEqual(run([note(), lore({ body: "긴 설명 ".repeat(400) })], { limit: 400 }).ids, ["n"]);
});
await test("a secret note is never replaced by the card", () => assert.ok(run([note({ notKnows: ["나루"] }), lore()]).ids.includes("n")));
await test("other titles and other note types are untouched", () => { assert.deepEqual(run([note({ title: "달빛 사진관 별관" }), lore()]).ids.sort(), ["l", "n"]); assert.deepEqual(run([note({ type: "event" }), lore()]).ids.sort(), ["l", "n"]); });
await test("custom split follows the same rule", () => { const s = plain(ctx.memoryWithCards(room([note(), lore()]), "사진관에 가자", 8000, "", {}, {}, { preset: "mixed", mode: "custom" })); assert.deepEqual(s.picked.map(p => p.id), ["l"]); });
await test("legacy keeps both, as before", () => assert.deepEqual(run([note(), lore()], { preset: "legacy" }).ids.sort(), ["l", "n"]));
await test("between full blocks the card is there", () => assert.deepEqual(run([note(), lore()], { only: true }).ids, ["l"]));
await test("the room's own preset decides, and the message says what was left out", async () => {
  for (const [budget, want] of [[{ preset: "mixed" }, /로어북 추가 1장/], [undefined, /기억 노트에 있어 넣지 않음 1장/], [{ preset: "legacy" }, /기억 노트에 있어 넣지 않음 1장/]]) {
    const state = { rooms: { r: room([note()]) } };
    const w = load({ ...world, getState: async () => state, saveState: async () => {}, get: async (k, d) => d, set: async () => {}, memoryDiag: () => {}, hostRoomId: () => "r", summaryStep: () => {}, selectedApiKey: () => "key",
      askAI: async () => JSON.stringify({ ops: [{ op: "add", type: "place", title: "달빛 사진관", keywords: "사진관", body: "흑백만 인화한다.", source: [1] }] }) }, ["autoLoreAfterSummary"]).ctx;
    assert.match(await w.autoLoreAfterSummary("r", [{ ref: "t1", user: "달빛 사진관은 흑백만 인화해", ai: "그렇구나" }], { autoCards: true, carrierRooms: { other: { injectionBudget: { preset: "mixed" } }, r: { injectionBudget: budget } } }, {}, {}), want);
  }
});
for (const f of failures) console.log("FAIL " + f);
assert.equal(failures.length, 0);
console.log("Shared places: stored in both, injected once");
})().catch(e => { console.error(e.message); process.exit(1); });
