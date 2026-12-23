/* Automatic lorebook update: parsing the model's changes, applying them with protection, and undoing them.
   Fictional data and recorded fake answers only; no model is called. */
"use strict";
const assert = require("node:assert/strict");
const { load } = require("./lib/policy-harness.cjs");
let n = 0;
const stubs = { uid: p => p + "-n" + (++n), now: () => 5000, MEMORY_LANGUAGE: "Write Korean. ", archiveFreshRefs: () => new Set() };
const ctx = load(stubs, ["loreUpdateIndex", "loreUpdatePrompt", "parseLoreUpdates", "applyLoreUpdates", "restoreLoreSnapshot", "loreUpdateRisk", "loreUpdatable", "visibleCards", "normalizeCards", "cleanLoreCard", "loreNameSet", "compactPrompt", "validateEvidenceCard", "parseModelJson", "parseLoreJson", "loreCorrectionCue", "LORE_CORRECTION_CUE", "stripFence", "CARD_TYPES"]).ctx;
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
assert.deepEqual(sum, { added: 1, updated: 1, disabled: 1, held: 0, duplicate: 0, protected: 0, unchanged: 0 });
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
assert.deepEqual(r2, { added: 1, updated: 0, disabled: 0, held: 1, duplicate: 1, protected: 3, unchanged: 0 });
const t2c = plain(t2.cards); assert.equal(t2c.find(c => c.id === "a").body.slice(0, 6), "새벽 시장은");
assert.equal(t2c.find(c => c.title === "민지의 가게").keywords, "약초 가게", "a person's name never stays in lorebook keywords");

// ---- shrink guard, correction cue, tolerant JSON ----
const shorter = "새벽 시장은 해 뜨기 전 한 시간만 열린다.";   // keeps most of the old text but drops a fact
const sh = o => [{ op: "update", id: "a", type: "lore", title: "x", body: shorter, keywords: "새벽 시장", sourceRefs: [1] }];
let t5 = room(); assert.equal(plain(ctx.applyLoreUpdates(t5, sh(), ["t1"], 5000, false).summary).held, 1, "shorter without a correction is held back");
t5 = room(); assert.equal(plain(ctx.applyLoreUpdates(t5, sh(), ["t1"], 5000, true).summary).updated, 1, "shorter with a correction is applied");
t5 = room(); assert.equal(plain(ctx.applyLoreUpdates(t5, [{ ...sh()[0], body: "짧" }], ["t1"], 5000, true).summary).held, 1, "half or less is held even with a correction");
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
