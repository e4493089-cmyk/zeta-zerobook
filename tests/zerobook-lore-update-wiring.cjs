/* The step that runs after a summary is saved: it asks once, applies what is safe, stores the undo snapshot,
   and never fails the summary. Model, storage and room are fakes; fictional data. */
"use strict";
const assert = require("node:assert/strict");
const { load } = require("./lib/policy-harness.cjs");
(async () => {
  const L = (id, title, body, keywords, extra = {}) => ({ id, type: "lore", title, body, collection: "lore", mode: "auto", keywords, rules: {}, updatedAt: 100, importance: 3, sourceRefs: [], people: [], source: "lore-ai", ...extra });
  const mkRoom = () => ({ participantNames: [], longMemory: { blocks: [], content: "" }, turns: [], archiveLedger: { rows: [] }, updatedAt: 1, cards: [L("a", "새벽 시장", "새벽 시장은 해 뜨기 전 한 시간만 열린다.", "새벽 시장")] });
  let n = 0, state, stored, asks, saves, answer, host = "room1";
  const world = { uid: p => p + "-n" + (++n), now: () => 7000, MEMORY_LANGUAGE: "", getState: async () => state, saveState: async () => { saves++; }, set: async (k, v) => { stored = [k, v]; },
    hostRoomId: () => host, summaryStep: () => {}, selectedApiKey: () => "key", archiveFreshRefs: () => new Set(),
    askAI: async (prompt, json, model, opts) => { asks.push({ prompt, json, opts }); if (answer instanceof Error) throw answer; return answer; } };
  const ctx = load(world, ["autoLoreAfterSummary", "loreUndoKey", "loreUpdateIndex", "loreUpdatePrompt", "loreCorrectionCandidates", "parseLoreUpdates", "applyLoreUpdates", "loreUpdateRisk", "loreUpdatable", "visibleCards", "normalizeCards", "cleanLoreCard", "loreNameSet", "compactPrompt", "validateEvidenceCard", "parseModelJson", "parseLoreJson", "loreCorrectionCue", "LORE_CORRECTION_CUE", "stripFence", "CARD_TYPES"]).ctx;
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
  reset(JSON.stringify({ ops: [{ op: "update", id: "a", title: "x", body: "짧", keywords: "새벽 시장", source: [1] }] }));
  msg = await run(); assert.match(msg, /반영 보류 1/); assert.equal(saves, 0, "a held-back change saves nothing");
  // The room changed while the model was answering: do not write into the other room.
  reset(null); answer = null; world.askAI = async () => { host = "room2"; return JSON.stringify({ ops: [{ op: "add", type: "lore", title: "다른 방", keywords: "k", body: "b", source: [1] }] }); };
  const c2 = load(world, ["autoLoreAfterSummary", "loreUndoKey", "loreUpdateIndex", "loreUpdatePrompt", "parseLoreUpdates", "applyLoreUpdates", "loreUpdateRisk", "loreUpdatable", "visibleCards", "normalizeCards", "cleanLoreCard", "loreNameSet", "compactPrompt", "validateEvidenceCard", "parseModelJson", "parseLoreJson", "loreCorrectionCue", "LORE_CORRECTION_CUE", "stripFence", "CARD_TYPES"]).ctx;
  assert.equal(await c2.autoLoreAfterSummary("room1", turns, { autoCards: true }, {}, {}), ""); assert.equal(saves, 0);
  console.log("Automatic lorebook update step: one request, safe apply, never fails the summary");
})().catch(e => { console.error(e); process.exit(1); });
