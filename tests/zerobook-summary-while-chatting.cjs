// 1.11.29: a summary survives the next message (same words, new reference) and still stops when an answer was really rewritten.
// Real invalidateArchive and reference code; fictional data only.
"use strict";
const assert = require("node:assert/strict"), { load } = require("./lib/policy-harness.cjs");
const plain = v => JSON.parse(JSON.stringify(v));
let clock = 100, state, next, saved, lore;
const n = 12, noop = () => {};
const names = ["generateVerifiedSummary", "invalidateArchive", "archiveTurns", "hashText", "normalizeCards", "narrativePrefix", "noteVersion", "sameTurnRefs"];
const ctx = load({
  uid: p => p + "-1", now: () => ++clock, legacyCards: () => [], summaryTask: null, hostRoomId: () => "r", panelOpen: () => false, parentActionBusy: false, apiLabels: {}, getSecrets: async () => ({}),
  getSettings: async () => ({ apiProvider: "gemini", apiModels: { gemini: "m" } }), getState: async () => state, saveState: async s => { state = plain(s); }, summaryStep: noop, traceDiag: noop, memoryDiag: noop, selectedApiKey: () => "k", archiveInterval: () => 1,
  endSummaryTask: noop, narrativeTarget: () => 6000, canReuseSummarySource: () => true, notePromptContext: () => [], turnPrompt: () => "p", combinedGuide: () => "", memoryApiProfile: () => ({ outputTokens: 1 }), appendSummaryReviews: noop,
  autoSummaryHold: new Map(), regularChunk: t => t.length > 3 ? t.slice(0, 3) : t,
  summaryEligibility: r => ({ kind: "ready", n: r.narrative, turns: ctx.archiveTurns(r.archiveLedger.rows).slice(r.narrative.refs.length) }),
  validatedNarrativeRequest: async () => ({ raw: "ok", parsed: { reviews: [], updates: [] } }),
  reconcileForSummary: async () => ({ room: state.rooms.r }),
  reconcileArchive: async () => { state = plain(state); ctx.invalidateArchive(state.rooms.r, next()); return { room: state.rooms.r }; },
  commitArchiveDraft: async () => { const r = state.rooms.r, d = r.archiveDraft; ctx.narrativePrefix(r, [...d.baseRefs, ...d.refs]); r.narrative = { ...r.narrative, refs: [...d.baseRefs, ...d.refs], updatedAt: ++clock }; r.archiveDraft = null; saved.push(d.refs.length); },
  autoLoreAfterSummary: async (_id, turns) => { lore.push(...turns.map(t => t.ref)); return ""; }
}, names).ctx;
const row = (id, role, text, candidate = "") => ({ id, role, text, spoken: text, candidate, hash: ctx.hashText(JSON.stringify([id, role, text, candidate])) });
const talk = (edit = (i, t) => t, cand = () => "") => ({ verifiedAt: ++clock, fullAt: 1, rows: Array.from({ length: n }, (_, i) => [row("u" + i, "user", "언덕까지 걸어가 볼까요 " + i), row("a" + i, "assistant", edit(i, "[가람]\n낡은 우산을 접고 언덕을 " + i + "번째로 올라갔다. 바람이 불어 모자를 눌러썼다."), cand(i))]).flat() });
const start = base => { clock = 100; saved = []; lore = []; const ledger = talk(), refs = plain(ctx.archiveTurns(ledger.rows)).map(t => t.ref).slice(0, base); state = { rooms: { r: { roomId: "r", participantNames: ["가람"], cards: [], narrative: { text: "언덕을 걸었다.", refs, updatedAt: 5, stale: false }, archiveCoverage: [...refs], archiveLedger: ledger, archiveDraft: null, segments: [], memoryHistory: [], summaryReviews: [], fullImport: { completedAt: 1 } } } }; };
const run = () => ctx.generateVerifiedSummary("r", state.rooms.r, true, {}, true);
(async () => {
  const now = () => plain(ctx.archiveTurns(state.rooms.r.archiveLedger.rows)).map(t => t.ref);
  // The last answer gets a candidate id when the next message is sent.
  start(n - 2); next = () => talk(undefined, i => i === n - 1 ? "picked" : ""); const old = now().at(-1);
  assert.equal((await run()).kind, "saved"); assert.notEqual(now().at(-1), old, "the reference really changed"); assert.deepEqual(state.rooms.r.narrative.refs, now()); assert.deepEqual(plain(lore), now().slice(-2), "the lorebook step points at the new reference");
  // Same in a summary sent in two parts, the change being in the second part.
  start(n - 5); assert.equal((await run()).kind, "saved"); assert.deepEqual(saved, [3, 2]); assert.deepEqual(state.rooms.r.narrative.refs, now());
  // An answer that says something else is not applied on its own, and nothing is lost.
  start(n - 2); next = () => talk((i, t) => i === n - 1 ? "[가람]\n등대 문을 열고 편지를 꺼내 읽었다. 배는 이미 떠난 뒤였다." : t);
  await assert.rejects(run(), /변경/); assert.deepEqual(saved, []); assert.ok(state.rooms.r.archiveDraft, "the paid answer is kept as a draft"); assert.equal(state.rooms.r.narrative.refs.length, n - 2);
  console.log("summary while chatting ok");
})().catch(e => { console.error(e); process.exitCode = 1; });
