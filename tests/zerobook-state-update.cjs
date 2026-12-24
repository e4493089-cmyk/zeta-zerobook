/* 1.10.79: a summary that leaves a person out must not lose the whole memory update, and must not leak who knows what.
   Real functions from response to saved cards, fictional data only. */
"use strict";
const assert = require("node:assert/strict");
const { load, src } = require("./lib/policy-harness.cjs");
const plain = v => JSON.parse(JSON.stringify(v));
const AUTO_NOTE_TYPES = new (require("node:vm").Script)(/const NOTE_TYPES\s*=\s*(\[[^\]]*\])/.exec(src)[1]).runInThisContext().filter(t => t !== "fixed");
const ctx = load({ AUTO_NOTE_TYPES, MEMORY_LANGUAGE: "", uid: p => p + "-new", now: () => 50 }, ["prepareApiNarrative", "applyNoteUpdates", "normalizeCards"]).ctx;
const card = (type, x = {}) => ctx.normalizeCards([{ id: "m1", type, title: type === "state" ? "현재 상태" : "기록", body: "세 사람이 서점에서 비를 피하고 있다.", mode: type === "state" ? "always" : "auto", source: "memory-ai", collection: "memory", people: ["가람", "나루", "다솜"], knows: ["가람", "나루", "다솜"], date: "", keywords: "서점", sourceRefs: ["r1"], createdAt: 1, updatedAt: 1, ...x }])[0];
const turns = [{ ref: "r2", user: "차를 몰고 촬영장으로 간다", ai: "나루가 창밖을 본다" }];
function run(old, u, ts = turns) {
  const update = { id: "m1", op: "change", type: old.type, title: old.title, body: "가람과 나루가 차로 이동 중이다.", date: "", keywords: "차", source: [1], people: ["가람", "나루"], ...u };
  const { parsed } = ctx.prepareApiNarrative(JSON.stringify({ summary: "가람과 나루는 차로 이동했다.", cards: [], updates: [update] }), ts.map(t => t.ref), 6000, false, { cards: [old], context: [old], turns: ts });
  const out = parsed.updates.length ? ctx.applyNoteUpdates([old], parsed.updates, ["m1"], 60, ts) : [old];
  return { reviews: plain(parsed.reviews.map(r => r.reason.replace(/^\d+번째 항목 · /, ""))), card: plain(out.find(c => c.id === "m1")) };
}
const failures = [], test = (name, fn) => { try { fn(); } catch (e) { failures.push(name + ": " + e.message.split("\n").slice(0, 3).join(" ")); } };
const moved = r => { assert.deepEqual(r.reviews, []); assert.match(r.card.body, /이동 중/); };

test("current state follows the new scene when a person has left", () => { const r = run(card("state"), { knows: ["가람", "나루"] }); moved(r); assert.deepEqual(r.card.knows, ["가람", "나루"]); });
test("current state: not-knowing and hiding are kept", () => {
  const r = run(card("state", { knows: ["가람", "다솜"], notKnows: ["나루"], hiding: ["다솜"] }), { knows: ["가람"], notKnows: [], hiding: [] });
  moved(r); assert.deepEqual(r.card.notKnows, ["나루"]); assert.deepEqual(r.card.knows, ["가람", "다솜"]); assert.deepEqual(r.card.hiding, ["다솜"]);
});
test("other records keep the left-out name", () => { for (const t of ["thread", "event", "relation"]) { const r = run(card(t), { knows: ["가람", "나루"] }); moved(r); assert.deepEqual(r.card.knows.sort(), ["가람", "나루", "다솜"]); } });
test("a secret: a left-out knower still goes to review", () => { const r = run(card("knowledge"), { knows: ["가람", "나루"] }); assert.deepEqual(r.reviews, ["기존 인물의 인지 정보 누락"]); assert.match(r.card.body, /서점/); });
test("a secret: a left-out person who does not know stays not knowing", () => { const r = run(card("knowledge", { knows: ["가람"], notKnows: ["다솜"] }), { knows: ["가람"], notKnows: [] }); moved(r); assert.deepEqual(r.card.notKnows, ["다솜"]); });
test("a person the update moves is not put back", () => {
  const ts = [{ ref: "r2", user: "다솜에게 비밀을 밝혔다", ai: "다솜이 알게 됐다" }];
  const r = run(card("thread", { knows: ["가람"], notKnows: ["다솜"] }), { knows: ["가람", "다솜"], notKnows: [] }, ts); moved(r); assert.deepEqual(r.card.notKnows || [], []);
});
test("a flip without evidence is still held", () => { const r = run(card("thread", { knows: ["가람"], notKnows: ["다솜"] }), { knows: ["가람", "다솜"], notKnows: [] }); assert.deepEqual(r.reviews, ["인지 여부 반전 근거 확인 필요"]); });
test("a name given only as hiding or with stray spaces never breaks the summary", () => {
  assert.doesNotThrow(() => run(card("thread", { knows: ["가람"], notKnows: ["다솜"] }), { knows: ["가람"], notKnows: [], hiding: ["다솜"] }));
  const r = run(card("thread", { knows: ["가람", "다솜"] }), { knows: ["가람"], notKnows: [" 다솜 "] }); assert.ok(!r.card.knows.includes("다솜") || r.reviews.length);
});
test("no more than 40 names", () => { const many = Array.from({ length: 40 }, (_, i) => "인물" + i); assert.doesNotThrow(() => run(card("thread", { knows: ["가람"] }), { knows: many })); });
test("a locked or hand-written state is untouched", () => { for (const x of [{ locked: true }, { source: "memory-manual" }]) assert.match(run(card("state", x), { knows: ["가람"] }).card.body, /서점/); });

for (const f of failures) console.log("FAIL " + f);
assert.equal(failures.length, 0);
console.log("Memory update keeps going when a person leaves the scene");
