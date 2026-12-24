/* 1.10.86: a secret added later stays out of the public lorebook card, two cards with one name are handled together, and a
   shorter correction can beat an older card. Fictional data only. */
"use strict";
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { load } = require("./lib/policy-harness.cjs");
const plain = v => JSON.parse(JSON.stringify(v));
let seq = 0;
const ctx = load({ uid: p => p + "-" + ++seq, now: () => 50, legacyCards: () => [], ledgerParticipantNames: () => [] }, ["applyLoreUpdates", "memoryWithCards", "normalizeInjectionBudget", "normalizeCards"]).ctx;
const room = cards => ({ roomId: "r", participantNames: [], longMemory: { blocks: [], content: "" }, turns: [], cards, narrative: { text: "", refs: [] }, archiveLedger: { rows: [] }, segments: [] });
const T = 1e12;
const note = (x = {}) => ({ id: "n", type: "place", title: "달빛 사진관", keywords: "사진관", body: "지하에 있는 흑백 전문 사진관이다. 월요일에 쉰다.", collection: "memory", source: "memory-ai", mode: "auto", createdAt: T, updatedAt: T, knows: ["가람"], ...x });
const lore = (x = {}) => ({ id: "l", type: "lore", title: "달빛 사진관", keywords: "사진관", body: "지하에 있는 흑백 사진관이다.", collection: "lore", source: "lore-ai", mode: "auto", createdAt: T, updatedAt: T, ...x });
const failures = [], test = (name, fn) => { try { fn(); } catch (e) { failures.push(name + ": " + e.message.split("\n").slice(0, 4).join(" ")); } };
const add = (cards, o = {}, share = true) => { const r = room(cards), s = ctx.applyLoreUpdates(r, [{ op: "add", id: "", type: "lore", title: "달빛 사진관", keywords: "사진관", body: "흑백만 인화한다.", sourceRefs: [1], ...o }], ["t1"], 60, false, share).summary; return plain(s); };
const run = (cards, { preset = "mixed", limit = 8000, only = false, mode = "auto", q = "사진관에 가자", scene = "", injection = {} } = {}) => { const s = plain(ctx.memoryWithCards(room(cards), q, limit, scene, {}, {}, { preset, mode, ...injection }, false, null, only)); return { ids: s.picked.map(p => p.id), why: id => s.skipped.find(x => x.id === id)?.reason }; };

const update = (cards, o = {}, fix = false) => { const r = room(cards), s = ctx.applyLoreUpdates(r, [{ op: "update", id: "l", keywords: "사진관", body: "지하에 있는 흑백 사진관이다. 나루 몰래 필름을 숨겨 두었다.", sourceRefs: [1], ...o }], ["t1"], 60, fix, true).summary; return { ...plain(s), body: r.cards.find(c => c.id === "l").body }; };
const naru = "[나루]\n안녕.\n", garam = "[가람]\n안녕.\n";

test("an update cannot write a later secret into the public card", () => {
  for (const x of [{ notKnows: ["나루"] }, { hiding: ["가람"] }, { hiding: ["가람"], stale: true }, { title: "달빛사진관", notKnows: ["나루"] }]) for (const fix of [false, true]) { const s = update([note(x), lore()], {}, fix); assert.equal(s.updated, 0); assert.equal(s.protected, 1); assert.equal(s.body, lore().body); }
  assert.equal(update([note(), lore()]).updated, 1, "an open note does not stop updates"); assert.equal(update([note({ title: "별빛 다방", notKnows: ["나루"] }), lore()]).updated, 1, "another name does not matter");
  assert.equal(update([note({ notKnows: ["나루"] }), lore()], { op: "disable" }).disabled, 1, "turning a card off is still allowed");
});
test("the card waits with the secret note, on full blocks and between them", () => {
  const cards = [note({ notKnows: ["나루"] }), lore()];
  for (const only of [false, true]) { const s = run(cards, { scene: naru, only }); assert.deepEqual(s.ids, []); assert.equal(s.why("l"), "같은 제목의 비밀 기억 보호"); }
  assert.ok(run(cards, { scene: garam }).ids.includes("l"), "someone who knows gets both"); assert.deepEqual(run([note({ hiding: ["가람"], stale: true }), lore()]).ids, [], "held while the source is re-checked");
  for (const x of [{ source: "manual" }, { locked: true }]) assert.deepEqual(run([cards[0], lore(x)], { scene: naru }).ids, ["l"], "the user's own card stays"); assert.deepEqual(run([note({ notKnows: ["나루"], mode: "off" }), lore()], { scene: naru }).ids, [], "a secret note the user turned off still guards its secret (1.10.100)"); assert.deepEqual(run([note({ mode: "off" }), lore()], { scene: naru }).ids, ["l"], "an open note that is off holds nothing");
  assert.deepEqual(run(cards, { scene: naru, preset: "legacy" }).ids, ["l"], "legacy rooms are unchanged");
});
const second = (x = {}) => lore({ id: "l2", type: "event", body: "사진관에서 첫 사진을 찍은 날이다.", ...x });
test("two cards with one name: the note never comes on top of either", () => {
  for (const order of [[lore(), second()], [second(), lore()]]) {
    assert.deepEqual(run([note(), ...order]).ids.sort(), ["l", "l2"], "older note waits"); assert.deepEqual(run([note({ updatedAt: T + 1e7 }), ...order]).ids, ["n"], "a newer note replaces both");
    assert.deepEqual(run([note({ updatedAt: T + 1e7 }), ...order.map(c => c.id === "l" ? { ...c, source: "manual" } : c)]).ids.sort(), ["l", "l2"], "it cannot beat a hand-written one");
  }
});
test("two cards, one too long: the other is enough and the note stays out", () => {
  const long = "긴 설명이다. ".repeat(80);
  for (const order of [[lore({ body: long }), second()], [second(), lore({ body: long })]]) assert.deepEqual(run([note(), ...order], { limit: 300 }).ids, ["l2"]);
  assert.deepEqual(run([note(), lore({ body: long }), second({ body: long + "끝" })], { limit: 300 }).ids, ["n"], "neither fits: the note steps in");
});
test("a shorter correction wins only when it rests on a turn the card has not seen", () => {
  const card = lore({ body: "가".repeat(100), sourceRefs: ["t1"] }), n = (len, refs, at = T + 1e7) => note({ body: "나".repeat(len), sourceRefs: refs, updatedAt: at });
  assert.deepEqual(run([n(70, ["t1", "t9"]), card]).ids, ["n"]); assert.deepEqual(run([n(69, ["t1", "t9"]), card]).ids, ["l"]); assert.deepEqual(run([n(80, ["t1"]), card]).ids, ["l"]); assert.deepEqual(run([n(70, ["t9"], T + 59999), card]).ids, ["l"]);
});
for (const f of failures) console.log("FAIL " + f);
assert.equal(failures.length, 0);
console.log("Shared places: later secrets, two cards with one name, shorter corrections");
