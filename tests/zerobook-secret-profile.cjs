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
{ // 1.11.17: a sentence saying that they did not find out is no discovery; one saying they did is.
  const last = line => run([card({ uncertain: ["다온결"] })], [upd(SECRET, { uncertain: ["다온결"] })], [turn(told), turn(line, "[나루빛]\n응.", "t2")]).find(c => c.id === "p");
  for (const line of ["다온결이 알아차리지 못하게 숨긴다.", "다온결이 알게 되지 않도록 조심한다.", "다온결은 못 알아차렸다.", "다온결에게 털어놓지 않기로 한다.", "다온결이 알아차릴까 걱정한다.", "다온결이 알게 되면 안 된다."]) { const p = last(line); assert.deepEqual(p.notKnows, ["다온결"], line); assert.deepEqual(p.uncertain || [], [], "in one list only"); }
  for (const line of ["다온결이 결국 알아차렸다.", "다온결도 알게 되었다.", "다온결에게 들켰다.", "숨기지 않고 다온결에게 털어놓는다."]) assert.deepEqual(last(line).notKnows, [], line);
}
{ // Only a three-syllable Korean name is called without its first syllable.
  const tell = "이건 비밀인데, 나 가을에 물결시로 이사 가기로 했어. Kai한테는 절대 말하지 마.", c = card({ knows: ["가람솔", "나루빛", "Kai"] });
  const p = run([c], [upd(SECRET, { knows: ["가람솔", "나루빛", "Kai"] })], [turn(tell), turn("걷는다.", "[나루빛]\nThai 식당에서 털어놓을 말이 있다며 웃었다.", "t2")]).find(x => x.id === "p"); assert.deepEqual(p.notKnows, ["Kai"]);
}
{ // 1.11.18: a short name inside another word or another full name is not that person; the one being told is not the one who must not know.
  const who = (say, knows) => run([card({ knows })], [upd(SECRET, { knows })], [turn(say)]).find(c => c.id === "p").notKnows;
  const plan = "이건 비밀인데, 나 가을에 물결시로 이사 가기로 했어. ";
  assert.deepEqual(who(plan + "어머니한테는 말하지 마.", ["가람솔", "할머니", "어머니"]), ["어머니"]);
  assert.deepEqual(who(plan + "김다온한테는 말하지 마.", ["가람솔", "박다온", "김다온"]), ["김다온"]);
  assert.deepEqual(who(plan + "다온이한테는 말하지 마.", ["가람솔", "김다온"]), ["김다온"], "called by the given name");
  for (const say of ["나루빛에게 비밀을 털어놓는다. " + plan, "*나루빛에게 속삭인다* " + plan, "나루빛에게 비밀로 해 달라고 부탁한다. " + plan]) assert.deepEqual(who(say, ["가람솔", "나루빛", "다온결"]), [], say);
  for (const say of ["나루빛한테는 비밀이야. ", "나루빛에게는 비밀로 해 줘. ", "나루빛한테 비밀로 해. ", "나루빛에게는 비밀로 해 달라고 부탁한다. "]) assert.deepEqual(who(say + plan, ["가람솔", "나루빛"]), ["나루빛"], say);
}
{ // 1.11.20: another person or "이건 비밀" after the listener, "모르게", a near miss, a contracted "알게 됐다".
  const all = ["가람솔", "나루빛", "다온결"], who = (say, ...more) => run([card({ knows: all })], [upd(SECRET, { knows: all })], [turn(say), ...more.map((m, i) => turn(m, "[나루빛]\n응.", "t" + (i + 2)))]).find(c => c.id === "p").notKnows;
  const plan = "가을에 물결시로 이사 가기로 했어.";
  for (const say of ["나루빛에게 아무한테도 말하지 말라고 부탁하며 비밀을 말했다. ", "나루빛에게 이건 비밀이야, ", "나루빛에게 말하지 말라고 부탁한다. 이건 비밀이야. "]) assert.deepEqual(who(say + plan), [], say);
  for (const say of ["나루빛에게 다온결한테는 절대 말하지 마, ", "이건 비밀인데 다온결 모르게 ", "다온결에게는 숨기기로 했다. 이건 비밀이야. ", "이건 비밀이야. 다온결한테 말하지 말라고 나루빛에게 부탁했다. "]) assert.deepEqual(who(say + plan), ["다온결"], say);
  const keep = "이건 비밀인데, " + plan + " 다온결한테는 말하지 마.";
  for (const line of ["다온결에게 털어놓을 뻔했지만 참았다.", "다온결이 알아차릴 뻔했다.", "다온결이 알게 될까 봐 걱정했다.", "다온결에게 들켰을까?"]) assert.deepEqual(who(keep, line), ["다온결"], line);
  // 1.11.58: a confession of love, being the one who tells, or finding out something else is not learning this secret.
  for (const line of ["다온결이 나루빛에게 사랑을 고백했다.", "나루빛이 다온결에게 고백했다.", "나루빛이 다온결에게 사랑을 고백했다.", "다온결이 나루빛에게 어릴 적 꿈을 털어놓았다.", "다온결이 나루빛의 마음을 알게 됐다.", "나루빛이 다온결에게 좋아하는 노래를 털어놓았다."]) assert.deepEqual(who(keep, line), ["다온결"], line);
  for (const line of ["나루빛이 다온결에게 이사 계획을 고백했다.", "다온결이 이사 소식을 알게 됐다.", "다온결이 그 비밀을 알아차렸다.", "다온결에게 모든 걸 털어놓았다."]) assert.deepEqual(who(keep, line), [], line);
  for (const line of ["결국 다온결이 알게 됐다.", "다온결이 알게 되니까 마음이 놓였다."]) assert.deepEqual(who(keep, line), [], line);
}
{ // 1.11.20: a name is not the beginning of a longer one.
  const { isNamed } = load({}, ["isNamed"]).ctx;
  for (const [t, n] of [["김수현이 왔다", "김수"], ["서진우가 왔다", "서진"], ["다온결이 왔다", "김다온"], ["Maximum score", "Max"], ["Kaito came", "Kai"]]) assert.equal(isNamed(t, n), false, t);
  for (const [t, n] of [["민수가 왔다", "남궁민수"], ["다온이가 왔다", "김다온"], ["김수, 왔어?", "김수"], ["서진 씨", "서진"], ["서진에게서", "서진"], ["Max가 왔다", "Max"], ["이민수가 왔다", "민수"], ["나루빛", "나루빛"]]) assert.equal(isNamed(t, n), true, t);
}
{ // No secret, no turns, a locked or hand-written card, an untouched card: exactly as before.
  for (const [cards, u, t] of [[[card()], [upd(SECRET + " " + OPEN)], [turn("나 가을에 물결시로 이사 가기로 했어.")]], [[card()], [upd(SECRET + " " + OPEN)], []]]) { const out = run(cards, u, t); assert.equal(out.length, 1); assert.equal(out[0].body, SECRET + " " + OPEN); }
  for (const x of [{ locked: true }, { source: "manual" }]) { const out = run([card({ ...x, body: SECRET + " " + OPEN })], [upd("다른 글")], [turn(told)]); assert.equal(out.length, 1); assert.equal(out[0].body, SECRET + " " + OPEN); }
  const out = run([card({ body: SECRET + " " + OPEN })], [], [turn(told)]); assert.equal(out[0].body, SECRET + " " + OPEN);
}
console.log("secret profile ok");
