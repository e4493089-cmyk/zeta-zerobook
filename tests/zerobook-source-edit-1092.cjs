/* 1.10.92: small edits of old turns keep the memories, large ones do not; chunk notes, prefix recovery, secrets in the story.
   Fictional data only. */
"use strict";
const assert = require("node:assert/strict");
const { load } = require("./lib/policy-harness.cjs");
const plain = v => JSON.parse(JSON.stringify(v));
let clock = 100, seq = 0;
const ctx = load({ uid: p => p + "-" + ++seq, now: () => ++clock, legacyCards: () => [] }, ["invalidateArchive", "recoverArchivePrefix", "eligibleArchiveTurns", "isMinorText", "addSegment", "captureMemoryRevision", "checkInitialSource", "memoryWithCards", "normalizeInjectionBudget", "normalizeCards", "archiveTurns", "hashText", "noteVersion", "editPlain", "EDIT_FACTS", "liveTurnIds"]).ctx;
const failures = [], test = (name, fn) => { try { fn(); } catch (e) { failures.push(name + ": " + e.message.split("\n").slice(0, 6).join(" ")); } };
const row = (id, role, text, candidate = "") => ({ id, role, text, spoken: text, candidate, hash: ctx.hashText(JSON.stringify([id, role, text, candidate])) });
const LONG = "[가람]\n강가 언덕을 천천히 걸어 올라가며 낡은 우산을 접었다. 바람이 불어 모자가 날아갈 뻔했지만 웃으며 다시 눌러썼다.";
const talk = (n = 12) => Array.from({ length: n }, (_, i) => ["언덕 위 찻집까지 같이 천천히 걸어가 볼까요 " + "가나다라마바사아자차카타"[i % 12], LONG + " 차를 " + "가나다라마바사아자차카타"[i % 12] + " 잔에 따랐다.", "", i]);
const rowsOf = turns => turns.flatMap(([u, a, c, k], i) => [row("u" + (k ?? i), "user", u), row("a" + (k ?? i), "assistant", a, c || "")]);
const ledger = turns => ({ verifiedAt: 1, fullAt: 1, rows: rowsOf(turns) });
const refsOf = turns => plain(ctx.archiveTurns(rowsOf(turns))).map(t => t.ref);
const card = (x = {}) => ({ id: "c", type: "event", title: "언덕 산책", body: "언덕을 걸었다.", keywords: "", collection: "memory", source: "memory-ai", mode: "auto", createdAt: 1, updatedAt: 1, ...x });
function room(turns, cards = [], covered = turns.length, x = {}) {
  const refs = refsOf(turns).slice(0, covered);
  return { roomId: "r", participantNames: ["가람", "나루", "다온"], longMemory: { blocks: [], content: "" }, turns: [], cards: plain(ctx.normalizeCards(cards)), narrative: { text: "언덕을 걸었다.", refs, updatedAt: 5, stale: false, last: null }, archiveCoverage: [...refs], archiveLedger: ledger(turns), archiveDraft: null, segments: [], memoryHistory: [], summaryReviews: [], fullImport: {}, summaryStatus: {}, ...x };
}
const edit = (turns, i, side, fn) => turns.map((t, k) => k === i ? t.map((v, j) => j === side ? fn(v) : v) : t);
const change = (r, turns, recover = false) => { const next = ledger(turns), diff = ctx.invalidateArchive(r, next); if (recover) ctx.recoverArchivePrefix(r, next, diff); return diff; };

