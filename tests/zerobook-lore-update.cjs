/* Automatic lorebook update: parsing the model's changes, applying them with protection, and undoing them.
   Fictional data and recorded fake answers only; no model is called. */
"use strict";
const assert = require("node:assert/strict");
const { load } = require("./lib/policy-harness.cjs");
let n = 0;
const stubs = { uid: p => p + "-n" + (++n), now: () => 5000, MEMORY_LANGUAGE: "Write Korean. ", archiveFreshRefs: () => new Set() };
const ctx = load(stubs, ["loreUpdateIndex", "loreUpdatePrompt", "loreCorrectionCandidates", "parseLoreUpdates", "applyLoreUpdates", "restoreLoreSnapshot", "loreUpdateRisk", "loreUpdateShrinks", "loreCorrectionExtras", "archiveTurns", "hashText", "loreUpdatable", "visibleCards", "normalizeCards", "cleanLoreCard", "loreNameSet", "loreParticipantNameSet", "compactPrompt", "validateEvidenceCard", "parseModelJson", "parseLoreJson", "loreCorrectionCue", "LORE_CORRECTION_CUE", "stripFence", "CARD_TYPES"]).ctx;
const plain = v => JSON.parse(JSON.stringify(v));
const L = (id, title, body, keywords, extra = {}) => ({ id, type: "lore", title, body, collection: "lore", mode: "auto", keywords, rules: {}, updatedAt: 100, importance: 3, sourceRefs: ["r1"], people: [], source: "lore-ai", ...extra });
const room = () => ({ participantNames: ["민지"], longMemory: { blocks: [], content: "" }, turns: [], archiveLedger: { rows: [] }, cards: [
  L("a", "새벽 시장", "새벽 시장은 해 뜨기 전 한 시간만 열린다. 상인들은 등불을 건다.", "새벽 시장,시장"),
  L("b", "붉은 등불", "붉은 등불은 항구 축제의 상징이다.", "등불", { source: "initial-build" }),
  L("c", "직접 쓴 규칙", "사용자가 쓴 규칙.", "규칙", { source: "manual" }),
  L("d", "잠긴 설정", "잠근 설정.", "잠금", { locked: true }),
  { id: "n1", type: "character", title: "민지", body: "약초 가게 주인", collection: "memory", mode: "auto", keywords: "민지", source: "memory-ai", updatedAt: 100, people: ["민지"] }
] });
const turns = [{ ref: "t1", user: "새벽 시장에 가자", ai: "민지가 등불을 들었다" }, { ref: "t2", user: "그 다리는 뭐야", ai: "은빛 다리라는 곳이야" }];
const raw = ops => JSON.stringify({ ops });

// ---- index ----
const r0 = room(), idx = plain(ctx.loreUpdateIndex(r0, turns));
assert.ok(idx.length >= 4 && idx.length <= 20); assert.ok(JSON.stringify(idx).length <= 2500 + 200);
assert.ok(!idx.some(r => r.id === "n1"), "memory notes are not in the lorebook index");
assert.equal(idx.find(r => r.id === "a").editable, true); assert.equal(idx.find(r => r.id === "c").editable, false); assert.equal(idx.find(r => r.id === "d").editable, false);
assert.ok(idx.every(r => r.preview.length <= 120));
const many = room(); for (let i = 0; i < 60; i++) many.cards.push(L("x" + i, "장소" + i, "본문 ".repeat(80), "지명" + i));
const big = plain(ctx.loreUpdateIndex(many, turns)); assert.ok(big.length <= 20 && JSON.stringify(big).length <= 2800);
const prompt = ctx.loreUpdatePrompt(turns, idx, ["민지"]);
assert.ok(/\[1턴\]/.test(prompt) && /\[2턴\]/.test(prompt) && /민지/.test(prompt) && !/본문 본문 본문 본문/.test(prompt));

