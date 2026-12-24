/* 1.10.83: spacing and re-checked sources do not open the secret guard, the newer copy of a shared place wins, an always-on
   note is not repeated by its lorebook card, and "restore defaults" matches a new room. Fictional data only. */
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
const run = (cards, { preset = "mixed", limit = 8000, only = false, mode = "auto", q = "사진관에 가자" } = {}) => { const s = plain(ctx.memoryWithCards(room(cards), q, limit, "", {}, {}, { preset, mode }, false, null, only)); return { ids: s.picked.map(p => p.id), why: id => s.skipped.find(x => x.id === id)?.reason }; };

test("a secret note blocks the card whatever the spacing", () => { for (const title of ["달빛사진관", "달빛 사진관", " 달빛  사진관 "]) assert.equal(add([note({ title, notKnows: ["나루"] })]).added, 0, title); });
test("a secret note keeps blocking while its source is re-checked", () => {
  for (const share of [true, false]) assert.equal(add([note({ stale: true, hiding: ["가람"] })], {}, share).added, 0);
  assert.equal(add([note({ stale: true, hiding: ["가람"], deleted: true })]).added, 1, "a deleted note does not block");
  assert.equal(add([note({ stale: true })], {}, false).added, 1, "an ordinary stale note does not block, as before");
});
test("the lorebook does not get two cards for one name", () => { assert.equal(add([lore({ title: "달빛사진관" })]).added, 0); assert.equal(add([lore({ title: "달빛 사진관 별관" })]).added, 1); });

test("same summary: the card wins; a clearly later and fuller note wins", () => {
  assert.deepEqual(run([note({ updatedAt: T + 59999 }), lore()]).ids, ["l"]); assert.deepEqual(run([note(), lore({ updatedAt: T + 5000 })]).ids, ["l"]);
  const s = run([note({ updatedAt: T + 60000 }), lore()]); assert.deepEqual(s.ids, ["n"]); assert.equal(s.why("l"), "더 최근에 갱신된 기억 노트 우선");
});
test("a short later note does not push out a fuller card, and hand-written or locked cards always win", () => {
  assert.deepEqual(run([note({ updatedAt: T + 1e7, body: "사진관." }), lore()]).ids, ["l"]);
  assert.deepEqual(run([note({ updatedAt: T + 1e7 }), lore({ source: "manual" })]).ids, ["l"]); assert.deepEqual(run([note({ updatedAt: T + 1e7 }), lore({ locked: true })]).ids, ["l"]);
});
test("the losing copy steps in when the winner does not fit", () => {
  const long = "긴 설명이다. ".repeat(80);
  assert.deepEqual(run([note({ updatedAt: T + 1e7, body: long }), lore()], { limit: 300 }).ids, ["l"]); assert.deepEqual(run([note(), lore({ body: long })], { limit: 300 }).ids, ["n"]);
});
test("a winning note that waits for overlapping evidence is not doubled by the card", () => {
  const ev = { id: "e", type: "event", title: "사진관 방문", keywords: "사진관", body: "사진관에 가서 필름을 맡겼다.", collection: "memory", source: "memory-ai", mode: "auto", importance: 5, createdAt: T, updatedAt: T, sourceRefs: ["t1"] };
  const s = run([ev, note({ updatedAt: T + 1e7, sourceRefs: ["t1"] }), lore()]); assert.equal(s.ids.filter(x => x === "n" || x === "l").length, 1, s.ids.join());
});
test("an always-on note is not repeated by its card", () => {
  for (const mode of ["auto", "custom"]) { const s = run([note({ mode: "always", locked: true }), lore()], { mode }); assert.deepEqual(s.ids, ["n"], mode); assert.equal(s.why("l"), "같은 제목의 상시 기억 우선"); }
  assert.deepEqual(run([note({ mode: "always", locked: true }), lore({ mode: "always" })]).ids, ["n"]);
  assert.deepEqual(run([note({ mode: "always", locked: true, notKnows: ["나루"] }), lore()]).ids.sort(), ["l", "n"], "a secret note and a card are different facts");
  assert.deepEqual(run([note({ mode: "always", locked: true }), lore()], { only: true }).ids, ["l"], "between full blocks nothing changes");
});
test("legacy rooms keep both, in every case", () => { for (const n of [note(), note({ updatedAt: T + 1e7 }), note({ mode: "always", locked: true })]) assert.deepEqual(run([n, lore()], { preset: "legacy" }).ids.sort(), ["l", "n"]); });
test("restore defaults uses the preset of a new room", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "zerobook.user.js"), "utf8");
  assert.match(src, /injection-budget-reset"\)\.onclick=\(\)=>\{persist\(p=>Object\.assign\(p,normalizeInjectionBudget\(\{preset:"mixed"\}\)\),true\);\}/);
  assert.equal(ctx.normalizeInjectionBudget(null).preset, "legacy", "a room with nothing saved still reads as legacy");
});
test("a card that comes in through a link is not also listed as left out", () => {
  const owner = lore({ id: "o", title: "나루", keywords: "나루", body: "사진관 주인이다." });
  const cards = [note({ id: "e", type: "event", title: "필름을 맡긴 날", keywords: "필름", body: "사진관에서 나루에게 필름을 맡겼다.", people: ["나루"] }), owner];
  const s = plain(ctx.memoryWithCards(room(cards), "필름 찾으러 가자", 8000, "", {}, {}, { preset: "mixed" }));
  assert.match(s.picked.find(p => p.id === "o")?.reason || "", /^연결 · /); assert.equal(s.skipped.some(x => x.id === "o"), false);
});
for (const f of failures) console.log("FAIL " + f);
assert.equal(failures.length, 0);
console.log("Shared places: guard, newer copy, always-on note, defaults");
