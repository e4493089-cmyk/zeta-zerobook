/* 1.10.92: small edits of old turns keep the memories, large ones do not; chunk notes, prefix recovery, secrets in the story.
   Fictional data only. */
"use strict";
const assert = require("node:assert/strict");
const { load } = require("./lib/policy-harness.cjs");
const plain = v => JSON.parse(JSON.stringify(v));
let clock = 100, seq = 0;
const ctx = load({ uid: p => p + "-" + ++seq, now: () => ++clock, legacyCards: () => [] }, ["invalidateArchive", "recoverArchivePrefix", "eligibleArchiveTurns", "turnEdits", "editTouch", "editRequest", "applyEditVerdicts", "settleEdits", "addSegment", "captureMemoryRevision", "checkInitialSource", "memoryWithCards", "normalizeInjectionBudget", "normalizeCards", "archiveTurns", "hashText", "noteVersion", "editPlain", "liveTurnIds"]).ctx;
const failures = [], test = (name, fn) => { try { fn(); } catch (e) { failures.push(name + ": " + e.message.split("\n").slice(0, 6).join(" ")); } };
const row = (id, role, text, candidate = "") => ({ id, role, text, spoken: text, candidate, hash: ctx.hashText(JSON.stringify([id, role, text, candidate])) });
const LONG = "[가람]\n강가 언덕을 천천히 걸어 올라가며 낡은 우산을 접었다. 바람이 불어 모자가 날아갈 뻔했지만 웃으며 다시 눌러썼다. " + "돌계단을 한 칸씩 오르자 멀리 등대 불빛이 깜빡였고 갈매기 떼가 지붕 너머로 낮게 날았다. 찻집 문에 달린 풍경이 맑은 소리를 냈다. 주인은 창가 자리를 권하며 따뜻한 담요를 건넸다. 벽난로에서는 장작이 타닥타닥 타올랐고 선반에는 오래된 그림책이 가지런히 꽂혀 있었다. 가람은 의자를 끌어당겨 앉으며 젖은 장갑을 벗어 탁자 위에 올려놓았다. 창밖에서는 배 한 척이 느릿느릿 항구로 들어오고 있었다. 두 사람은 말없이 그 모습을 한참 바라보다가 뜨거운 찻잔을 조심스레 감싸 쥐었다.";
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
// 1.11.4 (decided by the user): no match rate any more; every changed sentence waits for the AI and the story goes on.
test("a changed meaning, number or name is queued, a long rewrite stays strict", () => {
  const base = talk(), pairs = [["약속할게", "약속 못 해"], ["맞아", "아니"], ["O", "X"], ["할게", "못 해"], ["3시에 봐", "5시에 봐"], ["세 시에 만나자고 했어", "네 시에 만나자고 했어"], ["나는 정말 괜찮아 걱정하지 마", "나는 정말 안 괜찮아 걱정하지 마"], ["내일 가람이랑 언덕에서 만날게", "내일 나루랑 언덕에서 만날게"], ["좋아요", "싫어요"], ["우리는 천천히 걸어서 언덕 동쪽 길을 지나 오래된 우물 옆 나무 의자에 앉아 노을을 바라보았어요", "우리는 천천히 걸어서 언덕 서쪽 길을 지나 오래된 우물 옆 나무 의자에 앉아 노을을 바라보았어요"]];
  for (const [a, b] of pairs) {
    const t = edit(base, 4, 0, () => a), refs = refsOf(t), r = room(t, [card({ sourceRefs: [refs[4]] })]); change(r, edit(t, 4, 0, () => b));
    assert.equal(r.narrative.stale, false, a + "→" + b); assert.deepEqual(plain(r.pendingEdits.map(p => [p.old, p.now])), [[[a], [b]]], a + "→" + b);
  }
  for (const fn of [v => v.slice(0, 40), v => v.slice(0, 30) + " 갑자기 문이 열리고 낯선 손님이 들어와 편지를 내밀었다. 모두가 숨을 죽였다.", () => ""]) { const r = room(base); change(r, edit(base, 4, 1, fn)); assert.equal(r.narrative.stale, true, String(fn)); }
});
// 1.11.4 (decided by the user): a rewritten sentence sets aside only what speaks of it.
const LINES = ["아침 시장에서 사과를 골랐다.", "가람은 빨간 목도리를 두르고 있었다.", "주머니에는 구리 열쇠가 들어 있었다.", "둘은 다음 장날에 다시 오기로 약속했다.", "돌아오는 길에는 고양이가 따라왔다."], REPLY = "[가람]\n" + LINES.join(" ");
const long = () => edit(talk(), 4, 1, () => REPLY), scarf = v => v.replace("빨간 목도리를 두르고", "파란 모자를 쓰고");
const notes = refs => [["scarf", "빨간 목도리", "가람이 두르고 다닌다."], ["key", "구리 열쇠", "주머니에 들어 있다."], ["vow", "장날 약속", "다음 장날에 다시 오기로 했다."]].map(([id, title, body]) => card({ id, title, body, sourceRefs: [refs[4]] }));
test("a rewritten sentence sets aside only the notes that speak of it", () => {
  const t = long(), refs = refsOf(t), next = edit(t, 4, 1, scarf), now = refsOf(next), r = room(t, notes(refs)), diff = change(r, next, true), by = id => r.cards.find(c => c.id === id);
  assert.deepEqual(r.cards.map(c => [c.id, c.stale]), [["scarf", true], ["key", false], ["vow", false]]);
  assert.equal(by("scarf").staleReason, "source-edit"); assert.deepEqual(plain(by("key").sourceRefs), [now[4]]); assert.equal(r.narrative.stale, false); assert.deepEqual(plain(r.narrative.refs), now); assert.equal(diff.major.length, 0); assert.deepEqual(plain(r.pendingEdits.map(p => [p.ref, p.from, p.old.length, p.now.length])), [[now[4], refs[4], 1, 1]]);
  change(r, t, true); assert.equal(r.pendingEdits.length, 0); assert.deepEqual(r.cards.map(c => c.stale), [false, false, false], "undoing the edit brings the note back"); assert.deepEqual(plain(r.cards.map(c => c.sourceRefs[0])), [refs[4], refs[4], refs[4]]);
});
test("an added or removed sentence counts as rewritten", () => {
  const t = long(), refs = refsOf(t);
  let r = room(t, notes(refs)); change(r, edit(t, 4, 1, v => v.replace(LINES[2] + " ", ""))); assert.deepEqual(r.cards.map(c => c.stale), [false, true, false]);
  r = room(t, notes(refs)); change(r, edit(t, 4, 1, v => v + " 약속은 없던 일이 되었다.")); assert.deepEqual(r.cards.map(c => c.stale), [false, false, true]);
  r = room(t, notes(refs)); change(r, edit(t, 4, 1, v => v + " 호숫가에서 피리 소리가 들렸다.")); assert.deepEqual(r.cards.map(c => c.stale), [false, false, false]); assert.equal(r.narrative.stale, false); assert.deepEqual(plain(r.pendingEdits[0].now), ["호숫가에서 피리 소리가 들렸다."], "a new event nobody speaks of yet still waits for the AI");
});
test("the story goes on without the sentence about the rewritten one", () => {
  const t = long(), refs = refsOf(t), r = room(t, notes(refs)); r.narrative.text = "둘은 시장에 갔다. 가람은 빨간 목도리를 두르고 나왔다.";
  change(r, edit(t, 4, 1, scarf)); assert.equal(r.narrative.stale, false); assert.deepEqual(r.cards.map(c => c.stale), [true, false, false]);
  for (const preset of ["mixed", "legacy"]) { const told = plain(ctx.memoryWithCards(r, "산책", 8000, "", {}, {}, { preset, mode: "auto" }, false, null, false)).text; assert.match(told, /둘은 시장에 갔다/, preset); assert.ok(!told.includes("목도리를 두르고 나왔다"), preset); }
  assert.match(r.narrative.text, /목도리를 두르고 나왔다/, "the saved story is untouched");
  const old = room(t, [card({ id: "old", source: "legacy", title: "빨간 목도리", body: "가람은 빨간 목도리를 아낀다." })]); change(old, edit(t, 4, 1, scarf)); assert.equal(old.archiveLegacyStale, true);
});
test("rewrites stay strict for a new candidate, another speaker, a secret, a request to keep quiet and a mostly new message", () => {
  const t = long(), refs = refsOf(t), all = (r, next) => { change(r, next); return r.cards.every(c => c.stale) && r.narrative.stale; };
  assert.ok(all(room(t, notes(refs)), edit(t, 4, 1, scarf).map((x, i) => i === 4 ? [x[0], x[1], "other", x[3]] : x)), "candidate");
  assert.ok(all(room(t, notes(refs)), edit(t, 4, 1, v => scarf(v).replace("[가람]", "[나루]"))), "speaker");
  { const u = talk(), at = refsOf(u), r = room(u, [card({ sourceRefs: [at[4]] })]); change(r, edit(u, 4, 1, () => "[가람]\n전혀 다른 이야기를 시작했다.")); assert.ok(r.cards[0].stale && r.narrative.stale, "mostly new"); }
  assert.ok(all(room(t, notes(refs)), edit(t, 4, 1, v => v + " " + "호숫가에서 낯선 피리 소리가 오래도록 들려왔다. ".repeat(9).replace(/들려왔다/g, () => "들려왔다" + ++seq))), "mostly added");
  const s = room(t, [card({ id: "s", type: "knowledge", title: "구리 열쇠 사연", body: "구리 열쇠는 유품이다.", notKnows: ["나루"], sourceRefs: [refs[4]] })]); change(s, edit(t, 4, 1, scarf)); assert.equal(s.cards[0].stale, true, "secret");
  const hush = edit(t, 4, 0, () => "너한테만 말하는 거야. 비밀로 해 줘."), h = room(hush, notes(refsOf(hush))); assert.ok(all(h, edit(hush, 4, 1, scarf)), "keep quiet");
  const b = room(t, notes(refs), 0, { initialBuild: { parts: [refs], next: 0 } }), next = edit(t, 4, 1, scarf); change(b, next); assert.deepEqual(plain(b.initialBuild.parts[0]), refsOf(next), "a running build goes on and the edit is judged afterwards"); assert.equal(b.pendingEdits.length, 1);
});
test("a small edit and a rewrite in the same check do not disturb each other", () => {
  const t = long(), refs = refsOf(t), next = edit(edit(t, 4, 1, scarf), 2, 1, v => v.replace("날아갈 뻔했지만", "날라갈 뻔했지만")), now = refsOf(next);
  const r = room(t, notes(refs).map(c => ({ ...c, sourceRefs: [refs[2], refs[4]] }))); change(r, next);
  assert.deepEqual(plain(r.cards.map(c => [c.stale, ...c.sourceRefs])), [[true, now[2], refs[4]], [false, now[2], now[4]], [false, now[2], now[4]]]);
});
test("secrets and rerolls allow spacing only", () => {
  const t = talk(), refs = refsOf(t), n = card({ type: "knowledge", notKnows: ["나루"], sourceRefs: [refs[4]] }), typo = edit(t, 4, 1, v => v.replace("날아갈", "날라갈")), space = edit(t, 4, 1, v => v.replace("날아갈 뻔", "날아갈뻔"));
  let r = room(t, [n]); change(r, typo); assert.equal(r.cards[0].stale, true);
  r = room(t, [n]); change(r, space); assert.equal(r.cards[0].stale, false);
  const wide = card({ type: "knowledge", title: "구리 열쇠 사연", body: "서랍 안쪽 구리 열쇠는 이모가 남긴 유품이다.", notKnows: ["나루"], evidenceScope: "chunk", sourceRefs: refs });
  r = room(t, [wide]); change(r, typo); assert.equal(r.cards[0].stale, false, "a turn that never speaks of the secret"); assert.equal(r.narrative.stale, false);
  for (const say of ["열쇠 이야기는 나중에 천천히 할게요 알았죠", "서랍 안쪽을 다시 살펴볼까요 천천히요"]) { const u = edit(t, 4, 0, () => say), at = refsOf(u); r = room(u, [{ ...wide, sourceRefs: at }]); change(r, edit(u, 4, 1, v => v.replace("날아갈", "날라갈"))); assert.equal(r.cards[0].stale, false, say); assert.equal(r.pendingEdits.length, 1, "1.11.17: only the changed sentence counts for a note on a whole stretch");
    r = room(u, [{ ...wide, evidenceScope: undefined, sourceRefs: at }]); change(r, edit(u, 4, 1, v => v.replace("날아갈", "날라갈"))); assert.equal(r.cards[0].stale, true, "a note on that very turn stays strict"); }
  const u = edit(t, 4, 0, () => "서랍 안쪽을 다시 살펴볼까요 천천히요"), at = refsOf(u), add = line => { const r = room(u, [{ ...wide, knows: ["가람"], sourceRefs: at }]); change(r, edit(u, 4, 1, v => v + " " + line)); return r.cards[0].stale; };
  assert.equal(add("가람은 노란 우산을 새로 샀다."), false, "an unrelated event of someone who knows");
  for (const line of ["서랍 안쪽 열쇠를 꺼내 보였다.", "나루도 곁에 서 있었다.", "그 이야기를 모두에게 해 버렸다.", "말하지 말라고 했다.", "누군가 문밖에서 엿들었다."]) assert.equal(add(line), true, line);
  assert.equal(add("아이들은 신이 났고 가람은 곧 잠들었다."), false, "not every 들은 is hearing");
  { // 1.11.18: whatever would set the secret aside has to be summarized again, or nothing ever brings it back.
    const r = room(t, [{ ...wide, knows: ["가람"], sourceRefs: refs }]); change(r, edit(t, 4, 1, v => v + " 가람은 이모를 만났다.")); assert.ok(!r.cards[0].stale || r.narrative.stale, "set aside, and nothing pending that could judge it"); }
  { // A secret first told in the new sentence itself is no small edit.
    const r = room(t); change(r, edit(t, 4, 1, v => v + " 가람은 유학 간다는 말을 비밀로 해 달라고 했다.")); assert.equal(r.narrative.stale, true); }
  { const v = edit(u, 4, 1, x => x + " 가람은 문가에 서 있었다."), w = refsOf(v), q = room(v, [{ ...wide, knows: ["가람"], sourceRefs: w }]); change(q, u); assert.equal(q.cards[0].stale, true, "one who knows is no longer there"); }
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
test("a short sentence that tells the secret is left out, naming the thing is not", () => {
  const r = room(talk(2), [card({ id: "n", type: "knowledge", title: "구리 열쇠 사연", body: "서랍 안쪽 구리 열쇠는 돌아가신 이모가 남긴 유품이다.", knows: ["가람"], notKnows: ["나루"] })]);
  r.narrative.text = "둘은 언덕을 걸었다. 구리 열쇠는 사실 유품이었다. 나루는 구리 열쇠를 주웠다."; const s = story(r, "[나루]\n안녕.\n").text;
  assert.ok(!s.includes("유품이었다")); assert.match(s, /열쇠를 주웠다/); assert.match(story(r, "[가람]\n안녕.\n").text, /유품이었다/);
});
// ---- judging the queued sentences ----
const JOB = ["[나루]", "나는 커서 의사가 될 거야.", "아침에는 빵을 구웠다.", "낡은 자전거를 고쳤다.", "우체통에 편지를 넣었다."].join(" ").replace("] ", "]\n"), painter = v => v.replace("의사가", "화가가");
function dream(extra = [], x = {}) {
  const t = edit(talk(), 4, 1, () => JOB), refs = refsOf(t), text = "둘은 빵집에서 만났다. 나루는 의사가 되겠다고 말했다. 저녁에는 편지를 부쳤다.";
  const r = room(t, [card({ id: "job", type: "character", title: "나루의 꿈", body: "아픈 사람을 돌보고 싶어 한다.", sourceRefs: [refs[4]] }), card({ id: "bike", title: "자전거 수리", body: "낡은 자전거를 고쳤다.", sourceRefs: [refs[4]] }), ...extra.map(c => ({ ...c, sourceRefs: [refs[4]] }))], t.length, x);
  r.narrative.text = text; r.segments = plain(ctx.addSegment([], text, refs, 5)); const next = edit(t, 4, 1, painter); change(r, next);
  return { r, now: refsOf(next), t };
}
const answer = (job, by, more = {}) => ({ memories: job.cards.map((c, i) => ({ n: i + 1, ...(by[c.id] || { verdict: "keep" }) })), new: job.fresh.map((_, i) => job.rows.length ? { n: i + 1, verdict: "told", after: 1 } : { n: i + 1, verdict: "skip" }), add: null, ...more, story: [...job.rows.map((_, i) => ({ n: i + 1, verdict: "keep" })).filter(x => !(more.story || []).some(y => y.n === x.n)), ...(more.story || []).map(x => ({ verdict: x.change ? "fix" : "drop", ...x }))] });
const nth = (job, re) => job.rows.findIndex(x => re.test(x)) + 1;
test("the request carries every note of the turn and the sentences of its stretch, never a secret", () => {
  const { r } = dream([card({ id: "s", type: "knowledge", title: "다락방 상자", body: "상자에는 오래된 지도가 있다.", notKnows: ["다온"] })]), job = ctx.editRequest(r);
  assert.deepEqual(plain(job.cards.map(c => c.id).sort()), ["bike", "job"], "a note in other words is asked about too"); assert.equal(job.rows.length, 3);
  assert.match(job.prompt, /전: 나는 커서 의사가 될 거야\.\n {3}후: 나는 커서 화가가 될 거야\./); assert.ok(!job.prompt.includes("지도")); assert.match(job.prompt, new RegExp("EACH of these numbers: " + nth(job, /의사/) + ";"), "related sentences have to be answered"); assert.doesNotMatch(job.prompt, /\d\. \*/, "no mark that could be copied into the story"); assert.match(job.prompt, /1\. 둘은 빵집/); assert.equal(r.cards.find(c => c.id === "s").stale, true, "a secret always waits");
});
test("keep, fix and drop are applied and can be undone", () => {
  const { r, now } = dream([card({ id: "white", title: "흰 가운", body: "의사 가운을 사 두었다." })]), job = ctx.editRequest(r), by = id => r.cards.find(c => c.id === id);
  assert.equal(by("white").stale, true); assert.equal(by("job").stale, false);
  const done = ctx.applyEditVerdicts(r, job, answer(job, { job: { verdict: "fix", change: [["아픈 사람을 돌보고", "그림을 그리며 살고"]] }, white: { verdict: "drop" } }, { story: [{ n: nth(job, /의사/), change: [["의사가", "화가가"]] }] }), 900);
  assert.deepEqual(plain(done), { fixed: 1, moved: 1, asked: 0, story: 1 }); assert.equal(by("job").body, "그림을 그리며 살고 싶어 한다."); assert.deepEqual([by("white").availability, !!by("white").deleted, by("white").stale], ["archived", false, false]);
  assert.match(r.narrative.text, /빵집에서 만났다\. 나루는 화가가 되겠다고 말했다\. 저녁에는/); assert.match(r.segments[0].text, /화가가 되겠다고/); assert.equal(r.pendingEdits.length, 0); assert.deepEqual(plain(by("bike").sourceRefs), [now[4]]);
  assert.equal(r.memoryHistory[0].reason, "원문 수정 반영 전"); assert.equal(r.memoryHistory[0].cards.find(c => c.id === "job").body, "아픈 사람을 돌보고 싶어 한다."); assert.match(r.memoryHistory[0].narrative.text, /의사가 되겠다고/);
});
test("a kept note comes back, locked and hand-written ones are never rewritten", () => {
  const mk = (id, x) => card({ id, title: "의사 " + id, body: "의사 이야기다.", ...x }), { r, now } = dream([mk("plain", {}), mk("lock", { locked: true }), mk("hand", { source: "memory-manual" })]), job = ctx.editRequest(r), by = id => r.cards.find(c => c.id === id);
  assert.deepEqual(["plain", "lock", "hand"].map(id => by(id).stale), [true, true, true]);
  const done = ctx.applyEditVerdicts(r, job, answer(job, { lock: { verdict: "fix", change: [["의사 이야기", "화가 이야기"]] }, hand: { verdict: "drop" } }), 900);
  assert.equal(done.asked, 2); assert.deepEqual([by("plain").stale, by("lock").stale, by("hand").stale], [false, true, true]); assert.equal(by("lock").body, "의사 이야기다."); assert.equal(by("hand").availability, "active"); assert.deepEqual(plain(by("plain").sourceRefs), [now[4]]);
});
test("an added event is told, a removed one is taken out", () => {
  let { r } = dream(), job = ctx.editRequest(r); ctx.applyEditVerdicts(r, job, answer(job, {}, { story: [{ n: nth(job, /의사/) }], add: { after: nth(job, /편지/), text: "나루는 이젤을 새로 샀다." } }), 900);
  assert.equal(r.narrative.text, "둘은 빵집에서 만났다. 저녁에는 편지를 부쳤다. 나루는 이젤을 새로 샀다."); assert.equal(r.segments[0].text, r.narrative.text);
  ({ r } = dream()); job = ctx.editRequest(r); const n = nth(job, /의사/); ctx.applyEditVerdicts(r, job, answer(job, {}, { story: [{ n, change: [["의사가 되겠다고 말했다", "화가를 꿈꾼다"]] }], add: { after: n, text: "나루는 이젤을 새로 샀다." } }), 900); assert.match(r.narrative.text, /화가를 꿈꾼다\. 나루는 이젤을 새로 샀다\. 저녁에는/);
});
test("a fix that drops what the edit was not about is refused", () => {
  const { r } = dream(), job = ctx.editRequest(r), n = nth(job, /의사/), was = JSON.stringify(r);
  assert.equal(ctx.applyEditVerdicts(r, job, answer(job, {}, { story: [{ n, change: [["나루는 의사가 되겠다고 말했다", "화가다"]] }] }), 900), null); assert.equal(ctx.applyEditVerdicts(r, job, answer(job, { job: { verdict: "fix", change: [["아픈 사람을 돌보고 싶어 한다", "그린다"]] } }), 900), null);
  assert.equal(ctx.applyEditVerdicts(r, job, { ...answer(job, {}), story: [] }, 900), null, "a related sentence left out of the answer"); assert.equal(JSON.stringify(r), was);
});
test("a broken or incomplete answer changes nothing", () => {
  const { r } = dream([card({ id: "white", title: "흰 가운", body: "의사 가운을 사 두었다." })]), job = ctx.editRequest(r), was = JSON.stringify(r), white = job.cards.findIndex(c => c.id === "white") + 1;
  for (const v of [null, {}, { memories: [] }, answer(job, { white: { verdict: "maybe" } }), answer(job, { white: { verdict: "fix" } }), answer(job, { white: { verdict: "fix", change: [["의사", "가".repeat(400)]] } }), answer(job, {}, { story: job.rows.map((_, i) => ({ n: i + 1 })) }), answer(job, {}, { story: [{ n: 1, change: [["빵집", "가".repeat(400)]] }, { n: 2, change: [["없는 말", "화가"]] }] })]) { assert.equal(ctx.applyEditVerdicts(r, job, v, 900), null); assert.equal(JSON.stringify(r), was); }
  assert.ok(ctx.applyEditVerdicts(r, job, { ...answer(job, {}), memories: [{ n: white, verdict: "keep" }] }, 900), "only the paused ones have to be answered");
});
test("edits of one turn are merged and an edit taken back leaves nothing behind", () => {
  const { r, t, now } = dream([card({ id: "white", title: "흰 가운", body: "의사 가운을 사 두었다." })]), again = edit(t, 4, 1, v => v.replace("의사가", "가수가")), white = () => r.cards.find(c => c.id === "white");
  change(r, again); assert.equal(r.pendingEdits.length, 1); assert.deepEqual(plain([r.pendingEdits[0].old, r.pendingEdits[0].now]), [["나는 커서 의사가 될 거야."], ["나는 커서 가수가 될 거야."]]); assert.equal(white().stale, true);
  change(r, edit(t, 4, 1, v => v.replace("빵을 구웠다.", "빵을 구웠다!"))); assert.equal(r.pendingEdits.length, 0, "back to the first text, apart from punctuation"); assert.equal(white().stale, false); assert.equal(r.narrative.stale, false);
  const d = dream(); change(d.r, d.t.filter((_, i) => i !== 4)); assert.equal(d.r.pendingEdits.length, 0, "a deleted turn is not asked about");
});
test("only the words that changed count, and a swapped person sets the notes about them aside", () => {
  const speak = (old, now) => ctx.editTouch({ old: [old], now: [now] }, ["가람", "나루", "다온"]);
  const red = speak("가람은 빨간 목도리를 두르고 있었다.", "가람은 파란 목도리를 두르고 있었다."); assert.equal(red("가람은 빨간 목도리를 아낀다.", "겨울 차림"), true); assert.equal(red("목도리는 이모의 선물이다.", "겨울 차림"), false); assert.equal(red("빨간 사과를 땄다."), false); assert.equal(red("가람은 빨간 목도리를 둘렀다."), true);
  const who = speak("가람이 그랬어.", "나루가 그랬어."); assert.equal(who("가람이 창문을 깼다.", "깨진 창문"), true); assert.equal(who("다온이 창문을 닦았다.", "깨끗한 창문"), false);
});
// ---- found in review of 1.11.5 ----
test("a secret stays out of the request when its turn is edited a second time", () => {
  const { r, t } = dream([card({ id: "s", type: "knowledge", title: "다락방 상자", body: "상자에는 오래된 지도가 있다.", notKnows: ["다온"] })]); assert.equal(r.pendingEdits.length, 1, "the first edit is about something else"); assert.equal(r.cards.find(c => c.id === "s").stale, true);
  change(r, edit(t, 4, 1, v => painter(v).replace("우체통에 편지를 넣었다.", "다락방 상자에서 지도를 꺼냈다."))); assert.equal(r.pendingEdits.length, 0); assert.equal(r.narrative.stale, true, "strict, as when the first edit speaks of the secret");
});
test("paused notes that did not fit keep their turn queued", () => {
  const { r } = dream(Array.from({ length: 45 }, (_, i) => card({ id: "w" + i, title: "의사 " + i, body: "의사 이야기 " + i }))); let job = ctx.editRequest(r); assert.equal(job.cards.length, 40);
  assert.ok(ctx.applyEditVerdicts(r, job, answer(job, {}), 900)); assert.equal(r.pendingEdits.length, 1); job = ctx.editRequest(r); assert.ok(ctx.applyEditVerdicts(r, job, answer(job, {}), 901)); assert.equal(r.pendingEdits.length, 0); assert.ok(r.cards.every(c => !c.stale));
});
test("an event no sentence stands next to is told at the end", () => {
  const { r } = dream(), text = r.narrative.text; let job = ctx.editRequest(r); ctx.applyEditVerdicts(r, job, answer(job, {}, { add: { after: 99, text: "나루는 이젤을 새로 샀다." } }), 900); assert.equal(r.narrative.text, text + "\n\n나루는 이젤을 새로 샀다."); assert.match(r.segments[0].text, /이젤을 새로 샀다\.$/);
  const e = dream().r; e.narrative.text = "짧다."; e.segments = []; job = ctx.editRequest(e); assert.equal(job.rows.length, 0); ctx.applyEditVerdicts(e, job, answer(job, {}, { add: { after: null, text: "나루는 이젤을 새로 샀다." } }), 900); assert.match(e.narrative.text, /^짧다\.\n\n나루는 이젤을/);
});
test("a shorter text passes only when what is gone was taken out by the edit", () => {
  const go = (line, old, now, ...pairs) => { const t = edit(talk(), 4, 1, () => "[나루]\n" + old + " 아침에는 빵을 구웠다. 낡은 자전거를 고쳤다."), refs = refsOf(t), r = room(t); r.narrative.text = line; r.segments = plain(ctx.addSegment([], line, refs, 5)); change(r, edit(t, 4, 1, v => v.replace(old, now))); const job = ctx.editRequest(r); return !!ctx.applyEditVerdicts(r, job, { memories: [], story: [{ n: 1, verdict: "fix", change: pairs }], new: job.fresh.map((_, i) => ({ n: i + 1, verdict: "told", after: 1 })), add: null }, 900); };
  const line = "마당에서 별을 구경하며 이야기를 나누고, 다음 날 저녁 숙소를 떠나며 여행을 돌아본다.";
  assert.equal(go(line, "저녁 햇살이 숙소에 들었다.", "새벽 햇살이 숙소에 들었다.", ["마당에서 별을 구경하며 이야기를 나누고, 다음 날 저녁", "새벽에"]), false, "other parts were dropped");
  assert.equal(go("둘은 장터에서 풍선을 터뜨리고 인형을 얻은 뒤 국수를 먹었다.", "둘은 장터에서 풍선을 터뜨리고 인형을 얻었다.", "둘은 장터에 갔다.", ["풍선을 터뜨리고 인형을 얻은 뒤 ", ""]), true, "the edit took that part out");
});
// ---- seen in a real room with a small model ----
test("words that occur twice must be told apart, and only those are replaced", () => {
  const line = "아침에 별을 보며 걷고, 다음 날 아침 숙소를 떠났다.", go = change => { const t = edit(talk(), 4, 1, () => "[나루]\n아침 햇살이 숙소에 들었다. 낡은 자전거를 고쳤다."), refs = refsOf(t), r = room(t); r.narrative.text = line; r.segments = plain(ctx.addSegment([], line, refs, 5)); change0(r, t); const job = ctx.editRequest(r), done = ctx.applyEditVerdicts(r, job, { memories: [], story: [{ n: 1, verdict: "fix", change }], new: job.fresh.map((_, i) => ({ n: i + 1, verdict: "told", after: 1 })), add: null }, 900); return done ? r.narrative.text : null; }, change0 = (r, t) => change(r, edit(t, 4, 1, v => v.replace("아침 햇살", "저녁 햇살")));
  assert.equal(go([["아침", "저녁"]]), null); assert.equal(go([["다음 날 아침", "다음 날 저녁"]]), "아침에 별을 보며 걷고, 다음 날 저녁 숙소를 떠났다.");
});
test("a fixed note takes its title and keywords along", () => {
  const { r } = dream([card({ id: "white", title: "의사 가운", body: "흰 가운을 사 두었다.", keywords: "의사,가운" })]), job = ctx.editRequest(r); ctx.applyEditVerdicts(r, job, answer(job, { white: { verdict: "fix", change: [["의사", "화가"], ["흰 가운", "앞치마"]] } }), 900);
  const c = r.cards.find(x => x.id === "white"); assert.deepEqual([c.title, c.body, c.keywords], ["화가 가운", "앞치마을 사 두었다.", "화가,가운"]);
});
test("the last try keeps what is usable and leaves the turn queued", () => {
  const { r } = dream([card({ id: "white", title: "흰 가운", body: "의사 가운을 사 두었다." })]), job = ctx.editRequest(r), n = nth(job, /의사/), half = answer(job, { white: { verdict: "fix", change: [["없는 말", "화가"]] } }, { story: [{ n, change: [["의사가", "화가가"]] }], add: { after: n, text: "나루는 이젤을 새로 샀다." } });
  assert.equal(ctx.applyEditVerdicts(r, job, half, 900), null); assert.deepEqual(plain(job.bad), ["memory " + (job.cards.findIndex(c => c.id === "white") + 1) + " (not exactly once in it: 없는 말)"]); assert.deepEqual(plain(job.where), ["흰 가운…"]);
  assert.ok(ctx.applyEditVerdicts(r, job, half, 900, true)); assert.match(r.narrative.text, /화가가 되겠다고/); assert.doesNotMatch(r.narrative.text, /이젤/, "a new event waits for a complete answer"); assert.equal(r.pendingEdits.length, 1); assert.equal(r.cards.find(c => c.id === "white").stale, true);
  const again = ctx.editRequest(r); assert.ok(ctx.applyEditVerdicts(r, again, answer(again, { white: { verdict: "drop" } }), 901)); assert.equal(r.pendingEdits.length, 0);
});
test("a text that already says the right thing counts as kept", () => {
  const { r } = dream([card({ id: "white", title: "흰 가운", body: "화가 가운을 사 두었다." })]); r.narrative.text = r.narrative.text.replace("의사가", "화가가"); const job = ctx.editRequest(r), n = nth(job, /화가/), was = r.narrative.text;
  const done = ctx.applyEditVerdicts(r, job, answer(job, { white: { verdict: "fix", change: [["의사", "화가"]] } }, { story: [{ n, change: [["의사가", "화가가"]] }] }), 900);
  assert.deepEqual(plain(done), { fixed: 0, moved: 0, asked: 0, story: 0 }); assert.equal(r.narrative.text, was); assert.equal(r.pendingEdits.length, 0);
});
test("an edit taken back after a part of it was applied is judged again", () => {
  const { r, t } = dream([card({ id: "white", title: "흰 가운", body: "의사 가운을 사 두었다." })]), job = ctx.editRequest(r), n = nth(job, /의사/);
  ctx.applyEditVerdicts(r, job, answer(job, { white: { verdict: "maybe" } }, { story: [{ n, change: [["의사가", "화가가"]] }] }), 900, true); assert.match(r.narrative.text, /화가가 되겠다고/); assert.equal(r.pendingEdits.length, 1);
  change(r, t); assert.equal(r.pendingEdits.length, 1, "the applied part has to go back too"); assert.deepEqual(plain([r.pendingEdits[0].old, r.pendingEdits[0].now]), [["나는 커서 화가가 될 거야."], ["나는 커서 의사가 될 거야."]]);
  const back = ctx.editRequest(r); assert.ok(ctx.applyEditVerdicts(r, back, answer(back, {}, { story: [{ n: nth(back, /화가/), change: [["화가가", "의사가"]] }] }), 901)); assert.match(r.narrative.text, /의사가 되겠다고/); assert.equal(r.pendingEdits.length, 0); assert.ok(r.cards.every(c => !c.stale));
});
test("a wrongly copied word does not pass a text that is still wrong", () => {
  const { r } = dream([card({ id: "white", title: "흰 가운", body: "화가 나서 의사 가운을 벗었다." })]), job = ctx.editRequest(r), n = nth(job, /의사/), was = r.narrative.text;
  assert.equal(ctx.applyEditVerdicts(r, job, answer(job, { white: { verdict: "fix", change: [["의사를", "화가"]] } }, { story: [{ n, change: [["의사가", "화가가"]] }] }), 900), null); assert.equal(job.bad.length, 1); assert.equal(r.narrative.text, was); assert.equal(r.cards.find(c => c.id === "white").stale, true);
});
test("pairs are replaced together, overlapping ones are refused", () => {
  const swap = body => { const { r } = dream([card({ id: "white", title: "흰 가운", body })]), job = ctx.editRequest(r), n = nth(job, /의사/); return { r, job, n }; };
  let { r, job, n } = swap("의사 민수는 서우를 불렀다.");
  assert.ok(ctx.applyEditVerdicts(r, job, answer(job, { white: { verdict: "fix", change: [["민수", "서우"], ["서우", "도윤"]] } }, { story: [{ n, change: [["의사가", "화가가"]] }] }), 900)); assert.equal(r.cards.find(c => c.id === "white").body, "의사 서우는 도윤를 불렀다.");
  ({ r, job, n } = swap("의사 민수는 서우를 불렀다."));
  assert.equal(ctx.applyEditVerdicts(r, job, answer(job, { white: { verdict: "fix", change: [["의사 민수", "화가 민수"], ["민수는", "서우는"]] } }, { story: [{ n, change: [["의사가", "화가가"]] }] }), 900), null);
});
const later = [];
later.push(["the request is sent once, retried once and never applied over a change made meanwhile", async () => {
  const go = async (replies, x = {}, meanwhile = null) => {
    const { r } = dream(), asked = [], rooms = { r: { ...r, ...x.room } }; let saves = 0;
    const c = load({ uid: p => p + "-" + ++seq, now: () => ++clock, legacyCards: () => [], getSettings: async () => ({ reviewCards: !!x.review }), getSecrets: async () => ({}), selectedApiKey: () => x.key ?? "k", getState: async () => JSON.parse(JSON.stringify({ rooms })), saveState: async s => { saves++; Object.assign(rooms, s.rooms); }, hostRoomId: () => "r", traceDiag() {}, askAI: async p => { asked.push(p); meanwhile?.(rooms.r); const v = replies.shift(); if (v instanceof Error) throw v; return v; } }, ["settleEdits"]).ctx;
    let said, error; try { said = await c.settleEdits("r", x.manual); } catch (e) { error = e; } return { said, error, prompts: asked, asked: asked.length, saves, room: rooms.r };
  };
  const good = JSON.stringify({ memories: [{ n: 1, verdict: "keep" }, { n: 2, verdict: "keep" }], story: [1, 2, 3].map(n => ({ n, verdict: "keep" })), new: [{ n: 1, verdict: "told", after: 2 }], add: null });
  let o = await go([good]); assert.deepEqual([o.asked, o.saves, o.room.pendingEdits.length], [1, 1, 0]); assert.match(o.said, /바꿀 기억이 없어요/);
  o = await go([JSON.stringify({ memories: [], story: [] }), good]); assert.deepEqual([o.asked, o.saves], [2, 1]); assert.match(o.prompts[1], /could not be used for .*story 2/); o = await go(["아무 말", good]); assert.deepEqual([o.asked, o.saves], [2, 1]);
  o = await go(["아무 말", "{}"]); assert.deepEqual([o.asked, o.saves, o.room.pendingEdits.length, o.room.pendingEdits[0].tries], [2, 1, 1, 1]); assert.match(o.said, /다음 요약 때/);
  const tried = n => ({ pendingEdits: dream().r.pendingEdits.map(p => ({ ...p, tries: n })) });
  o = await go(["{}", "{}"], { room: tried(1) }); assert.equal(o.room.pendingEdits[0].tries, 2); assert.match(o.said, /지금 확인/);
  o = await go([good], { room: tried(2) }); assert.deepEqual([o.asked, o.said], [0, ""], "no more automatic tries"); o = await go([good], { room: tried(2), manual: true }); assert.deepEqual([o.asked, o.room.pendingEdits.length], [1, 0]);
  o = await go([Object.assign(Error("네트워크 오류"))]); assert.ok(o.error); assert.deepEqual([o.asked, o.saves, o.room.pendingEdits.length], [1, 0, 1]);
  o = await go([good], {}, r => { r.narrative.updatedAt++; }); assert.deepEqual([o.saves, o.room.pendingEdits.length], [0, 1]);
  o = await go([good], { review: true }); assert.equal(o.asked, 0); o = await go([good], { review: true, manual: true }); assert.equal(o.asked, 1);
  o = await go([good], { key: "" }); assert.equal(o.asked, 0); assert.match(o.said, /직접 확인/);
  o = await go([good], { room: { archiveDraft: { stale: false } } }); assert.equal(o.asked, 0);
}]);
later.push(["a list left out because it would be empty does not spoil the answer", async () => {
  const mk = () => { const { r } = dream(); r.cards = []; const j = ctx.editRequest(r); assert.equal(j.cards.length, 0); const a = answer(j, {}); delete a.memories; return { r, j, a }; };
  let o = mk(); assert.ok(ctx.applyEditVerdicts(o.r, o.j, { ...o.a, new: [{ n: 1, verdict: "add", text: "나루는 이젤을 새로 샀다.", after: 1 }] }, 900)); assert.match(o.r.narrative.text, /이젤을 새로 샀다/); assert.equal(o.r.pendingEdits.length, 0);
  o = mk(); for (const v of [null, {}, [], { memories: "x" }]) assert.equal(ctx.applyEditVerdicts(o.r, o.j, v, 900, true), null);
}]);
later.push(["every new sentence needs an answer, several can be added, a skipped one is said", async () => {
  const mk = () => { const { r } = dream(), j = ctx.editRequest(r); return { r, j, go: (list, last) => ctx.applyEditVerdicts(r, j, { ...answer(j, {}), new: list }, 900, last) }; };
  let o = mk(); assert.equal(o.j.fresh.length, 1);
  for (const list of [undefined, [], [{ n: 1 }], [{ n: 1, verdict: "add", text: "" }], [{ n: 1, verdict: "told" }], [{ n: 1, verdict: "told", after: 99 }]]) { o = mk(); assert.equal(o.go(list), null, JSON.stringify(list)); assert.match(o.j.bad.join(), /^new 1 /); assert.ok(o.go(list, true), "the last try does not hang on it"); assert.equal(o.r.pendingEdits.length, 0); }
  o = mk(); o.j.fresh.push({ text: "둘째 새 문장이다.", ref: o.j.fresh[0].ref }, { text: "셋째 새 문장이다.", ref: o.j.fresh[0].ref });
  const done = o.go([{ n: 1, verdict: "add", text: "나루는 이젤을 샀다.", after: 3 }, { n: 2, verdict: "add", text: "둘은 여행을 약속했다.", after: 3 }, { n: 3, verdict: "add", text: "둘은 표를 샀다.", after: null }]);
  assert.equal(o.r.narrative.text, "둘은 빵집에서 만났다. 나루는 의사가 되겠다고 말했다. 저녁에는 편지를 부쳤다. 나루는 이젤을 샀다. 둘은 여행을 약속했다.\n\n둘은 표를 샀다."); assert.equal(o.r.segments[0].text, o.r.narrative.text); assert.equal(done.skipped, undefined);
  o = mk(); const text = o.r.narrative.text; assert.equal(o.go([{ n: 1, verdict: "skip" }]).skipped, 1); assert.equal(o.r.narrative.text, text);
  const stale = mk().r; stale.narrative.stale = true; assert.equal(ctx.editRequest(stale).fresh.length, 0, "an outdated story takes no new line");
}]);
later.push(["1.11.20: a secret given away without a name is strict, also in a turn that does not mention it", async () => {
  const rows = (a, b) => [["이건 비밀인데, 나 가을에 물결시로 이사 가기로 했어. 다온결한테는 말하지 마.", "알았어."], ["안녕.", a], ["안녕.", b]].flatMap(([u, x], i) => [{ id: "u" + i, role: "user", text: u, hash: "h" + u.length + u.slice(-3) }, { id: "a" + i, role: "assistant", text: x, hash: "h" + x.length + x.slice(-3) }]);
  const light = (a, b, a2, b2) => { const was = rows(a, b), refs = ctx.archiveTurns(was).map(t => t.ref); return ctx.turnEdits({ participantNames: ["가람솔", "나루빛", "다온결"], cards: [card({ id: "s", type: "knowledge", title: "가람솔의 비밀", body: "가을에 물결시로 이사 가기로 했다.", people: ["가람솔", "나루빛"], knows: ["가람솔", "나루빛"], notKnows: ["다온결"], sourceRefs: refs, evidenceScope: "chunk" })] }, was, rows(a2, b2)).edits.length > 0; };
  const rest = " 골목 끝 가게에는 불이 켜져 있었고 고양이 한 마리가 담장 위에서 하품을 했다. 멀리서 기차 소리가 들려왔다가 천천히 사라졌다.", talk = "가을 이사 준비는 잘 돼?" + rest + " ", cafe = "문을 열자 종이 울렸다." + rest + " ";
  for (const to of ["사실 모두에게 다 말해 버렸어.", "이제 둘 다 다 알아.", "사실 그 애도 이미 알아.", "결국 그걸 폭로해 버렸다."]) assert.equal(light(talk + "조용히 걷자.", "좋아.", talk + to, "좋아."), false, to);
  assert.equal(light(talk, cafe + "커피 마시자.", talk, cafe + "방금 모두에게 다 말해 버렸어."), false, "a turn without a word of the secret");
  assert.equal(light(talk + "조용히 걷자.", "좋아.", talk + "우산을 쓰고 걷자.", "좋아."), true, "unrelated, same turn"); assert.equal(light(talk, cafe + "커피 마시자.", talk, cafe + "홍차를 마시자."), true);
}]);
later.push(["1.11.20: a corrected sentence is not told twice, and one round takes whole turns", async () => {
  const LINE = "나루는 이젤을 새로 샀다.", go = (text, more) => { const { r } = dream(), j = ctx.editRequest(r), n = nth(j, /의사/); j.fresh.push({ text: LINE, ref: j.fresh[0].ref }); ctx.applyEditVerdicts(r, j, answer(j, {}, { story: [{ n, change: [["의사가", "화가가"]] }], new: [{ n: 1, verdict: "add", text, after: n }, { n: 2, verdict: "add", text: LINE, after: n }], ...more }), 900); return r.narrative.text; };
  let t = go("나루는 커서 화가가 되겠다고 선언했다."); assert.doesNotMatch(t, /선언/); assert.match(t, /이젤/); assert.match(go("나루는 화가 모임에 들어갔다."), /모임에 들어갔다/, "another event stays");
  assert.doesNotMatch(go("나루는 화가 모임에 들어갔다.", { add: { after: 1, text: "나루는 새 이젤을 구입했다." } }), /구입/, "the old form only when the new one adds nothing");
  const { r } = dream(), p = r.pendingEdits[0], many = n => Array.from({ length: n }, (_, i) => "새 문장 번호 " + i + "번이다."); r.pendingEdits = [12, 6, 6, 1].map((n, i) => ({ ...p, turnId: "x" + i, ref: "x" + i + ":h", now: many(n) }));
  let j = ctx.editRequest(r); assert.equal(j.edits.length, 2); assert.equal(j.fresh.length, 18); r.pendingEdits = [{ ...p, now: many(25) }]; j = ctx.editRequest(r); assert.equal(j.edits.length, 1); assert.equal(j.fresh.length, 20);
}]);
later.push(["1.11.21: taking a sentence out leaves alone what the turn still tells", async () => {
  const REST = "아침에 강가 정자에서 만나 주먹밥과 보리차를 나누었다. 둘은 뒷산 소풍을 준비했다.", CUT = "둘은 첫날 등대 옆 오두막에서 자기로 정했다.";
  const go = (now, by, lines) => { const t = edit(talk(), 4, 1, () => "[나루]\n" + REST + " " + CUT), refs = refsOf(t), r = room(t, [["now", "강가 정자에서 만나 주먹밥과 보리차를 나누며 소풍을 준비하고 있다."], ["hut", "첫날 등대 옆 오두막에서 잔다."], ["sea", "바다 냄새를 맡으며 잠들 생각에 들떠 있다."]].map(([id, body]) => card({ id, title: id, body, sourceRefs: [refs[4]] })), t.length);
    r.narrative.text = "둘은 강가 정자에서 만나 주먹밥을 나누었다. 둘은 첫날 등대 옆 오두막에서 자기로 했다. 저녁에는 편지를 부쳤다. 밤에는 별을 보았다. 나루는 피리를 불었다."; r.segments = plain(ctx.addSegment([], r.narrative.text, refs, 5)); change(r, edit(t, 4, 1, () => "[나루]\n" + now));
    const j = ctx.editRequest(r); assert.ok(ctx.applyEditVerdicts(r, j, answer(j, Object.fromEntries(by.map(k => [k, { verdict: "drop" }])), { story: lines.map(x => ({ n: nth(j, x) })).filter(x => x.n) }), 900)); return { r, j, on: id => r.cards.find(c => c.id === id).availability !== "archived" }; };
  let { r, j, on } = go(REST, ["now", "hut", "sea"], [/정자/, /오두막/]);
  assert.match(j.prompt, /후: \(지움/); assert.deepEqual(["now", "hut", "sea"].map(on), [true, false, false], "told by the turn / taken out / in other words"); assert.equal(r.narrative.text, "둘은 강가 정자에서 만나 주먹밥을 나누었다. 저녁에는 편지를 부쳤다. 밤에는 별을 보았다. 나루는 피리를 불었다."); assert.equal(r.cards.find(c => c.id === "now").stale, false);
  ({ on } = go(REST + " 하지만 소풍은 취소되었다.", ["now"], [])); assert.equal(on("now"), false, "something new can make it wrong");
}]);
later.push(["1.11.26: a sentence was only added and the answer leaves out the old ones", async () => {
  const PLAN = "내일 강가 정자에서 만나 소풍을 가자.", NO = "나루는 갑자기 일이 생겨 내일 강가 소풍을 못 가게 되었다.", make = (from, to) => { const t = edit(talk(), 4, 1, () => "[나루]\n" + from), refs = refsOf(t), r = room(t, [], t.length);
    r.narrative.text = "둘은 빵집에 들렀다. 둘은 내일 강가 정자에서 만나 소풍을 가기로 했다. 밤에는 별을 보았다."; r.segments = plain(ctx.addSegment([], r.narrative.text, refs, 5)); change(r, edit(t, 4, 1, () => "[나루]\n" + to)); return { r, j: ctx.editRequest(r) }; };
  let { r, j } = make(PLAN, PLAN + " " + NO), text = r.narrative.text; const says = { memories: [], story: [], new: [{ n: 1, verdict: "add", text: NO, after: nth(j, /정자/) }] };
  assert.ok(j.must.some(Boolean)); assert.equal(ctx.applyEditVerdicts(r, j, says, 900), null, "asked once more first"); assert.equal(r.narrative.text, text);
  assert.ok(ctx.applyEditVerdicts(r, j, says, 900, true)); assert.equal(r.narrative.text, "둘은 빵집에 들렀다. 둘은 내일 강가 정자에서 만나 소풍을 가기로 했다. " + NO + " 밤에는 별을 보았다."); assert.equal(r.pendingEdits.length, 0);
  ({ r, j } = make(PLAN, PLAN + " " + NO)); const odd = { ...says, story: [{ n: nth(j, /정자/), verdict: "fix", change: [["없는 말", "다른 말"]] }] };
  assert.equal(ctx.applyEditVerdicts(r, j, odd, 900), null, "an unusable correction is asked about once more"); assert.equal(ctx.applyEditVerdicts(r, j, { ...odd, new: [] }, 900, true), null, "and is not a silent yes: the new sentence needs an answer"); assert.equal(r.narrative.text, text);
  assert.ok(ctx.applyEditVerdicts(r, j, odd, 900, true), "1.11.28: nothing was removed, so the old sentence stays and the new one goes in"); assert.equal(r.narrative.text, text.replace(" 밤에는", " " + NO + " 밤에는"));
  ({ r, j } = make(PLAN, PLAN + " " + NO)); assert.ok(ctx.applyEditVerdicts(r, j, { ...odd, new: [{ n: 1, verdict: "told", after: nth(j, /정자/) }] }, 900, true)); assert.deepEqual([r.narrative.text, r.pendingEdits.length], [text, 0], "already told: nothing is written twice");
  ({ r, j } = make(PLAN, NO)); assert.equal(ctx.applyEditVerdicts(r, j, { memories: [], story: [], new: [{ n: 1, verdict: "add", text: NO, after: 1 }] }, 900, true), null, "something was taken out: every related sentence needs an answer");
}]);
later.push(["1.11.27: a sentence added to starred narration, the way Zeta writes it", async () => {
  const A = "*나루는 벤치 밑에서 은색 단추를 주워 가게에 맡겼다.* *둘은 다음 주 토요일에 강가로 소풍을 가기로 약속하고 표를 예매했다.*", NO = "나루는 일이 생겨 강가 소풍을 못 가게 되었다고 말했다.", PLAN = "둘은 다음 주 토요일에 강가로 소풍을 가기로 약속하고 표를 예매했다.";
  const make = to => { const t = edit(talk(), 4, 1, () => "[나루]\n" + A), r = room(t, [], t.length); r.narrative.text = "둘은 빵집에 들렀다. 나루는 은색 단추를 주워 가게에 맡겼다. " + PLAN + " 밤에는 별을 보았다."; r.segments = plain(ctx.addSegment([], r.narrative.text, refsOf(t), 5)); change(r, edit(t, 4, 1, () => "[나루]\n" + to)); return { r, j: ctx.editRequest(r) }; };
  let { r, j } = make(A + "  *하지만 " + NO + "*"); assert.deepEqual(plain(r.pendingEdits.map(p => [p.old, p.now])), [[[], ["*하지만 " + NO + "*"]]], "only the added sentence changed"); assert.match(j.prompt, /nothing was removed/);
  for (const q of ['"내일 봐." 나루가 웃었다.', "“내일 봐.” 나루가 웃었다."]) assert.deepEqual(plain(make(A + " " + q).r.pendingEdits.map(p => p.old)), [[]], q);
  const drops = () => j.rows.map((_, i) => ({ n: i + 1, verdict: "drop" })), text = r.narrative.text;
  assert.ok(ctx.applyEditVerdicts(r, j, [{ memories: [], story: drops(), new: [{ n: 1, verdict: "add", text: NO, after: nth(j, /토요일/) }] }], 900), "a drop is no reason to refuse, nor is a list around the answer"); assert.equal(r.narrative.text, text.replace(PLAN, PLAN + " " + NO));
  ({ r, j } = make(A + "  *하지만 " + NO + "*")); for (const n of [[], [{ n: 1, verdict: "told", after: nth(j, /토요일/) }]]) { assert.equal(ctx.applyEditVerdicts(r, j, { memories: [], story: drops(), new: n }, 900, true), null, "the new event may not get lost without a word"); assert.equal(r.narrative.text, text); assert.ok(j.bad.length); }
  ({ r, j } = make(A.replace(/ \*둘은.*/, ""))); assert.ok(r.pendingEdits[0].old.length); assert.doesNotMatch(j.prompt, /nothing was removed/); assert.equal(ctx.applyEditVerdicts(r, j, { memories: [], story: drops(), new: [] }, 900, true), null, "after a removal most of the story still cannot go"); assert.match(j.bad.join(), /too many/);
}]);
later.push(["1.11.28: an edit left waiting by an older version is cut into sentences again", async () => {
  const A = "*나루는 벤치 밑에서 은색 단추를 주웠다.* *둘은 강가로 소풍을 가기로 약속했다.*", X = "*하지만 나루는 소풍을 못 가게 되었다고 말했다.*", t = edit(talk(), 4, 1, () => "[나루]\n" + A), u = edit(t, 4, 1, () => "[나루]\n" + A + "  " + X);
  const waiting = () => { const r = room(t, [], t.length); r.narrative.text = "나루는 단추를 주웠다. 둘은 강가로 소풍을 가기로 약속했다."; r.segments = plain(ctx.addSegment([], r.narrative.text, refsOf(t), 5)); change(r, u); Object.assign(r.pendingEdits[0], { old: [A], now: [A + "  " + X] }); return r; };
  let r = waiting(), j = ctx.editRequest(r); assert.deepEqual(plain([j.edits[0].old, j.edits[0].now]), [[], [X]]); assert.equal(j.fresh.length, 1);
  change(r, t); assert.deepEqual(plain(r.pendingEdits), [], "taking the sentence out again leaves nothing to check");
}]);
later.push(["1.11.25: a cancellation that was taken out does not stay as a memory", async () => {
  const PLAN = "내일 강가 정자에서 만나 소풍을 가자.", go = (cut, body) => { const t = edit(talk(), 4, 1, () => "[나루]\n" + PLAN + " " + cut), refs = refsOf(t), r = room(t, [card({ id: "x", title: "소풍", body, sourceRefs: [refs[4]] })], t.length);
    r.narrative.text = "둘은 빵집에 들렀다. " + body + " 밤에는 별을 보았다."; r.segments = plain(ctx.addSegment([], r.narrative.text, refs, 5)); change(r, edit(t, 4, 1, () => "[나루]\n" + PLAN));
    const j = ctx.editRequest(r), n = nth(j, /정자/); assert.ok(ctx.applyEditVerdicts(r, j, answer(j, { x: { verdict: "drop" } }, { story: n ? [{ n }] : [] }), 900)); return [r.cards[0].availability !== "archived", r.narrative.text.includes(body)]; };
  assert.deepEqual(go("미안, 갑자기 일이 생겨 못 갈 것 같아.", "나루는 내일 강가 정자 소풍에 가지 못하게 되었다."), [false, false], "the refusal is gone, so is the memory of it");
  assert.deepEqual(go("아, 방금 건 그냥 해 본 소리야.", "나루는 내일 강가 정자 소풍 이야기를 농담으로 넘겼다."), [false, false], "1.11.26: a joke that was taken out");
  assert.deepEqual(go("그런데 모자를 새로 샀어.", "둘은 내일 강가 정자에서 만나 소풍을 가기로 했다."), [true, true], "an unrelated sentence: the plan stays");
  assert.deepEqual(go("미안, 갑자기 일이 생겨 못 갈 것 같아.", "둘은 내일 강가 정자에서 만나 소풍을 가기로 했다."), [true, true], "the plan itself is still told");
}]);
(async () => {
for (const [name, fn] of later) { try { await fn(); } catch (e) { failures.push(name + ": " + e.message.split("\n").slice(0, 6).join(" ")); } }
for (const f of failures) console.log("FAIL " + f);
assert.equal(failures.length, 0);
console.log("Small edits rebound, real changes strict, chunk notes, prefix recovery, secrets in the story");
})().catch(e => { console.error(e); process.exit(1); });
{ // 1.11.16, seen live: a new event was never added because the request did not say in which form to write it.
  const job = ctx.editRequest(dream().r); assert.match(job.prompt, /"new":\[\{"n":1,"verdict":"add","text":"","after":2\}/); assert.doesNotMatch(job.prompt, /"add":null/); assert.match(job.prompt, /\[새 문장\]\n1\. 나는 커서 화가가/);
  const LINE = "나루는 이젤을 새로 샀다.", put = add => { const { r } = dream(), text = r.narrative.text, j = ctx.editRequest(r); ctx.applyEditVerdicts(r, j, answer(j, {}, { add }), 900); return [r.narrative.text === text, r.narrative.text.split(LINE).length - 1]; };
  for (const add of [LINE, [{ text: LINE, after: 1 }], { sentence: LINE, n: 1 }]) assert.deepEqual(put(add), [false, 1], JSON.stringify(add));
  for (const add of [null, "", "null", "없음", "없습니다", "해당 없음", "변경 사항 없음.", "nothing", {}, [], 3, { text: null }]) assert.deepEqual(put(add), [true, 0], JSON.stringify(add));
}