// ---- parse ----
let p = plain(ctx.parseLoreUpdates(raw([
  { op: "add", type: "lore", title: "은빛 다리", keywords: "은빛 다리", body: "은빛 다리는 항구와 시장을 잇는다.", source: [2] },
  { op: "update", id: "a", title: "x", body: "새벽 시장은 해 뜨기 전 한 시간만 열린다. 다리 건너편에도 열린다.", keywords: "새벽 시장", source: ["1"] },
  { op: "disable", id: "b" },
  { op: "add", type: "nonsense", title: "t", body: "b", keywords: "k", source: [1] },
  { op: "update", id: "zzz", title: "t", body: "b", keywords: "k", source: [1] },
  { op: "add", type: "lore", title: "범위 밖", body: "b", keywords: "k", source: [9] },
  { op: "weird" }
]), 2, idx));
assert.equal(p.ops.length, 3); assert.equal(p.invalid, 4);
assert.equal(plain(ctx.parseLoreUpdates("```json\n" + raw([]) + "\n```", 2, idx)).ops.length, 0, "a single fenced answer is accepted");
assert.equal(plain(ctx.parseLoreUpdates(raw(Array.from({ length: 12 }, (_, i) => ({ op: "add", type: "lore", title: "카드" + i, body: "본문", keywords: "k" + i, source: [1] }))), 2, idx)).dropped, 4, "more than 8 items: the rest are dropped");
for (const bad of ["not json", "{}", "[]", '{"ops":"x"}']) assert.throws(() => ctx.parseLoreUpdates(bad, 2, idx), bad);

// ---- apply ----
const target = room(), notesBefore = JSON.stringify(plain(ctx.normalizeCards(target.cards).filter(c => c.collection === "memory")));
const res = ctx.applyLoreUpdates(target, p.ops, ["t1", "t2"], 5000), sum = plain(res.summary);
assert.deepEqual(sum, { added: 1, updated: 1, disabled: 1, held: 0, shrunk: 0, duplicate: 0, protected: 0, unchanged: 0, weak: 0 });
const by = Object.fromEntries(plain(target.cards).map(c => [c.id, c]));
const added = plain(target.cards).find(c => c.title === "은빛 다리");
assert.equal(added.source, "lore-ai"); assert.equal(added.mode, "auto"); assert.deepEqual(added.sourceRefs, ["t2"]); assert.equal(added.collection, "lore");
assert.match(by.a.body, /다리 건너편/); assert.equal(by.a.title, "새벽 시장", "update keeps title and type"); assert.deepEqual(by.a.sourceRefs, ["r1", "t1"]);
assert.equal(by.b.mode, "off", "disable switches the card off, it does not delete it");
assert.equal(JSON.stringify(plain(target.cards.filter(c => c.collection === "memory"))), notesBefore, "memory notes are untouched");
assert.equal(by.c.body, "사용자가 쓴 규칙."); assert.equal(by.d.body, "잠근 설정.");

// protected, risky, duplicate
const t2 = room();
const ops2 = [
  { op: "update", id: "c", type: "lore", title: "x", body: "덮어쓰기", keywords: "규칙", sourceRefs: [1] },
  { op: "update", id: "d", type: "lore", title: "x", body: "덮어쓰기", keywords: "잠금", sourceRefs: [1] },
  { op: "disable", id: "c" },
  { op: "update", id: "a", type: "lore", title: "x", body: "짧음", keywords: "새벽 시장", sourceRefs: [1] },
  { op: "add", type: "lore", title: "새벽 시장", body: "다른 설명이지만 제목이 같다.", keywords: "시장", sourceRefs: [1] },
  { op: "add", type: "lore", title: "민지의 가게", body: "민지가 운영한다.", keywords: "민지, 약초 가게", sourceRefs: [2] }
];
const r2 = plain(ctx.applyLoreUpdates(t2, ops2, ["t1", "t2"], 5000).summary);
assert.deepEqual(r2, { added: 1, updated: 0, disabled: 0, held: 1, shrunk: 0, duplicate: 1, protected: 3, unchanged: 0, weak: 0 });
const t2c = plain(t2.cards); assert.equal(t2c.find(c => c.id === "a").body.slice(0, 6), "새벽 시장은");
assert.equal(t2c.find(c => c.title === "민지의 가게").keywords, "약초 가게", "a person's name never stays in lorebook keywords");

