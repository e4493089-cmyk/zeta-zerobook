/* The step that runs after a summary is saved: it asks once, applies what is safe, stores the undo snapshot,
   and never fails the summary. Model, storage and room are fakes; fictional data. */
"use strict";
const assert = require("node:assert/strict");
const { load } = require("./lib/policy-harness.cjs");
(async () => {
  const L = (id, title, body, keywords, extra = {}) => ({ id, type: "lore", title, body, collection: "lore", mode: "auto", keywords, rules: {}, updatedAt: 100, importance: 3, sourceRefs: [], people: [], source: "lore-ai", ...extra });
  const mkRoom = () => ({ participantNames: [], longMemory: { blocks: [], content: "" }, turns: [], archiveLedger: { rows: [] }, updatedAt: 1, cards: [L("a", "새벽 시장", "새벽 시장은 해 뜨기 전 한 시간만 열린다.", "새벽 시장")] });
  let log = {}, diag = [], n = 0, state, stored, asks, saves, answer, host = "room1";
  const world = { uid: p => p + "-n" + (++n), now: () => 7000, MEMORY_LANGUAGE: "", getState: async () => state, saveState: async () => { saves++; }, get: async (k, d) => log[k] ?? d, set: async (k, v) => { if (/loreFix/.test(k)) log[k] = v; else stored = [k, v]; }, memoryDiag: (id, event, data) => diag.push([event, data]),
    hostRoomId: () => host, summaryStep: () => {}, selectedApiKey: () => "key", archiveFreshRefs: () => new Set(),
    askAI: async (prompt, json, model, opts) => { asks.push({ prompt, json, opts }); if (answer instanceof Error) throw answer; return answer; } };
  const ctx = load(world, ["autoLoreAfterSummary", "loreUndoKey", "loreUpdateIndex", "loreUpdatePrompt", "loreCorrectionCandidates", "parseLoreUpdates", "applyLoreUpdates", "loreUpdateRisk", "loreUpdateShrinks", "loreCorrectionExtras", "archiveTurns", "hashText", "loreUpdatable", "visibleCards", "normalizeCards", "cleanLoreCard", "loreNameSet", "compactPrompt", "validateEvidenceCard", "parseModelJson", "parseLoreJson", "loreCorrectionCue", "LORE_CORRECTION_CUE", "stripFence", "CARD_TYPES"]).ctx;
  const turns = [{ ref: "t1", user: "새벽 시장에 가자", ai: "다리를 건넜다" }];
  const reset = a => { state = { rooms: { room1: mkRoom() } }; stored = null; asks = []; saves = 0; answer = a; host = "room1"; };
  const run = (cfg = { autoCards: true }) => ctx.autoLoreAfterSummary("room1", turns, cfg, {}, {});

  reset(JSON.stringify({ ops: [{ op: "add", type: "lore", title: "은빛 다리", keywords: "은빛 다리", body: "은빛 다리는 항구와 시장을 잇는다.", source: [1] }] }));
  let msg = await run();
  assert.match(msg, /로어북 추가 1/); assert.equal(asks.length, 1, "exactly one request"); assert.equal(asks[0].json, true);
  assert.equal(asks[0].opts.temperature, 0.1); assert.equal(asks[0].opts.stage, "lore-update");
  assert.equal(saves, 1); assert.equal(stored[0], "zetaMemory.v2.loreUndo.room1"); assert.equal(stored[1].snapshot.length, 1);
  assert.ok(state.rooms.room1.cards.some(c => c.title === "은빛 다리" && c.source === "lore-ai"));

  reset(JSON.stringify({ ops: [] })); msg = await run(); assert.match(msg, /변경 없음/); assert.equal(saves, 0); assert.equal(stored, null);
  reset("this is not json"); msg = await run(); assert.match(msg, /건너뛰었어요/); assert.equal(saves, 0, "a broken answer saves nothing");
  reset(new Error("network")); msg = await run(); assert.match(msg, /건너뛰었어요/); assert.equal(saves, 0);
  reset("{}"); assert.match(await run(), /건너뛰었어요/);
  reset(JSON.stringify({ ops: [] })); assert.equal(await run({ autoCards: false }), "", "automatic summaries off: no lorebook request"); assert.equal(asks.length, 0);
  assert.equal(await run({ autoCards: true, autoLore: false }), "", "only the lorebook pass is off"); assert.equal(asks.length, 0); await run({ autoCards: true, autoLore: true }); assert.equal(asks.length, 1);
  reset(JSON.stringify({ ops: [{ op: "update", id: "a", title: "x", body: "짧", keywords: "새벽 시장", source: [1] }] }));
  msg = await run(); assert.match(msg, /반영 보류 1/); assert.equal(saves, 0, "a held-back change saves nothing");
  // A correction newer than the summary window is sent along, and the card that cites it keeps that turn's reference.
  reset(JSON.stringify({ ops: [{ op: "update", id: "a", title: "새벽 시장", body: "새벽 시장은 낮에도 열린다. 상인들은 등불을 건다.", keywords: "새벽 시장", source: [2] }] }));
  const row = (id, role, text) => ({ id, role, text, spoken: text, hash: id + "h" });
  state.rooms.room1.archiveLedger.rows = [row("u1", "user", "새벽 시장에 가자"), row("m1", "ai", "다리를 건넜다"), row("u2", "user", "사실은 새벽 시장은 낮에도 열려"), row("m2", "ai", "그렇군요")];
  const allRefs = ctx.archiveTurns(state.rooms.room1.archiveLedger.rows).map(t => t.ref);
  msg = await ctx.autoLoreAfterSummary("room1", [{ ref: allRefs[0], user: "새벽 시장에 가자", ai: "다리를 건넜다" }], { autoCards: true }, {}, {});
  assert.match(msg, /보강 1/); assert.match(asks[0].prompt, /\[2턴\] 사용자: 사실은 새벽 시장은 낮에도/, "the later correction reaches the prompt");
  assert.deepEqual(JSON.parse(JSON.stringify(state.rooms.room1.cards.find(c => c.id === "a").sourceRefs)), [allRefs[1]], "the card cites the correcting turn");
  // Undo from the extension menu: puts the changed card back once, keeps later edits, then has nothing left.
  const kv = {}; const uw = { ...world, summaryTask: null, activeBuildRun: null, archiveSerial: fn => fn(), get: async (k, d) => kv[k] ?? d, set: async (k, v) => { kv[k] = v; } };
  const u = load(uw, ["undoLastLoreUpdate", "loreUndoCount", "restoreLoreSnapshot", "autoLoreAfterSummary", "archiveTurns", "hashText"]).ctx;
  reset(JSON.stringify({ ops: [{ op: "update", id: "a", title: "새벽 시장", body: "새벽 시장은 한 시간 열린다.", keywords: "새벽 시장", source: [1] }] }));
  msg = await u.autoLoreAfterSummary("room1", turns, { autoCards: true }, {}, {});
  assert.match(msg, /보강 1장 · 내용이 줄어든 카드 1장/); assert.doesNotMatch(msg, /\)장/);
  assert.match(state.rooms.room1.cards[0].body, /한 시간 열린다/);
  assert.equal(u.loreUndoCount(state.rooms.room1, kv["zetaMemory.v2.loreUndo.room1"].snapshot), 1, "the row counts cards that can still be undone");
  assert.equal(u.loreUndoCount({ cards: state.rooms.room1.cards.map(c => ({ ...c, updatedAt: 9999 })) }, kv["zetaMemory.v2.loreUndo.room1"].snapshot), 0, "a card edited later is not counted");
  u.summaryTask = { state: "running" }; assert.match(await u.undoLastLoreUpdate(), /요약이 끝난 뒤/); u.summaryTask = null;
  assert.match(await u.undoLastLoreUpdate(), /1장을 되돌렸어요/);
  assert.equal(state.rooms.room1.cards[0].body, "새벽 시장은 해 뜨기 전 한 시간만 열린다.");
  assert.match(await u.undoLastLoreUpdate(), /되돌릴 로어북 자동 갱신이 없어요/);
  // The room changed while the model was answering: do not write into the other room.
  reset(null); answer = null; world.askAI = async () => { host = "room2"; return JSON.stringify({ ops: [{ op: "add", type: "lore", title: "다른 방", keywords: "k", body: "b", source: [1] }] }); };
  const c2 = load(world, ["autoLoreAfterSummary", "loreUndoKey", "loreUpdateIndex", "loreUpdatePrompt", "parseLoreUpdates", "applyLoreUpdates", "loreUpdateRisk", "loreUpdateShrinks", "loreCorrectionExtras", "archiveTurns", "hashText", "loreUpdatable", "visibleCards", "normalizeCards", "cleanLoreCard", "loreNameSet", "compactPrompt", "validateEvidenceCard", "parseModelJson", "parseLoreJson", "loreCorrectionCue", "LORE_CORRECTION_CUE", "stripFence", "CARD_TYPES"]).ctx;
  assert.equal(await c2.autoLoreAfterSummary("room1", turns, { autoCards: true }, {}, {}), ""); assert.equal(saves, 0);
  console.log("Automatic lorebook update step: one request, safe apply, never fails the summary");
})().catch(e => { console.error(e); process.exit(1); });
