/* 1.10.95: the injection switch on each card and the lorebook category tabs. Fictional data only. */
"use strict";
const assert = require("node:assert/strict");
const { load } = require("./lib/policy-harness.cjs");
const plain = v => JSON.parse(JSON.stringify(v));
const ctx = load({ uid: p => p, now: () => 50, legacyCards: () => [] }, ["memoryWithCards", "normalizeInjectionBudget", "normalizeCards", "switchedCard", "cardInjectOn", "noteVersion", "loreTab", "LORE_TABS", "CARD_TYPES", "bulkChangeCards", "applyLoreUpdates"]).ctx;
const norm = c => plain(ctx.normalizeCards([c]))[0], T = 1e12;
const note = x => norm({ id: "n", type: "relation", title: "가람과 나루", body: "둘은 오랜 친구다.", keywords: "", collection: "memory", source: "memory-ai", sourceRefs: ["t1", "t2"], evidenceScope: "chunk", mode: "always", createdAt: T, updatedAt: T, ...x });
const lore = x => norm({ id: "l", type: "place", title: "언덕 찻집", body: "화요일에 쉰다.", keywords: "언덕 찻집", collection: "lore", source: "lore-ai", sourceRefs: ["t1"], mode: "auto", createdAt: T, updatedAt: T, ...x });
// off and on gives back the same card, through storage
for (const mode of ["always", "auto"]) {
  const before = note({ mode }), off = norm(ctx.switchedCard(before, false));
  assert.equal(off.mode, "off"); assert.equal(off.resumeMode, mode, "kept by normalizeCards"); assert.equal(ctx.cardInjectOn(off), false);
  assert.deepEqual([off.source, off.sourceRefs, off.evidenceScope, off.stale, off.updatedAt], [before.source, before.sourceRefs, before.evidenceScope, before.stale, before.updatedAt]);
  assert.deepEqual(norm(ctx.switchedCard(off, true)), before);
  assert.equal(ctx.noteVersion([off]), ctx.noteVersion([before]), "a running summary is not thrown away by the switch");
  assert.equal(norm(ctx.switchedCard(off, false)).resumeMode, mode, "switching off twice keeps it");
  assert.equal(plain(ctx.bulkChangeCards([before], ["n"], { mode: "off" }, T + 1))[0].resumeMode, mode, "bulk off too");
}
assert.ok(["always", "auto"].includes(ctx.switchedCard(note({ mode: "off" }), true).mode), "a note that was always off gets the default");
assert.equal(note({ mode: "auto", resumeMode: "always" }).resumeMode, undefined); assert.equal(lore({ mode: "off", resumeMode: "always" }).resumeMode, undefined);
// lorebook
assert.equal(ctx.switchedCard(lore({ mode: "off", keywords: "" }), true), null); assert.equal(ctx.switchedCard(lore({ mode: "off" }), true).mode, "auto"); assert.equal(ctx.cardInjectOn(lore({ keywords: "" })), false);
const run = (cards, preset) => plain(ctx.memoryWithCards({ roomId: "r", participantNames: [], longMemory: { blocks: [], content: "" }, turns: [], cards, narrative: { text: "", refs: [] }, archiveLedger: { rows: [] }, segments: [] }, "언덕 찻집에서 봐요", 8000, "", {}, {}, { preset, mode: "auto" }, false, null, false));
for (const preset of ["mixed", "legacy"]) {
  assert.ok(run([lore()], preset).picked.some(p => p.id === "l"), preset);
  const s = run([norm(ctx.switchedCard(lore(), false))], preset); assert.equal(s.picked.length, 0); assert.ok(s.skipped.some(x => x.id === "l" && x.reason === "주입 꺼짐"), preset);
}
// an automatic update does not switch a card back on
const room = { cards: [norm(ctx.switchedCard(lore(), false))], participantNames: [] };
ctx.applyLoreUpdates(room, [{ op: "update", id: "l", type: "place", title: "언덕 찻집", keywords: "언덕 찻집", body: "화요일과 수요일에 쉰다.", sourceRefs: [1] }], ["t9"], T + 5, false, true, []);
assert.ok(room.cards.every(c => c.mode === "off"), JSON.stringify(plain(room.cards)));
// 1.10.100: a secret note that is switched off still keeps the story and the lorebook from telling the secret
const secret = note({ type: "knowledge", title: "은빛 열쇠의 출처", body: "은빛 열쇠는 나루가 옛 등대 창고에서 몰래 훔친 물건이다.", sourceRefs: [], evidenceScope: undefined, mode: "auto", knows: ["나루"], notKnows: ["가람"] });
const key = lore({ type: "item", title: "은빛 열쇠", body: "나루가 옛 등대 창고에서 몰래 훔친 열쇠.", keywords: "은빛 열쇠", sourceRefs: [] });
const tell = (c, speaker, preset = "mixed") => plain(ctx.memoryWithCards({ roomId: "r", participantNames: [], longMemory: { blocks: [], content: "" }, turns: [], cards: [c, key], narrative: { text: "둘은 항구에서 만났다. 나루는 은빛 열쇠를 등대 창고에서 몰래 훔쳤다. 비가 내렸다.", refs: [] }, archiveLedger: { rows: [] }, segments: [] }, "은빛 열쇠 이야기를 해 줘", 8000, "[" + speaker + "]\n그 열쇠는 뭐야?", {}, {}, { preset, mode: "auto" }, false, null, false));
for (const c of [secret, norm(ctx.switchedCard(secret, false))]) {
  const r = tell(c, "가람"); assert.ok(!/훔/.test(r.text), c.mode + ": " + r.text); assert.match(r.text, /비가 내렸다/); assert.ok(!r.picked.some(p => p.id === "l"));
  assert.match(tell(c, "나루").text, /몰래 훔쳤다/, "someone who knows it is speaking");
}
assert.ok(!tell(norm(ctx.switchedCard(secret, false)), "나루").picked.some(p => p.id === "n"), "the note itself stays out");
assert.ok(!/아는 인물/.test(tell(norm(ctx.switchedCard(secret, false)), "나루").text), "nor does it add who knows");
// every type has a tab
const keys = plain(ctx.LORE_TABS).map(t => t[0]);
for (const t of Object.keys(ctx.CARD_TYPES)) assert.ok(keys.slice(1).includes(ctx.loreTab(t)), t);
assert.deepEqual(["character", "relation", "speech", "place", "world", "lore", "item", "keyword", "event", "state", "quote", "thread"].map(t => ctx.loreTab(t)), ["people", "people", "people", "world", "world", "world", "item", "item", "other", "other", "other", "other"]);
console.log("Card switch keeps mode, evidence and order; lorebook tabs cover every type");