// ---- shrink guard, correction cue, tolerant JSON ----
const shorter = "새벽 시장은 해 뜨기 전 한 시간만 열린다.";   // keeps most of the old text but drops a fact
const sh = o => [{ op: "update", id: "a", type: "lore", title: "x", body: shorter, keywords: "새벽 시장", sourceRefs: [1] }];
let t5 = room(); const sh0 = plain(ctx.applyLoreUpdates(t5, sh(), ["t1"], 5000, false).summary); assert.equal(sh0.held, 0, "shorter without a correction is no longer held back"); assert.equal(sh0.updated, 1); assert.equal(sh0.shrunk, 1, "but it is reported so the user can undo it");
t5 = room(); const sh1 = plain(ctx.applyLoreUpdates(t5, sh(), ["t1"], 5000, true).summary); assert.equal(sh1.updated, 1, "shorter with a correction is applied"); assert.equal(sh1.shrunk, 0, "a correction is not counted as a shrink");
t5 = room(); assert.equal(plain(ctx.applyLoreUpdates(t5, [{ ...sh()[0], body: "짧" }], ["t1"], 5000, true).summary).held, 1, "almost everything gone is still held, even with a correction");
assert.equal(ctx.loreCorrectionCue([{ user: "사실은 그 시장은 낮에도 열려" }]), true);
assert.equal(ctx.loreCorrectionCue([{ user: "((OOC: 설정 수정))" }]), true);
assert.equal(ctx.loreCorrectionCue([{ user: "시장에 가자", ai: "사실은 닫혀 있었다" }]), false, "only the player's words count");
assert.ok(/\[Correction\]/.test(ctx.loreUpdatePrompt([{ user: "그게 아니라 다리는 은색이야", ai: "응" }], idx, [])));
assert.ok(!/\[Correction\]/.test(ctx.loreUpdatePrompt(turns, idx, [])));
assert.equal(plain(ctx.parseLoreUpdates('{"ops":[{"op":"disable","id":"b",},],}', 2, idx)).ops.length, 1, "a trailing comma is cleaned");
assert.throws(() => ctx.parseLoreUpdates('{"ops":[{"op":"disable","id":"b"}', 2, idx), "a truncated answer is still rejected");
assert.throws(() => ctx.parseLoreUpdates('{"ops":[]} {"ops":[]}', 2, idx), "two competing answers are still rejected");

// ---- undo ----
const t3 = room(); t3.cards = ctx.normalizeCards(t3.cards); const before = JSON.stringify(plain(t3.cards));
const ap = ctx.applyLoreUpdates(t3, p.ops, ["t1", "t2"], 5000);
const back = plain(ctx.restoreLoreSnapshot(t3, plain(ap.snapshot)));
assert.deepEqual(back, { restored: 3, kept: 0 });
assert.equal(JSON.stringify(plain(t3.cards)), before, "undo returns every card to how it was");
const t4 = room(), ap4 = ctx.applyLoreUpdates(t4, p.ops, ["t1", "t2"], 5000);
t4.cards = t4.cards.map(c => c.id === "a" ? { ...c, body: c.body + " 직접 고침", updatedAt: 9999 } : c);
const back4 = plain(ctx.restoreLoreSnapshot(t4, plain(ap4.snapshot)));
assert.equal(back4.kept, 1, "a card edited after the update is not rolled back");
assert.match(plain(t4.cards).find(c => c.id === "a").body, /직접 고침/);
console.log("Automatic lorebook update: parse, protect, hold back, undo");

