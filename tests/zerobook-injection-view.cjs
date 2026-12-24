/* Per-card injection summary and the trigger test: the counting rules and the test's result against the real
   selection code. Fictional data only. */
"use strict";
const assert = require("node:assert/strict");
const { load } = require("./lib/policy-harness.cjs");
const { makeRoom, L } = require("./lib/policy-fixture.cjs");
const stubs = { visibleCards: r => r.cards.filter(c => !c.deleted), archiveFreshRefs: () => new Set(), clean: s => String(s || ""), now: () => 1 };
const ctx = load(stubs, ["injectionCardStats", "simulateLoreInjection", "memoryWithCards", "normalizeInjectionBudget", "normalizeCards", "loreActivation", "INJECT_ITEMS", "INJECTION_PRESETS", "estimateTokenRange", "injectReasonKey", "INJECT_OFTEN_MIN_TURNS", "INJECT_OFTEN_RATIO"]).ctx;

// ---- counting ----
const rec = (outcome, picked, skipped, extra = {}) => ({ key: "k" + Math.random(), outcome, report: { text: "x", method: "", picked, skipped }, ...extra });
const cards = [
  L("a", "항구 거리", "본문", "항구,등불"), L("b", "마법 규칙", "본문", "마법,새벽"), L("c", "열쇠", "본문", ""),
  L("d", "끈 카드", "본문", "구름", { mode: "off" }), L("e", "삭제됨", "본문", "삭제", { deleted: true }), L("f", "메모", "본문", "메모", { type: "ooc" }),
  { id: "n1", type: "character", title: "인물 노트", body: "본문", collection: "memory", mode: "auto", keywords: "민지" }
];
const records = [
  rec("verified", [{ id: "a", reason: "발동 키워드 · 항구" }], [{ id: "b", reason: "사이 턴 상한 초과" }]),
  rec("verified", [{ id: "a", reason: "발동 키워드 · 등불" }], []),
  rec("verified", [{ id: "a", reason: "연결" }], [{ id: "b", reason: "사이 턴 상한 초과" }]),
  rec("recent", [{ id: "a", reason: "발동 키워드 · 항구" }], []),                  // copy of the previous turn: not counted
  { key: "r", outcome: "reused", report: { text: "x", method: "리롤 · 이전 저장 확인", picked: [{ id: "a" }], skipped: [] } },
  { key: "f", outcome: "failed", report: { text: "x", picked: [{ id: "a" }], skipped: [] } },   // failed: not counted
  { key: "n", outcome: "cycle", report: null },                                   // no report
  { key: "l", legacy: true, report: { text: "x", picked: [{ id: "a" }] } }         // old single record: not counted
];
const plain = v => JSON.parse(JSON.stringify(v));
const s = plain(ctx.injectionCardStats(records, cards));
assert.equal(s.turns, 3, "three real injections");
assert.equal(s.reused, 2, "recent and reroll copies are reported, not counted");
assert.equal(s.failed, 3, "failed, no report and legacy are reported, not counted");
assert.deepEqual(s.rows.map(r => r.card.id).sort(), ["a", "b", "c", "d"], "deleted, ooc and memory notes are left out");
const by = Object.fromEntries(s.rows.map(r => [r.card.id, r]));
assert.equal(by.a.picks, 3); assert.equal(by.a.state, "picked");
assert.deepEqual(by.a.pickReasons.map(x => x[0]), ["발동 키워드", "연결"]);
assert.equal(by.b.picks, 0); assert.equal(by.b.skips, 2); assert.equal(by.b.state, "excluded");
assert.equal(by.b.skipReasons[0][0], "사이 턴 상한 초과");
assert.equal(by.c.state, "waiting"); assert.equal(by.c.noKeywords, true);
assert.equal(by.d.off, true); assert.equal(by.d.state, "waiting");
assert.deepEqual(s.counts, { all: 4, picked: 1, excluded: 1, waiting: 2 });
assert.equal(s.counts.picked + s.counts.excluded + s.counts.waiting, s.counts.all, "the chips never overlap");
assert.deepEqual(plain(ctx.injectionCardStats([], cards).counts), { all: 4, picked: 0, excluded: 0, waiting: 4 }, "no history: every card waits");
assert.deepEqual(plain(ctx.injectionCardStats(null, null).rows), [], "missing input is harmless");

