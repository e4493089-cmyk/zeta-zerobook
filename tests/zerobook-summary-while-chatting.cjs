// 1.11.29: a summary survives the next message (same words, new reference) and still stops when an answer was really rewritten.
// Real invalidateArchive and reference code; fictional data only.
"use strict";
const assert = require("node:assert/strict"), { load } = require("./lib/policy-harness.cjs");
const plain = v => JSON.parse(JSON.stringify(v));
let clock = 100, state, next, saved, lore, here = "r", review = false, clash = 0, asked = 0, answer = null, applied, during = () => {}, kept = [];
const n = 12, noop = () => {};
const names = ["generateVerifiedSummary", "invalidateArchive", "archiveTurns", "hashText", "normalizeCards", "narrativePrefix", "noteVersion", "sameTurnRefs", "noteKey", "noteKind", "editKey", "draftWords"];
const ctx = load({
  uid: p => p + "-1", now: () => ++clock, legacyCards: () => [], summaryTask: null, hostRoomId: () => here, showToast: noop, setTimeout, panelOpen: () => false, parentActionBusy: false, apiLabels: {}, getSecrets: async () => ({}),
  diagReason: e => e.reason || "other", autoSummaryHeld: () => false, retainFailedApiResponse: async () => { kept.push("failed"); },
  getSettings: async () => ({ reviewCards: review, apiProvider: "gemini", apiModels: { gemini: "m" } }), getState: async () => plain(state), saveState: async s => { if (clash-- > 0) throw Object.assign(Error("다른 작업에서 기억을 갱신했습니다."), { reason: "storage-conflict" }); state = plain(s); }, summaryStep: noop, traceDiag: noop, memoryDiag: noop, selectedApiKey: () => "k", archiveInterval: () => 1,
  endSummaryTask: noop, narrativeTarget: () => 6000, canReuseSummarySource: () => true, notePromptContext: () => [], turnPrompt: () => "p", combinedGuide: () => "", memoryApiProfile: () => ({ outputTokens: 1 }), appendSummaryReviews: (_r, list) => { kept.push(...(list || []).map(x => x.reason)); },
  autoSummaryHold: new Map(), regularChunk: t => t.length > 3 ? t.slice(0, 3) : t,
  summaryEligibility: r => r.archiveDraft ? { kind: "review", message: "" } : r.archiveLedger.rows.length / 2 <= r.narrative.refs.length ? { kind: "idle", message: "" } : ({ kind: "ready", n: r.narrative, turns: ctx.archiveTurns(r.archiveLedger.rows).slice(r.narrative.refs.length) }),
  validatedNarrativeRequest: async () => (asked++, during(), { raw: JSON.stringify(answer || { updates: [] }), parsed: { reviews: [], updates: [] } }),
  reconcileForSummary: async () => ({ room: state.rooms.r }),
  reconcileArchive: async () => { state = plain(state); ctx.invalidateArchive(state.rooms.r, next()); return { room: state.rooms.r }; },
  commitArchiveDraft: async (_id, raw, _c, _t, at) => { if (here !== "r") throw Error("대화방이 변경되어 작업을 취소했어요."); if (!at && !state.rooms.r.archiveDraft.stale) ctx.invalidateArchive(state.rooms.r, next()); const r = state.rooms.r, d = r.archiveDraft; if (d.stale || ctx.noteVersion(r.cards) !== d.memoryVersion) throw Error("서사·분류형 기억 또는 초안 변경"); applied = { raw: JSON.parse(raw), ids: plain(d.memoryIds) }; ctx.narrativePrefix(r, [...d.baseRefs, ...d.refs]); r.narrative = { ...r.narrative, refs: [...d.baseRefs, ...d.refs], updatedAt: ++clock }; r.archiveDraft = null; saved.push(d.refs.length); },
  autoLoreAfterSummary: async (_id, turns) => { lore.push(...turns.map(t => t.ref)); return ""; }
}, names).ctx;
const row = (id, role, text, candidate = "") => ({ id, role, text, spoken: text, candidate, hash: ctx.hashText(JSON.stringify([id, role, text, candidate])) });
const talk = (edit = (i, t) => t, cand = () => "") => ({ verifiedAt: ++clock, fullAt: 1, rows: Array.from({ length: n }, (_, i) => [row("u" + i, "user", "언덕까지 걸어가 볼까요 " + i), row("a" + i, "assistant", edit(i, "[가람]\n낡은 우산을 접고 언덕을 " + i + "번째로 올라갔다. 바람이 불어 모자를 눌러썼다."), cand(i))]).flat() });
const start = base => { clock = 100; saved = []; lore = []; kept = []; asked = 0; applied = null; clash = 0; answer = null; during = noop; here = "r"; review = false; const ledger = talk(), refs = plain(ctx.archiveTurns(ledger.rows)).map(t => t.ref).slice(0, base); state = { rooms: { r: { roomId: "r", participantNames: ["가람"], cards: [], narrative: { text: "언덕을 걸었다.", refs, updatedAt: 5, stale: false }, archiveCoverage: [...refs], archiveLedger: ledger, archiveDraft: null, segments: [], memoryHistory: [], summaryReviews: [], fullImport: { completedAt: 1 } } } }; };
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
  // 1.11.34: that draft no longer stops the next automatic summary; it is kept for the user and the new words are summarized
  assert.equal((await run()).kind, "saved"); assert.equal(asked, 2); assert.deepEqual(state.rooms.r.narrative.refs, now()); assert.match(kept.join(), /적용하지 않은 요약/);
  assert.notEqual(ctx.draftWords([{ user: "언덕", ai: "에서 본 등대" }]), ctx.draftWords([{ user: "언덕에서", ai: " 본 등대" }]), "1.11.35: who said it counts");
  // The user leaves the room while the AI writes: nothing is asked again, the answer is applied on return.
  start(n - 2); next = () => talk(); during = () => { here = "other"; }; await assert.rejects(run(), /대화방 변경/); assert.ok(state.rooms.r.archiveDraft); assert.deepEqual(saved, []);
  here = "r"; assert.equal((await run()).kind, "idle"); assert.equal(asked, 1); assert.deepEqual(saved, [2]); assert.deepEqual(state.rooms.r.narrative.refs, now()); assert.deepEqual(plain(lore), now().slice(-2)); assert.deepEqual(kept, []);
  // Drafts the user wants to read first still wait for the user.
  start(n - 2); review = true; assert.equal((await run()).kind, "review"); assert.equal((await run()).kind, "review"); review = false; assert.equal((await run()).kind, "review"); assert.deepEqual([saved, asked], [[], 1]);
  // A note edited meanwhile wins; the story and the other notes are saved.
  const note = (id, type, title, body) => ({ id, type, title, body, collection: "memory", source: "memory-ai", createdAt: 1, updatedAt: 1 });
  start(n - 2); state.rooms.r.cards = plain(ctx.normalizeCards([note("a", "event", "산책", "언덕"), note("b", "event", "소풍", "강가"), note("c", "event", "낚시", "호수")]));
  answer = { summary: "새 서사", updates: [{ id: "a", type: "event", title: "산책", body: "AI" }, { id: "b", type: "event", title: "소풍", body: "AI" }, { id: "", type: "event", title: "새 메모", body: "AI" }, { id: "", type: "event", title: "등산", body: "AI" }] };
  during = () => { state = plain(state); const cards = state.rooms.r.cards; cards[0].body = "사용자가 고친 글"; cards[0].updatedAt = 9; cards.push({ ...plain(ctx.normalizeCards([note("d", "event", "새 메모", "사용자")]))[0] }); };
  ctx.notePromptContext = () => [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.equal((await run()).kind, "saved"); assert.deepEqual([applied.raw.updates.map(u => u.title), applied.ids, applied.raw.summary], [["소풍", "등산"], ["b", "c"], "새 서사"]); assert.equal(state.rooms.r.cards[0].body, "사용자가 고친 글");
  // An edited story still stops it, and the answer is kept.
  start(n - 2); during = () => { state = plain(state); state.rooms.r.narrative.updatedAt = 77; }; await assert.rejects(run(), /서사 또는 초안 변경/); assert.deepEqual([saved, kept], [[], ["failed"]]);
  // Another tab saves in between: read again, do not ask the AI again.
  start(n - 2); during = () => { clash = 2; }; assert.equal((await run()).kind, "saved"); assert.equal(asked, 1);
  start(n - 2); during = () => { clash = 9; }; await assert.rejects(run(), /다른 작업/);
  console.log("summary while chatting ok");
})().catch(e => { console.error(e); process.exitCode = 1; });