// ---- tuning (1.10.73): side-character keywords, weak cards, prompt rules ----
const tn = room(); tn.cards.push({ id: "ch", type: "character", title: "서하준", body: "원장", collection: "memory", mode: "auto", keywords: "서하준", source: "memory-ai", updatedAt: 100, people: ["서하준"] });
const addOps = [
  { op: "add", type: "world", title: "x", body: "b" }, // ignored below; real ops follow
].slice(0, 0).concat([
  { op: "add", type: "lore", title: "새벽 재단", keywords: "새벽 재단, 서하준, 민지", body: "서하준 원장이 이끄는 재단이다.", sourceRefs: [1, 2] },
  { op: "add", type: "event", title: "한 번뿐인 일", keywords: "한번뿐", body: "한 번 나온 사건이다.", sourceRefs: [1] },
  { op: "add", type: "event", title: "두 번 나온 일", keywords: "두번", body: "두 턴에 걸친 사건이다.", sourceRefs: [1, 2] },
  { op: "add", type: "lore", title: "한 번뿐인 규칙", keywords: "한번규칙", body: "한 번 나온 규칙이다.", sourceRefs: [2] }
]);
const tr = ctx.applyLoreUpdates(tn, addOps, ["t1", "t2"], 6000), tcards = plain(tn.cards);
assert.equal(plain(tr.summary).weak, 1, "a one-turn event/quote is counted so the user can check it");
const byTitle = t => tcards.find(c => c.title === t);
assert.equal(byTitle("한 번뿐인 일").mode, "auto", "a one-turn event stays on when it has keywords"); assert.equal(byTitle("두 번 나온 일").mode, "auto"); assert.equal(byTitle("한 번뿐인 규칙").mode, "auto", "a one-turn lore rule stays on");
const vis = plain(ctx.visibleCards(tn)).find(c => c.title === "새벽 재단");
assert.match(vis.keywords, /서하준/, "a side character's name stays a keyword on an AI lore card");
assert.ok(!/민지/.test(vis.keywords), "a room participant's name is still removed");
// an update keeps old keywords and adds new ones; a card's participant name stays out
const up = room(); up.cards[0].keywords = "새벽 시장,시장,서하준";
ctx.applyLoreUpdates(up, [{ op: "update", id: "a", type: "lore", title: "새벽 시장", keywords: "새벽 시장,민지,등불 거리", body: "새벽 시장은 해 뜨기 전 한 시간만 열린다. 상인들은 등불을 건다. 등불 거리에 있다.", sourceRefs: [1] }], ["t1", "t2"], 6000);
const upk = plain(up.cards).find(c => c.id === "a").keywords;
assert.ok(/시장/.test(upk) && /서하준/.test(upk) && /등불 거리/.test(upk) && !/민지/.test(upk), "update keeps old keywords: " + upk);
// a hand-written or initial-build card keeps the old, wider name filter
const ib = room(); ib.cards.push(L("ib", "서하준 소개", "원장.", "서하준,클리닉", { source: "initial-build", people: [] })); ib.cards.push({ id: "ch2", type: "character", title: "서하준", body: "원장", collection: "memory", mode: "auto", keywords: "서하준", source: "memory-ai", updatedAt: 100, people: ["서하준"] });
assert.ok(!/서하준/.test(plain(ctx.visibleCards(ib)).find(c => c.id === "ib").keywords), "non-AI cards keep the old filter");
const pr = ctx.loreUpdatePrompt(turns, idx, []);
assert.match(pr, /directly in the cited turns/); assert.match(pr, /2 or more different new turns/); assert.match(pr, /never a change log/); assert.match(pr, /side characters, places and organizations are fine/);
assert.match(ctx.loreUpdatePrompt([{ user: "사실은 그게 아니라 다리는 은색이야", ai: "응" }], idx, []), /titled with that subject/);
console.log("Lore tuning: side-character names, weak event cards, keyword merge, prompt rules");