// "Fires almost every turn" hint: needs enough real turns, the share, and keyword mode.
const often = n => Array.from({ length: n }, (_, i) => rec("verified", i < Math.ceil(n * 0.9) ? [{ id: "a", reason: "발동 키워드 · 항구" }] : [], []));
let o = plain(ctx.injectionCardStats(often(10), cards)).rows.find(r => r.card.id === "a");
assert.equal(o.often, true); assert.equal(o.percent, 90);
assert.equal(plain(ctx.injectionCardStats(often(4), cards)).rows.find(r => r.card.id === "a").often, false, "fewer than 5 real turns is noise");
assert.equal(plain(ctx.injectionCardStats(often(10), cards.map(c => c.id === "a" ? { ...c, mode: "always" } : c))).rows.find(r => r.card.id === "a").often, false, "an always-on card is expected to fire every turn");
assert.equal(plain(ctx.injectionCardStats(records, cards)).rows.find(r => r.card.id === "a").often, false, "3 turns are too few");

// ---- trigger test ----
const room = makeRoom(0), before = JSON.stringify(room), budgetOf = chainDepth => ctx.normalizeInjectionBudget({ preset: "lore", chain: { depth: chainDepth, max: 4 } });
const light = ctx.simulateLoreInjection(room, "민지와 새벽 시장에 가자", { limit: 20000, budget: budgetOf(2), onlyLore: true });
assert.ok(light.picked.some(p => p.id === "lo1"), "a keyword hit is picked");
assert.ok(light.mismatch.some(p => p.id === "lo6"), "an unrelated card is a keyword mismatch");
assert.ok(!light.picked.some(p => p.reason === "연결"), "between full blocks nothing is chained");
// The test must give what the real selection gives.
const real = ctx.memoryWithCards(room, "민지와 새벽 시장에 가자", 19000, null, {}, {}, budgetOf(2), false, null, true);
assert.deepEqual(light.picked.map(p => p.id), real.picked.filter(p => /^lo/.test(p.id)).map(p => p.id));
// A rule-based skip is "conditions", not "mismatch".
const excluded = ctx.simulateLoreInjection(room, "약초 가게 폐업", { limit: 20000, budget: budgetOf(0), onlyLore: true });
assert.ok(excluded.limited.some(p => p.id === "lo3" && /제외 키워드/.test(p.reason)), "an excluded keyword is a condition");
assert.ok(!excluded.mismatch.some(p => p.id === "lo3"));
// Running the test must not change the room.
for (const onlyLore of [true, false]) for (const context of [true, false]) ctx.simulateLoreInjection(room, "열쇠와 등불", { limit: 20000, budget: budgetOf(2), onlyLore, context });
assert.equal(JSON.stringify(room), before, "the room is untouched by the test");
// The context switch is honoured: a card that needs a keyword only said in the recent chat.
const chatRoom = { ...makeRoom(0), turns: [{ user: "초소 이야기를 했다", ai: "도윤이 초소에서 기다린다" }] };
chatRoom.cards = chatRoom.cards.map(c => c.id === "lo4" ? { ...c, rules: { scan: 3 } } : c);
const withChat = ctx.simulateLoreInjection(chatRoom, "거기로 가자", { limit: 20000, budget: budgetOf(0), onlyLore: true, context: true });
const alone = ctx.simulateLoreInjection(chatRoom, "거기로 가자", { limit: 20000, budget: budgetOf(0), onlyLore: true, context: false });
assert.ok(withChat.picked.some(p => p.id === "lo4"), "recent chat can trigger a scanning card");
assert.ok(!alone.picked.some(p => p.id === "lo4"), "the sentence alone cannot");
console.log("Injection summary counts and the trigger test match the real selection and change nothing");
