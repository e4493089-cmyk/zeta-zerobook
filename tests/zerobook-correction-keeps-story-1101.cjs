/* 1.10.101: a correction changes the sentences it makes wrong and appends the new events; the rest of the saved story stays as it
   is. Answers that failed for turns that are summarized by now leave the review list. Fictional data only. */
"use strict";
const assert = require("node:assert/strict");
const { load } = require("./lib/policy-harness.cjs");
const plain = v => JSON.parse(JSON.stringify(v));
let answers = [], prompts = [], kept = [], toasts = [];
const ctx = load({
  now: () => 50, uid: p => p + "-1", hostRoomId: () => "r", status() {}, traceDiag() {}, memoryDiag() {}, legacyCards: () => [], ledgerParticipantNames: () => [],
  showToast: m => { toasts.push(m); },
  askAI: async p => { prompts.push(p); const a = answers[Math.min(prompts.length, answers.length) - 1]; if (a instanceof Error) throw a; return a; },
  retainFailedApiResponse: async (id, raw, refs, e) => { kept.push(e.message); }
}, ["validatedNarrativeRequest", "turnPrompt", "storyFixPrompt", "correctStory", "applyStoryFixes", "assembleTurnResponse", "turnAppendBudget", "settleFailedReviews"]).ctx;