// ---- correction candidates (1.10.74) ----
const cr = room(); cr.cards.push(L("shop", "해오름 서점", "해오름 서점은 낡은 서점으로 노 사장이 카운터를 지킨다.", "해오름서점,달무리극장", { source: "lore-ai" }));
const fixTurns = [{ user: "서점 구경을 한다", ai: "네" }, { user: "아, 사실은 서점 주인은 노 사장님이 아니라 따님 노은채 씨예요", ai: "알겠어요" }];
const fx = plain(ctx.loreCorrectionCandidates(cr, fixTurns));
assert.deepEqual(fx.turns, [2]); assert.equal(fx.cards[0].id, "shop", "the shop card is the top candidate");
assert.ok(!fx.cards.some(c => c.id === "c" || c.id === "d"), "hand-written and locked cards are never candidates");
assert.deepEqual(plain(ctx.loreCorrectionCandidates(cr, turns)), { turns: [], cards: [] }, "no correction cue, no candidates");
const fp = ctx.loreUpdatePrompt(fixTurns, plain(ctx.loreUpdateIndex(cr, fixTurns)), [], fx);
assert.match(fp, /turn 2턴/); assert.match(fp, /\[Correction candidates\]/); assert.match(fp, /Returning nothing for a correction is a failure/);
assert.ok(fp.includes("노 사장이 카운터를 지킨다"), "candidate full body is in the prompt");
assert.ok(!/\[Correction candidates\]/.test(ctx.loreUpdatePrompt(turns, idx, [], { turns: [], cards: [] })));
console.log("Lore correction candidates: pointed out, protected cards excluded");
// exact-title guard: a lorebook add whose title equals an active memory note's title is skipped as a duplicate
{
  const rn = room();
  rn.cards.push({ id: "n9", type: "character", title: "노은채", body: "서점 주인.", collection: "memory", mode: "auto", keywords: "", rules: {}, updatedAt: 100, importance: 3, sourceRefs: ["r1"], people: [], source: "memory-ai" });
  const out = ctx.applyLoreUpdates(rn, [
    { op: "add", type: "lore", title: "노은채", body: "서점 주인.", keywords: "은채 서점", sourceRefs: [1] },
    { op: "add", type: "lore", title: "청음기", body: "수리 중인 라디오.", keywords: "청음기", sourceRefs: [1] },
  ], ["r1"], 5000, false);
  assert.equal(out.summary.duplicate, 1); assert.equal(out.summary.added, 1);
  assert.ok(!rn.cards.some(c => c.collection === "lore" && c.title === "노은채"));
  console.log("Lore add: exact memory-note title is skipped");
}

// ---- loosened rules (1.10.76): corrections after the window, shrink applied with undo ----
const allT = [{ ref: "a1", user: "시장에 가자" }, { ref: "a2", user: "다리를 건너자" }, { ref: "a3", user: "((OOC: 사실은 시장은 낮에도 열려))" }, { ref: "a4", user: "그냥 걷자" }, { ref: "a5", user: "그게 아니라 다리는 은색이야" }];
assert.deepEqual(plain(ctx.loreCorrectionExtras(allT, [{ ref: "a1" }, { ref: "a2" }])).map(t => t.ref), ["a3", "a5"], "corrections after the window are pulled in, OOC included");
assert.deepEqual(plain(ctx.loreCorrectionExtras(allT, [{ ref: "a5" }])), [], "nothing after the last turn");
assert.deepEqual(plain(ctx.loreCorrectionExtras(allT, [{ ref: "zz" }])), [], "an unknown window pulls nothing");
assert.equal(ctx.loreCorrectionExtras(Array.from({ length: 9 }, (_, i) => ({ ref: "x" + i, user: i ? "사실은 " + i : "시작" })), [{ ref: "x0" }]).length, 3, "at most 3 extra turns");
console.log("Loosened lore rules: extra correction turns, shrink applied");