test("typo, spacing and ending edits are rebound and the summary goes on", () => {
  const t = talk();
  for (const [side, fn] of [[1, v => v.replace("천천히 걸어", "천천히걸어")], [1, v => v.replace("날아갈 뻔했지만", "날라갈 뻔했지만")], [1, v => v.replace("눌러썼다", "눌러썼지")], [0, v => v.replace("걸어가 볼까요", "걸어가볼까요?")]]) {
    const refs = refsOf(t), r = room(t, [card({ sourceRefs: [refs[3]] })], 10), next = edit(t, 3, side, fn), now = refsOf(next);
    assert.notEqual(now[3], refs[3]);
    r.segments = plain(ctx.addSegment([], "언덕", refs.slice(0, 10), 5)); r.archiveDraft = { format: "narrative-api", baseRefs: refs.slice(0, 10), refs: refs.slice(10), stale: false }; r.narrative.last = { baseText: "", baseRefs: refs.slice(0, 5), refs: refs.slice(5, 10) };
    const diff = change(r, next);
    assert.equal(r.narrative.stale, false); assert.equal(r.cards[0].stale, false); assert.equal(diff.major.length, 0); assert.ok(!r.archiveLegacyStale);
    assert.deepEqual(plain([r.narrative.refs, r.archiveCoverage, r.segments[0].refs, r.narrative.last.baseRefs, r.cards[0].sourceRefs, r.archiveDraft.stale]), [now.slice(0, 10), now.slice(0, 10), now.slice(0, 10), now.slice(0, 5), [now[3]], false]);
    assert.equal(r.segments[0].id, ctx.addSegment([], "x", now.slice(0, 10), 5)[0].id, "a repeated summary replaces the stretch");
    assert.equal(ctx.eligibleArchiveTurns(r, false, 20).length, 2, "the automatic summary continues with the uncovered turns");
  }
});
test("an unfinished build goes on after a small edit and stops after a real one", () => {
  const t = talk(), refs = refsOf(t), job = () => ({ parts: [refs.slice(0, 6), refs.slice(6)], next: 1 });
  let r = room(t, [], 0, { initialBuild: job() }), next = edit(t, 2, 1, v => v.replace("불어 모자", "불어모자")); change(r, next); ctx.checkInitialSource(r.initialBuild, ctx.archiveTurns(rowsOf(next)));
  r = room(t, [], 0, { initialBuild: job() }); next = edit(t, 2, 1, () => "[가람]\n전혀 다른 이야기를 시작했다."); change(r, next); assert.throws(() => ctx.checkInitialSource(r.initialBuild, ctx.archiveTurns(rowsOf(next))), /원문이 변경/);
});
test("meaning, numbers, names and large changes stay strict", () => {
  const base = talk(), pairs = [["약속할게", "약속 못 해"], ["맞아", "아니"], ["O", "X"], ["할게", "못 해"], ["3시에 봐", "5시에 봐"], ["세 시에 만나자고 했어", "네 시에 만나자고 했어"], ["나는 정말 괜찮아 걱정하지 마", "나는 정말 안 괜찮아 걱정하지 마"], ["내일 가람이랑 언덕에서 만날게", "내일 나루랑 언덕에서 만날게"], ["좋아요", "싫어요"], ["우리는 천천히 걸어서 언덕 동쪽 길을 지나 오래된 우물 옆 나무 의자에 앉아 노을을 바라보았어요", "우리는 천천히 걸어서 언덕 서쪽 길을 지나 오래된 우물 옆 나무 의자에 앉아 노을을 바라보았어요"]];
  for (const [a, b] of pairs) {
    const t = edit(base, 4, 0, () => a), refs = refsOf(t), r = room(t, [card({ sourceRefs: [refs[4]] })]); change(r, edit(t, 4, 0, () => b));
    assert.equal(r.narrative.stale, true, a + "→" + b); assert.equal(r.cards[0].stale, true, a + "→" + b);
  }
  for (const fn of [v => v.replace("바람이", "비가 3번"), v => v.replace("날아갈 뻔했지만", "날아가지 않았지만"), v => v.slice(0, 40), v => v.slice(0, 30) + " 갑자기 문이 열리고 낯선 손님이 들어와 편지를 내밀었다. 모두가 숨을 죽였다.", () => ""]) { const r = room(base); change(r, edit(base, 4, 1, fn)); assert.equal(r.narrative.stale, true, String(fn)); }
  const far = v => v + " " + "호수 옆 헛간에서 오래된 지도를 찾았고 그 뒤에는 이상한 표시가 그려져 놓여 있었다.", long = talk().map(([u, a]) => [u, a.repeat(1) + "\n" + "잔잔한 물결 위로 노을이 번지고 멀리 종소리가 울렸다. ".repeat(20)]), r = room(long);
  change(r, edit(long, 4, 1, far)); assert.equal(r.narrative.stale, true, "a new sentence inside a long reply is not a typo");
});
test("secrets and rerolls allow spacing only", () => {
  const t = talk(), refs = refsOf(t), n = card({ type: "knowledge", notKnows: ["나루"], sourceRefs: [refs[4]] }), typo = edit(t, 4, 1, v => v.replace("날아갈", "날라갈")), space = edit(t, 4, 1, v => v.replace("날아갈 뻔", "날아갈뻔"));
  let r = room(t, [n]); change(r, typo); assert.equal(r.cards[0].stale, true);
  r = room(t, [n]); change(r, space); assert.equal(r.cards[0].stale, false);
  const wide = card({ type: "knowledge", title: "구리 열쇠 사연", body: "서랍 안쪽 구리 열쇠는 이모가 남긴 유품이다.", notKnows: ["나루"], evidenceScope: "chunk", sourceRefs: refs });
  r = room(t, [wide]); change(r, typo); assert.equal(r.cards[0].stale, false, "a turn that never speaks of the secret"); assert.equal(r.narrative.stale, false);
  for (const say of ["열쇠 이야기는 나중에 천천히 할게요 알았죠", "서랍 안쪽을 다시 살펴볼까요 천천히요"]) { const u = edit(t, 4, 0, () => say), at = refsOf(u); r = room(u, [{ ...wide, sourceRefs: at }]); change(r, edit(u, 4, 1, v => v.replace("날아갈", "날라갈"))); assert.equal(r.cards[0].stale, true, say); }
  r = room(t); change(r, typo.map((x, i) => i === 4 ? [x[0], x[1], "other", x[3]] : x)); assert.equal(r.narrative.stale, true, "another candidate");
});
test("a deleted turn is still a change and the saved base is restored", () => {
  const t = talk(), refs = refsOf(t), cut = t.slice(0, 9), r = room(t, [card({ sourceRefs: [refs[10]] })]); r.narrative.last = { baseText: "앞부분", baseRefs: refs.slice(0, 8), refs: refs.slice(8) };
  const s = plain(r), diff = change(s, cut); assert.equal(s.narrative.stale, true); assert.equal(s.cards[0].stale, true);
  ctx.recoverArchivePrefix(s, ledger(cut), diff); assert.equal(s.narrative.stale, false); assert.equal(s.narrative.text, "앞부분"); assert.equal(diff.recovered, 8);
});
test("the verified stretches before a large edit are restored", () => {
  const t = talk(), refs = refsOf(t), r = room(t); let g = plain(ctx.addSegment([], "첫 구간", refs.slice(0, 4), 5)); g = plain(ctx.addSegment(g, "둘째 구간", refs.slice(4, 8), 6)); r.segments = plain(ctx.addSegment(g, "셋째 구간", refs.slice(8), 7));
  const next = edit(t, 9, 1, () => "[가람]\n전혀 다른 이야기를 시작했다."), diff = change(r, next, true);
  assert.equal(diff.recovered, 8); assert.equal(r.narrative.text, "첫 구간\n\n둘째 구간"); assert.equal(r.narrative.stale, false); assert.equal(ctx.eligibleArchiveTurns(r, false, 20).length, 4, "only what follows is summarized again");
  const m = room(t); m.segments = plain(r.segments); m.narrative.manual = true; change(m, next, true); assert.equal(m.narrative.stale, true, "a hand-written story is not replaced");
});
test("a chunk note survives a minority of edited turns", () => {
  const t = talk(), refs = refsOf(t).slice(0, 10), chunk = x => card({ evidenceScope: "chunk", sourceRefs: refs, ...x }), other = () => "[가람]\n전혀 다른 이야기를 시작했다.";
  const swap = (list) => list.reduce((a, i) => edit(a, i, 1, other), t);
  let r = room(t, [chunk()]); change(r, swap([2])); assert.equal(r.cards[0].stale, false); assert.equal(r.cards[0].sourceRefs.length, 9); assert.equal(r.cards[0].evidenceTotal, 10);
  const s = plain(ctx.memoryWithCards(r, "언덕 산책", 8000, "", {}, {}, { preset: "mixed", mode: "auto" }, false, null, false)); assert.ok(s.picked.some(p => p.id === "c"), "and is injected");
  for (const i of [3, 4, 5]) change(r, swap([2, 3, 4, 5].filter(k => k <= i))); assert.equal(r.cards[0].stale, false);
  change(r, swap([2, 3, 4, 5, 6])); assert.equal(r.cards[0].stale, true, "half is counted from the original stretch, not from what is left");
  r = room(t, [chunk()]); change(r, swap([0, 1, 2, 3, 4])); assert.equal(r.cards[0].stale, true);
  r = room(t, [chunk()]); change(r, t.filter((_, i) => i !== 2)); assert.equal(r.cards[0].stale, true, "a deleted turn");
  r = room(t, [chunk({ evidenceScope: undefined })]); change(r, swap([2])); assert.equal(r.cards[0].stale, true, "an ordinary note");
  r = room(t, [chunk({ type: "knowledge", notKnows: ["나루"] })]); change(r, swap([2])); assert.equal(r.cards[0].stale, true, "a secret");
});
const story = (r, scene = "", preset = "mixed") => plain(ctx.memoryWithCards(r, "산책", 8000, scene, {}, {}, { preset, mode: "auto" }, false, null, false));
test("without a recoverable prefix the unchanged stretches are still told, but not after a deletion", () => {
  const t = talk(), refs = refsOf(t), r = room(t); let g = plain(ctx.addSegment([], "첫 구간에서 종을 울렸다.", refs.slice(0, 4), 5)); r.segments = plain(ctx.addSegment(g, "둘째 구간에서 배를 띄웠다.", refs.slice(4), 6));
  const next = edit(t, 1, 1, () => "[가람]\n전혀 다른 이야기를 시작했다."), e = plain(r); change(e, next); assert.equal(e.narrative.stale, true);
  let s = story(e); assert.match(s.text, /배를 띄웠다/); assert.ok(!s.text.includes("종을 울렸다")); assert.ok(!s.text.includes("언덕을 걸었다"));
  assert.ok(!story(e, "", "legacy").text.includes("배를 띄웠다"));
  const d = plain(r); change(d, t.slice(1)); assert.ok(!story(d).text.includes("배를 띄웠다"));
});
test("the story leaves a secret out while someone who does not know it speaks", () => {
  const t = talk(2), r = room(t, [card({ id: "n", type: "knowledge", title: "구리 열쇠 사연", body: "서랍 안쪽 구리 열쇠는 돌아가신 이모가 남긴 유품이다.", knows: ["가람"], notKnows: ["나루"] })]);
  r.narrative.text = "둘은 언덕을 걸었다. 가람은 서랍 속 구리 열쇠가 이모의 유품이라고 털어놓았다. 저녁에는 비가 내렸다.";
  const away = story(r, "[나루]\n안녕.\n").text; assert.ok(!away.includes("털어놓았다")); assert.match(away, /언덕을 걸었다\. +저녁에는 비가|언덕을 걸었다\.\s*저녁에는 비가/);
  assert.match(story(r, "[가람]\n안녕.\n").text, /털어놓았다/); assert.match(story(r, "[나루]\n안녕.\n", "legacy").text, /털어놓았다/);
  assert.match(r.narrative.text, /털어놓았다/, "the saved story is untouched");
});
const other = () => "[가람]\n전혀 다른 이야기를 시작했다.";
test("a note comes back when its source reads as before, unless it was replaced", () => {
  const t = talk(), refs = refsOf(t), mk = (x = {}, r = {}) => { const o = room(t, [card({ sourceRefs: [refs[4]], ...x })], t.length, r); return o; }, next = edit(t, 4, 1, other);
  let r = mk(); change(r, next); assert.equal(r.cards[0].staleReason, "source-edit"); r.cards = plain(ctx.normalizeCards(r.cards)); assert.equal(r.cards[0].staleReason, "source-edit", "kept in storage"); change(r, t); assert.equal(r.cards[0].stale, false); assert.equal(r.cards[0].staleReason, undefined);
  for (const why of ["revision-rollback", "rebuild"]) { r = mk({ stale: true, staleReason: why }); change(r, t); assert.equal(r.cards[0].stale, true, why); }
  r = mk({ stale: true, updatedAt: 9 }); change(r, t); assert.equal(r.cards[0].stale, false, "blocked before reasons were kept");
  r = mk({ stale: true, updatedAt: 9 }, { fullImport: { completedAt: 9 } }); change(r, t); assert.equal(r.cards[0].stale, true, "replaced by a rebuild");
  r = mk({ stale: true, updatedAt: 9 }, { memoryHistory: [{ id: "h", at: 8, reason: "복원 직전", narrative: { text: "x", refs: [] }, cards: [], segments: [] }] }); change(r, t); assert.equal(r.cards[0].stale, true, "left out by a restore");
  r = mk({ stale: true, updatedAt: 9 }, { memoryHistory: [{ id: "h", at: 8, reason: "복원 직전", narrative: { text: "x", refs: [], stale: true }, cards: [], segments: [] }] }); change(r, t); assert.equal(r.cards[0].stale, false, "set aside by the automatic recovery");
  r = mk({ stale: true, updatedAt: 9 }); r.narrative.refs = refs.slice(0, 3); change(r, t); assert.equal(r.cards[0].stale, true, "not covered yet");
  r = mk({ stale: true, staleReason: "source-edit" }); r.cards.push(plain(ctx.normalizeCards([card({ id: "c2", sourceRefs: [refs[4]] })]))[0]); change(r, t); assert.equal(r.cards[0].stale, true, "a live note already took its place");
});
test("going back to earlier stretches also takes back notes from later turns", () => {
  const t = talk(), refs = refsOf(t), r = room(t, [card({ id: "early", title: "가", sourceRefs: [refs[2]] }), card({ id: "late", title: "나", sourceRefs: [refs[10]] }), card({ id: "grown", title: "다", body: "나중 내용", sourceRefs: [refs[1], refs[11]] }), card({ id: "locked", title: "라", locked: true, sourceRefs: [refs[10]] }), card({ id: "edited", title: "마", sourceRefs: [refs[8]] })]);
  let g = plain(ctx.addSegment([], "첫 구간", refs.slice(0, 8), 5)); r.segments = plain(ctx.addSegment(g, "둘째 구간", refs.slice(8), 6));
  r.memoryHistory = [{ id: "h", at: 3, reason: "x", narrative: { text: "", refs: [] }, cards: plain(ctx.normalizeCards([card({ id: "grown", title: "다", body: "처음 내용", sourceRefs: [refs[1]] })])), segments: [] }];
  const diff = change(r, edit(t, 8, 1, other), true), by = id => r.cards.find(c => c.id === id);
  assert.equal(diff.recovered, 8); assert.equal(by("early").stale, false); assert.deepEqual([by("late").stale, by("late").staleReason], [true, "revision-rollback"]);
  assert.deepEqual([by("grown").stale, by("grown").body, by("grown").sourceRefs], [false, "처음 내용", [refs[1]]]); assert.equal(by("locked").stale, false); assert.equal(by("edited").staleReason, "source-edit");
  change(r, t); assert.equal(by("late").stale, true, "waits for the new summary"); assert.equal(by("edited").stale, false);
});
test("everyday words no longer block, words that flip the story do", () => {
  const long = v => "둘은 언덕 위 식당에서 창밖을 보며 " + v + " 천천히 이야기를 나누고 노을을 바라보았다";
  for (const [a, b] of [["맛있게 먹고", "맛나게 먹고"], ["앞치마를 두르고", "앞치마를 둘르고"], ["배고파 죽겠다며 웃고", "배고파 죽겟다며 웃고"], ["맞춤법을 고치고", "맞춤뻡을 고치고"]]) assert.equal(ctx.isMinorText(long(a), long(b)), true, a);
  for (const [a, b] of [["진짜 반지를 보고", "가짜 반지를 보고"], ["진실을 말하고", "거짓을 말하고"], ["맛있게 먹고", "맛없게 먹고"], ["돈이 있어서 웃고", "돈이 없어서 웃고"], ["네 말이 맞다고 하고", "네 말이 틀리다고 하고"], ["문 앞에 서서", "문 뒤에 서서"], ["그가 살았다고 하고", "그가 죽었다고 하고"]]) assert.equal(ctx.isMinorText(long(a), long(b)), false, a);
});
test("a short sentence that tells the secret is left out, naming the thing is not", () => {
  const r = room(talk(2), [card({ id: "n", type: "knowledge", title: "구리 열쇠 사연", body: "서랍 안쪽 구리 열쇠는 돌아가신 이모가 남긴 유품이다.", knows: ["가람"], notKnows: ["나루"] })]);
  r.narrative.text = "둘은 언덕을 걸었다. 구리 열쇠는 사실 유품이었다. 나루는 구리 열쇠를 주웠다."; const s = story(r, "[나루]\n안녕.\n").text;
  assert.ok(!s.includes("유품이었다")); assert.match(s, /열쇠를 주웠다/); assert.match(story(r, "[가람]\n안녕.\n").text, /유품이었다/);
});
for (const f of failures) console.log("FAIL " + f);
assert.equal(failures.length, 0);
console.log("Small edits rebound, real changes strict, chunk notes, prefix recovery, secrets in the story");
