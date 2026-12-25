/* New room start: plain blocked message, one lorebook pass after the first build, exact-title guard against memory notes.
   Everything is faked; fictional data only. */
"use strict";
const assert = require("node:assert/strict");
const { load } = require("./lib/policy-harness.cjs");
(async () => {
  let state, calls, cfg, buildResult, loreNote, saved;
  const rows = n => Array.from({ length: n }, (_, i) => ({ ref: "r" + i, user: "u" + i, ai: "a" + i }));
  const world = {
    archiveTurns: r => r, isOoc: () => false, archiveInterval: n => Math.max(1, Math.min(100, Math.floor(Number(n) || 20))),
    getSettings: async () => cfg, getSecrets: async () => ({}), selectedApiKey: () => "key", getState: async () => state,
    saveState: async (s, why) => { saved.push(why); },
    autoLoreAfterSummary: async (id, turns) => { calls.push({ id, n: turns.length, first: turns[0].ref }); return loreNote; },
    withBuildRun: async (id, kind, fn) => fn({}), collectFullHistoryNow: async () => buildResult,
    console, initialMemoryCounts: cards => ({ lore: (cards || []).length }),
  };
  const ctx = load(world, ["newRoomStartMessage", "loreAfterInitialBuild", "collectFullHistory"]).ctx;
  const reset = () => { state = { rooms: { r1: { archiveLedger: { rows: rows(30) }, summaryStatus: { message: "전체 기억 만들기 완료" } } } }; calls = []; saved = []; cfg = { autoCards: true, summaryInterval: 20 }; loreNote = " · 로어북 추가 3장"; buildResult = { complete: true, rebuilt: true, message: "전체 기억 만들기 완료" }; };

  // message: names the real button and the turn count
  const msg = ctx.newRoomStartMessage({ archiveLedger: { rows: rows(19) } });
  assert.match(msg, /새 방이에요\(19턴 모임\)/); assert.match(msg, /'전체 기억 만들기'/);
  assert.doesNotMatch(ctx.newRoomStartMessage({ archiveLedger: { rows: [] } }), /턴 모임/);

  // C: once, over the latest interval turns, note appended to the message and saved status
  reset(); let r = await ctx.collectFullHistory("r1");
  assert.equal(calls.length, 1); assert.equal(calls[0].n, 20); assert.equal(calls[0].first, "r10", "latest 20 turns");
  assert.match(r.message, /로어북 추가 3장/); assert.match(state.rooms.r1.summaryStatus.message, /로어북 추가 3장/); assert.equal(saved.length, 1);
  // the build's own count and the added cards are shown as one number
  const counted = "전체 기억 만들기 완료 · 30턴 · 로어북 0개";
  reset(); buildResult.message = state.rooms.r1.summaryStatus.message = counted; state.rooms.r1.cards = [1, 2, 3]; r = await ctx.collectFullHistory("r1");
  assert.equal(r.message, "전체 기억 만들기 완료 · 30턴 · 로어북 3개"); assert.equal(state.rooms.r1.summaryStatus.message, r.message);
  reset(); buildResult.message = counted; state.rooms.r1.cards = [1, 2]; loreNote = " · 로어북 추가 1장 · 보강 1장"; r = await ctx.collectFullHistory("r1"); assert.equal(r.message, "전체 기억 만들기 완료 · 30턴 · 로어북 2개 · 로어북 보강 1장");
  // paused / not rebuilt / not complete: no lorebook pass
  reset(); buildResult = { paused: true, next: 1, chunks: 3 }; await ctx.collectFullHistory("r1"); assert.equal(calls.length, 0);
  reset(); buildResult = { rebuilt: false }; await ctx.collectFullHistory("r1"); assert.equal(calls.length, 0);
  // automatic summaries off: no pass; empty answer: message untouched
  reset(); cfg.autoCards = false; await ctx.collectFullHistory("r1"); assert.equal(calls.length, 0);
  reset(); loreNote = ""; r = await ctx.collectFullHistory("r1"); assert.equal(r.message, "전체 기억 만들기 완료"); assert.equal(saved.length, 0);
  // a failing lorebook pass never fails the finished build
  reset(); world.autoLoreAfterSummary = async () => { throw new Error("boom"); };
  const c2 = load(world, ["newRoomStartMessage", "loreAfterInitialBuild", "collectFullHistory"]).ctx;
  r = await c2.collectFullHistory("r1"); assert.equal(r.message, "전체 기억 만들기 완료"); assert.equal(r.complete, true);
  console.log("New room start: message, one lorebook pass after the first build, failure-safe");
})().catch(e => { console.error(e); process.exit(1); });
