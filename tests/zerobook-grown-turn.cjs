// 1.11.36: "continue" adds a reply to a turn the story already tells; edits while the first full build runs; pasted sign-in address.
// Real code out of zerobook.user.js; fictional data only.
"use strict";
const assert = require("node:assert/strict"), { load } = require("./lib/policy-harness.cjs");
const plain = v => JSON.parse(JSON.stringify(v)), noop = () => {};
let clock = 100, state, next, traces = [];
const ctx = load({
  uid: p => p + "-1", now: () => ++clock, legacyCards: () => [], hostRoomId: () => "r", traceDiag: noop, liveSummaryStatus: noop, status: noop, archiveNeedsFull: false,
  getState: async () => plain(state), saveRoomCheckpoint: async s => { state = plain(s); },
  reconcileArchive: async () => { state = plain(state); ctx.invalidateArchive(state.rooms.r, next); return { room: state.rooms.r }; }
}, ["invalidateArchive", "recoverArchivePrefix", "commitInitialPart", "initialPartTurns", "recoverBuildPlan", "restoreMemoryRevision", "eligibleArchiveTurns", "normalizeCards", "addSegment", "hashText", "archiveTurns"]).ctx;
const row = (id, role, text) => ({ id, role, text, spoken: text, candidate: "", hash: ctx.hashText(JSON.stringify([id, role, text])) });
const LONG = "[가람]\n강가 언덕을 천천히 걸어 올라가며 낡은 우산을 접었다. 바람이 불어 모자가 날아갈 뻔했지만 웃으며 다시 눌러썼다. " + "돌계단을 한 칸씩 오르자 멀리 등대 불빛이 깜빡였고 갈매기 떼가 지붕 너머로 낮게 날았다. ".repeat(6) + "둘은 차를 ";
const rows = (n, more = [], edit = (i, t) => t) => [...Array.from({ length: n }, (_, i) => [row("u" + i, "user", "찻집까지 걸어가 볼까요 " + i), row("a" + i, "assistant", edit(i, LONG + (i + 2) + "잔 마셨다."))]).flat(), ...more];
const refs = r => plain(ctx.archiveTurns(r)).map(t => t.ref), led = r => ({ verifiedAt: ++clock, fullAt: 1, rows: r });
const card = x => ({ type: "event", title: "산책", body: "언덕을 걸었다.", keywords: "", collection: "memory", source: "memory-ai", mode: "auto", createdAt: 1, updatedAt: 1, ...x });
const room = (r, x = {}) => ({ roomId: "r", participantNames: ["가람", "나루"], longMemory: { blocks: [], content: "" }, turns: [], cards: [], narrative: { text: "언덕을 걸었다.", refs: refs(r), updatedAt: 5, stale: false, last: null }, archiveCoverage: refs(r), archiveLedger: led(r), memoryHistory: [], segments: [], summaryReviews: [], pendingEdits: [], fullImport: { completedAt: 5, model: "manual-json" }, ...x });
const go = (r, list) => { const l = led(list), d = ctx.invalidateArchive(r, l); ctx.recoverArchivePrefix(r, l, d); return d; };
const more = [row("a5b", "assistant", "[나루]\n갑자기 문이 열리고 낯선 손님이 편지를 내밀었다. " + "모두가 숨을 죽이고 봉투를 바라보았다. ".repeat(12))];
(async () => {
  const base = rows(6), old = refs(base), grown = rows(6, more), now = refs(grown);
  assert.notEqual(old[5], now[5]); assert.equal(old.length, now.length);
  // The story stays usable and the longer turn is read again.
  let r = room(base, { cards: plain(ctx.normalizeCards([card({ id: "c", sourceRefs: [old[5]] })])), segments: plain(ctx.addSegment([], "언덕", old, 5)) });
  go(r, grown);
  assert.equal(r.narrative.stale, false); assert.equal(r.narrative.text, "언덕을 걸었다."); assert.deepEqual(plain(r.narrative.refs), old.slice(0, 5)); assert.deepEqual(plain(r.archiveCoverage), old.slice(0, 5));
  assert.equal(r.cards[0].stale, false); assert.deepEqual(plain(r.cards[0].sourceRefs), [now[5]]); assert.deepEqual(plain(r.segments[0].refs), old.slice(0, 5));
  assert.deepEqual(plain(ctx.eligibleArchiveTurns(r, false, 20)).map(t => t.ref), [now[5]]);
  // A room the older version already stopped gets going again, also when the talk went on.
  const later = rows(6, [...more, row("u6", "user", "다음 날이에요"), row("a6", "assistant", "[가람]\n아침이 밝았다.")]);
  r = room(grown, { narrative: { text: "언덕을 걸었다.", refs: old, updatedAt: 5, stale: true, last: null }, cards: plain(ctx.normalizeCards([card({ id: "c", sourceRefs: [old[5]], stale: true, staleReason: "source-edit" })])) });
  go(r, later); assert.equal(r.narrative.stale, false); assert.equal(r.cards[0].stale, false); assert.equal(plain(ctx.eligibleArchiveTurns(r, false, 20)).length, 2);
  // 1.11.37: a paragraph that told only this turn goes, so the next summary does not tell it twice; a longer one stays.
  const told = (list, end) => { const x = room(base, { segments: plain(ctx.addSegment(ctx.addSegment([], "언덕을 걸었다.", old.slice(0, 6 - list), 5), end, old.slice(-list), 6)) }); x.narrative.text = "언덕을 걸었다.\n\n" + end; go(x, grown); return x; };
  r = told(1, "차를 마셨다."); assert.equal(r.narrative.text, "언덕을 걸었다."); assert.deepEqual(plain(r.segments.map(x => x.text)), ["언덕을 걸었다."]); assert.equal(plain(ctx.eligibleArchiveTurns(r, false, 20)).length, 1);
  assert.equal(told(2, "차를 마셨다.").narrative.text, "언덕을 걸었다.\n\n차를 마셨다.");
  // Really different words still set the story aside.
  r = room(base); go(r, rows(6, [], (i, t) => i === 5 ? "[가람]\n전혀 다른 이야기를 시작했다." : t)); assert.equal(r.narrative.stale, true); assert.deepEqual(plain(r.narrative.refs), old);
  r = room(base); go(r, rows(6, more, (i, t) => i === 5 ? "[가람]\n전혀 다른 이야기를 시작했다." : t)); assert.equal(r.narrative.stale, true);

  // First full build: what the AI was paid for is kept.
  const parts = [old.slice(0, 3), old.slice(3)], job = (n = 0) => ({ id: "b", mode: "api", model: "m", parts, next: n, cards: [], memoryCards: [], segments: [], classifiedBuild: true, narrative: n ? "앞 이야기" : "", updatedAt: 1 });
  const answer = list => ({ summary: "새 서사", updates: [], reviews: [], segment: "구간", cards: [{ ...card({ id: "l", collection: "lore", type: "world", title: "찻집", body: "언덕 위", keywords: "찻집", source: "archive-ai" }), sourceRefs: [list[1]] }] });
  const begin = n => { state = { rooms: { r: room(base, { narrative: { text: "", refs: [], updatedAt: 0, stale: false, last: null }, archiveCoverage: [], fullImport: {}, initialBuild: job(n) }) } }; };
  begin(0); next = led(rows(6, [], (i, t) => i === 1 ? t.replace("3잔", "4잔") : t));
  let done = await ctx.commitInitialPart("r", job(0), answer(parts[0]), []);
  const live = refs(next.rows); assert.equal(done.complete, false); assert.notEqual(live[1], old[1]); assert.deepEqual(plain(state.rooms.r.initialBuild.parts.flat()), live);
  assert.equal(state.rooms.r.pendingEdits.length, 1, "the edited words wait for the check after the build"); assert.deepEqual(plain(state.rooms.r.initialBuild.cards[0].sourceRefs), [live[1]]);
  assert.deepEqual(plain(ctx.initialPartTurns(state.rooms.r.initialBuild, done.turns)).map(t => t.ref), live.slice(3), "the next part goes on without a restart");
  // "Continue" while the last part is written: saved, then the longer turn is read again.
  begin(1); next = led(grown); done = await ctx.commitInitialPart("r", job(1), answer(parts[1]), []); assert.equal(done.complete, true);
  r = state.rooms.r; go(r, grown); assert.equal(r.narrative.text, "새 서사"); assert.equal(r.narrative.stale, false); assert.deepEqual(plain(ctx.eligibleArchiveTurns(r, false, 20)).map(t => t.ref), [now[5]]);
  // Another answer in the part still stops it.
  begin(0); next = led(rows(6, [], (i, t) => i === 1 ? "[가람]\n전혀 다른 이야기를 시작했다." : t)); await assert.rejects(ctx.commitInitialPart("r", job(0), answer(parts[0]), []), /원문이 변경/);

  // Going back to an earlier story drops edits only later turns had.
  const p = i => ({ turnId: "u" + i, ref: old[i], from: old[i], old: ["전"], now: ["후"] });
  r = room(base, { pendingEdits: [p(1), p(4)] }); ctx.restoreMemoryRevision(r, { narrative: { text: "앞", refs: old.slice(0, 3), updatedAt: 1, stale: false, last: null }, cards: [], segments: [] }, 9);
  assert.deepEqual(plain(r.pendingEdits.map(x => x.turnId)), ["u1"]);

  // Sign-in address: whatever was copied around it.
  const url = "127.0.0.1:1455/auth/callback?code=abc&state=s&error=access_denied", err = async text => { const c = load({ get: async () => ({ state: "s", clientId: "c" }), set: async () => {}, runtimeDiag: noop, URL }, ["gptLoginFinish"]).ctx; return c.gptLoginFinish(text).then(() => "", e => e.message); };
  for (const t of ["http://" + url, url, "https://" + url, "페이지를 열 수 없습니다\n" + url + "\n서버에 연결할 수 없습니다", " 주소: http://" + url + " "]) assert.match(await err(t), /연결을 거절/, t);
  assert.match(await err(""), /붙여 넣은 주소가 없어요/); assert.match(await err("127.0.0.1"), /로그인 완료 주소가 아니에요/); assert.match(await err("https://auth.openai.com/x?state=s&code=1"), /로그인 완료 주소가 아니에요/);
  console.log("grown turn ok");
})().catch(e => { console.error(e); process.exitCode = 1; });
