/* 1.11.15: a secret told in the new turns does not stay in a person's profile, where "who knows" means who knows the person. Fictional data only. */
"use strict";
const assert = require("node:assert/strict"), { load } = require("./lib/policy-harness.cjs");
let seq = 0;
const ctx = load({ uid: p => p + "-" + ++seq, now: () => 50, legacyCards: () => [] }, ["applyNoteUpdates", "knowledgeExtra", "guardedNote"]).ctx;
const plain = v => JSON.parse(JSON.stringify(v));
const card = (x = {}) => ({ id: "p", type: "character", title: "가람솔", body: "세탁방에서 일하는 사람이다.", keywords: "", collection: "memory", source: "memory-ai", mode: "auto", people: ["가람솔"], knows: ["가람솔", "나루빛", "다온결", "라온별"], createdAt: 1, updatedAt: 1, sourceRefs: ["t0"], ...x });
const turn = (user, ai = "[나루빛]\n알았어.", ref = "t1") => ({ user, ai, ref });
const told = "귓속말로 말한다. 이건 비밀인데, 나 가을에 물결시로 이사 가기로 했어. 다온결한테는 절대 말하지 마.";
const upd = (body, x = {}) => ({ id: "p", type: "character", title: "가람솔", body, sourceRefs: ["t1"], people: ["가람솔"], knows: ["가람솔", "나루빛", "다온결", "라온별"], ...x });
const run = (cards, updates, turns) => plain(ctx.applyNoteUpdates(cards, updates, cards.map(c => c.id), 60, turns));
const SECRET = "나루빛에게 가을에 물결시로 이사 간다는 비밀을 털어놓는다.", OPEN = "비를 맞고 노란 우산을 함께 쓴다.";

{ // The secret moves to its own record with the right people; the profile keeps the rest.
  const out = run([card()], [upd(SECRET + " " + OPEN)], [turn(told), turn("걷는다.", "[다온결]\n안녕.", "t2")]);
  const p = out.find(c => c.id === "p"), n = out.find(c => c.type === "knowledge");
  assert.equal(p.body, OPEN); assert.deepEqual(p.knows, ["가람솔", "나루빛", "다온결", "라온별"]);
  assert.equal(n.body, SECRET); assert.deepEqual(n.knows, ["가람솔", "나루빛"]); assert.deepEqual(n.notKnows, ["다온결"]); assert.deepEqual(n.hiding, ["가람솔"]); assert.deepEqual(n.sourceRefs, ["t1"]);
  assert.ok(ctx.guardedNote(n)); assert.match([].concat(ctx.knowledgeExtra(n)).join("\n"), /모르는 인물: 다온결/);
}
{ // The model already made the record: nothing is doubled, the profile is still cleaned.
  const note = { id: "", type: "knowledge", title: "이사 계획", body: "가람솔은 가을에 물결시로 이사 간다.", sourceRefs: ["t1"], people: ["가람솔"], knows: ["가람솔", "나루빛"], notKnows: ["다온결"] };
  const out = run([card()], [upd(SECRET + " " + OPEN), note], [turn(told)]); assert.equal(out.filter(c => c.type === "knowledge").length, 1); assert.equal(out.find(c => c.id === "p").body, OPEN);
}
{ // Only the secret in the text: the text stays, the people are put right.
  const p = run([card()], [upd(SECRET)], [turn(told)]).find(c => c.id === "p"); assert.equal(p.body, SECRET); assert.deepEqual(p.knows, ["가람솔", "나루빛"]); assert.deepEqual(p.notKnows, ["다온결"]);
}
{ // An event that mentions the secret stays whole, without the wrong person among those who know it (seen live).
  const ev = (body, knows = ["가람솔", "나루빛", "다온결"]) => ({ id: "", type: "event", title: "귀갓길", body, sourceRefs: ["t1"], people: knows, knows });
  let e = run([card()], [ev("이사 비밀을 주고받은 뒤 다온결과 함께 국수를 먹었다.")], [turn(told)]).find(c => c.type === "event");
  assert.equal(e.body, "이사 비밀을 주고받은 뒤 다온결과 함께 국수를 먹었다."); assert.deepEqual(e.knows, ["가람솔", "나루빛"]); assert.deepEqual(e.notKnows, ["다온결"]); assert.deepEqual(e.people, ["가람솔", "나루빛", "다온결"]);
  e = run([card()], [ev("셋이 함께 국수를 먹었다.")], [turn(told)]).find(c => c.type === "event"); assert.deepEqual(e.knows, ["가람솔", "나루빛", "다온결"], "an event without the secret is untouched"); assert.deepEqual(e.notKnows, []);
}
{ // Learned later in the same turns: no longer named as someone who does not know.
  const n = run([card()], [upd(SECRET + " " + OPEN)], [turn(told), turn("다온결에게 이사 이야기를 털어놓는다.", "[다온결]\n그랬구나.", "t2")]).find(c => c.type === "knowledge"); assert.deepEqual(n.notKnows, []); assert.ok(n.knows.includes("다온결"));
}
{ // No secret, no turns, a locked or hand-written card, an untouched card: exactly as before.
  for (const [cards, u, t] of [[[card()], [upd(SECRET + " " + OPEN)], [turn("나 가을에 물결시로 이사 가기로 했어.")]], [[card()], [upd(SECRET + " " + OPEN)], []]]) { const out = run(cards, u, t); assert.equal(out.length, 1); assert.equal(out[0].body, SECRET + " " + OPEN); }
  for (const x of [{ locked: true }, { source: "manual" }]) { const out = run([card({ ...x, body: SECRET + " " + OPEN })], [upd("다른 글")], [turn(told)]); assert.equal(out.length, 1); assert.equal(out[0].body, SECRET + " " + OPEN); }
  const out = run([card({ body: SECRET + " " + OPEN })], [], [turn(told)]); assert.equal(out[0].body, SECRET + " " + OPEN);
}
console.log("secret profile ok");