const scenes = Array.from({ length: 48 }, (_, i) => `가람은 ${i + 1}번째 날 언덕 찻집에서 나루에게 ${["편지", "우산", "지도", "사진", "열쇠", "수첩"][i % 6]}를 건네며 다음 약속을 이야기했다.`);
const wrong = "나루는 달빛 사진관이 월요일에 쉰다고 말했고, 가람은 그날을 피하기로 했다.", right = "나루는 달빛 사진관이 화요일에 쉰다고 말했고, 가람은 그날을 피하기로 했다.";
const base = [...scenes.slice(0, 12), wrong, ...scenes.slice(12)].join(" ");
const fixTurn = { ref: "t60", user: "나루야, 정정할게요. 달빛 사진관은 월요일이 아니라 화요일에 쉬어요.", ai: "나루가 고개를 끄덕였다." }, turn = { ref: "t61", user: "이제 갈까요?", ai: "둘은 항구로 걸어갔다." };
const segment = "가람이 사진관의 쉬는 날을 바로잡자 나루가 고개를 끄덕였고, 두 사람은 항구를 향해 천천히 걸어가며 저녁에 볼 배를 이야기했다. 바람이 차가워 가람은 목도리를 고쳐 맸다.";
const reply = (x = {}) => JSON.stringify({ segment, cards: [], updates: [], ...x });
const ask = async (turns, list) => {
  answers = list; prompts = []; kept = []; toasts = [];
  const refs = turns.map(t => t.ref), prompt = ctx.turnPrompt(base, turns, 6000, false, [], "");
  return ctx.validatedNarrativeRequest("r", prompt, refs, 6000, false, { priorNarrative: base, qualityBaseChars: base.length, qualityBaseRefs: 59, stage: "regular" }, () => {}, { cards: [], context: [], turns, allTurns: turns });
};
(async () => {
  // The summary request is the usual one: the story is not sent whole and no sentence list is asked for.
  for (const turns of [[fixTurn, turn], [turn]]) { const p = ctx.turnPrompt(base, turns, 6000, false, [], ""); assert.ok(p.includes("Summarize ONLY the new RP turns") && !p.includes("fixes") && !p.includes(scenes[0])); }
  assert.ok(!ctx.turnPrompt("가".repeat(5500), [fixTurn], 6000, false, [], "").includes("Summarize ONLY the new RP turns"), "a nearly full story is still rewritten");

  // The second, short request: numbered sentences that share words with the correction.
  const { list, prompt } = ctx.storyFixPrompt(base, fixTurn.user), n = list.indexOf(wrong) + 1;
  assert.ok(n > 0 && list.length <= 10 && prompt.includes(n + ". " + wrong) && prompt.length < 3000); assert.equal(ctx.storyFixPrompt("비가 내리는 저녁이었다.", fixTurn.user).prompt, "", "nothing in the story is about it: no request");
  const say = (...f) => JSON.stringify({ fixes: f }), good = say({ n, new: right }), kept0 = base + "\n\n" + segment, done = base.replace(wrong, right) + "\n\n" + segment;
  let r = await ask([fixTurn, turn], [reply(), good]);
  assert.equal(r.parsed.summary, done); assert.equal(prompts.length, 2); assert.equal(kept.length, 0);
  assert.equal((await ask([turn], [reply()])).parsed.summary, kept0); assert.equal(prompts.length, 1, "no correction, no second request");
  // Nothing wrong in the old sentences; unknown numbers and unreadable answers change nothing; one more try is made, never a third.
  for (const [a, count] of [[say(), 2], ["{}", 2], [say({ n: 99, new: right }), 2], ["읽을 수 없는 답", 3], [say({ n, new: "화요일." }), 3], [Error("연결 실패"), 2]]) { assert.equal((await ask([fixTurn], [reply(), a])).parsed.summary, kept0); assert.equal(prompts.length, count); }
  // 1.11.58: a request that failed is not sent again here (askAI repeats what is safe), and the player is told the old text stays.
  await ask([fixTurn], [reply(), Error("시간 초과"), good]); assert.equal(prompts.length, 2); assert.equal(toasts.length, 1); await ask([fixTurn], [reply(), say()]); assert.equal(toasts.length, 0);
  assert.equal((await ask([fixTurn], [reply(), "읽을 수 없는 답", good])).parsed.summary, done, "the second try counts");
  await assert.rejects(ask([fixTurn], [reply(), Object.assign(Error("멈춤"), { zlmPaused: true })]), /멈춤/);
  // A bad summary answer is asked again first; the correction is asked for only once.
  assert.equal((await ask([fixTurn], [JSON.stringify({ segment: "짧다" }), reply(), good])).parsed.summary, done); assert.equal(prompts.length, 3); assert.equal(kept.length, 1);
  // An old-style full answer cannot replace the story any more.
  assert.equal((await ask([fixTurn], [reply({ summary: "짧게 줄인 전체 이야기." }), say()])).parsed.summary, kept0);

  const fix = (old, next, text = base, room = 500) => plain(ctx.applyStoryFixes(text, [{ old, new: next }], fixTurn.user, room));
  assert.deepEqual(fix(scenes[0], scenes[0].replace("편지", "엽서")), { text: base, missed: 0 }, "a change that has nothing to do with the correction is ignored");
  assert.deepEqual(fix(wrong, "사진관은 화요일에 쉰다."), { text: base, missed: 1 }, "a sentence may not be cut short");
  assert.deepEqual(fix(wrong, right + " 달빛 사진관 이야기.".repeat(20)), { text: base, missed: 1 }, "nor blown up");
  assert.equal(fix(wrong, right, base + " " + wrong).missed, 1, "twice in the story: not clear which one"); assert.equal(fix("월요일", "화요일").missed, 1, "a single word is not a sentence");
  assert.equal(fix(wrong.replace(/ /g, "\n"), right).text, base.replace(wrong, right), "line breaks do not matter"); assert.equal(fix(wrong, right.replace("화요일", "화요일 하루 종일"), base, 2).missed, 1, "never past the limit");
  assert.deepEqual(plain(ctx.applyStoryFixes("사진관(1호점)은 월요일에 쉰다.", [{ old: "사진관(1호점)은 월요일에 쉰다.", new: "사진관(1호점)은 $& 화요일에 쉰다." }], fixTurn.user, 99)).text, "사진관(1호점)은 $& 화요일에 쉰다.");

  assert.equal(plain(ctx.applyStoryFixes("둘은 다섯 시에 만나기로 했다.", [{ old: "둘은 다섯 시에 만나기로 했다.", new: "둘은 다섯 시 반에 만나기로 했다." }], "정정할게요. 다섯 시가 아니라 다섯 시 반이에요.", 99)).text, "둘은 다섯 시 반에 만나기로 했다.", "a change of one short word");
  // Review list.
  const row = (id, refs, x = {}) => ({ id, scope: "response", reason: "새 요약이 너무 짧아요", raw: "x", originalRaw: "", refs, importId: "", createdAt: 10, updatedAt: 10, deleted: false, ...x });
  const room = { summaryReviews: [row("retry", ["t3", "t4"]), row("whole", ["t2", "t3"]), row("later", ["t4", "t5"]), row("older", ["t1"]), row("note", ["t3"], { scope: "updates" }), row("import", ["t3"], { importId: "i" }), row("same", ["t3"], { createdAt: 20 })] };
  ctx.settleFailedReviews(room, ["t3", "t4"], ["t1", "t2", "t3", "t4"], 20);
  assert.deepEqual(plain(room.summaryReviews.filter(r => r.deleted).map(r => r.id)).sort(), ["retry", "whole"], "only failed answers for the turns that were just saved");
  console.log("Corrections keep the story; settled failures leave the review list");
})().catch(e => { console.error(e); process.exit(1); });
