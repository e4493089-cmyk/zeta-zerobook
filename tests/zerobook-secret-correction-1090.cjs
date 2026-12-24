/* 1.10.90: secrets under another title, turn labels in summary text, corrections before the next summary, made-up years.
   Fictional data only. */
"use strict";
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { load } = require("./lib/policy-harness.cjs");
const plain = v => JSON.parse(JSON.stringify(v));
const src = fs.readFileSync(path.join(__dirname, "..", "zerobook.user.js"), "utf8");
let seq = 0;
const ctx = load({ uid: p => p + "-" + ++seq, now: () => 50, legacyCards: () => [] }, ["applyLoreUpdates", "secretSentences", "memoryWithCards", "normalizeInjectionBudget", "normalizeCards", "stripCites", "storyDate", "prepareApiNarrative", "archiveTurns", "recentCorrections", "autoSummaryHold", "holdAutoSummary"]).ctx;
const T = 1e12, failures = [], test = (name, fn) => { try { fn(); } catch (e) { failures.push(name + ": " + e.message.split("\n").slice(0, 5).join(" ")); } };
const rows = turns => turns.flatMap(([user, ai], i) => [{ id: "u" + i, role: "user", text: user, hash: "h" + i }, { id: "a" + i, role: "assistant", text: ai, spoken: ai, hash: "g" + i }]);
const room = (cards, turns = []) => ({ roomId: "r", participantNames: ["가람", "나루", "다온"], longMemory: { blocks: [], content: "" }, turns: [], cards, narrative: { text: "", refs: [] }, archiveLedger: { rows: rows(turns) }, segments: [] });
const secretNote = (x = {}) => ({ id: "n", type: "knowledge", title: "다온의 구리 열쇠 사연", keywords: "", body: "다온의 서랍 안쪽에 걸린 구리 열쇠는 가람의 돌아가신 이모가 남긴 물건이다.", collection: "memory", source: "memory-ai", mode: "auto", createdAt: T, updatedAt: T, knows: ["가람", "다온"], sourceRefs: ["t1"], ...x });
const keyCard = (x = {}) => ({ id: "l", type: "item", title: "구리 열쇠", keywords: "구리 열쇠", body: "다온의 서랍 안쪽에 두는 열쇠로, 가람의 이모가 남긴 유품이다.", collection: "lore", source: "lore-ai", mode: "auto", createdAt: T, updatedAt: T, sourceRefs: ["t1"], ...x });
const run = (cards, { preset = "mixed", only = false, q = "구리 열쇠가 뭐예요?", scene = "", turns = [] } = {}) => { const s = plain(ctx.memoryWithCards(room(cards, turns), q, 8000, scene, {}, {}, { preset, mode: "auto" }, false, null, only)); return { ids: s.picked.map(p => p.id), text: s.text, why: id => s.skipped.find(x => x.id === id)?.reason }; };
const naru = "[나루]\n안녕.\n", garam = "[가람]\n안녕.\n";

test("a card telling a secret under another title waits while only someone who does not know is speaking", () => {
  for (const only of [false, true]) for (const n of [secretNote(), secretNote({ notKnows: ["나루"] })]) { const s = run([n, keyCard()], { scene: naru, only }); assert.ok(!s.ids.includes("l")); assert.equal(s.why("l"), "비밀 기억과 같은 내용 보호"); }
  assert.ok(!run([secretNote({ hiding: ["가람"], knows: ["가람"], stale: true }), keyCard()]).ids.includes("l"), "held while the source is re-checked");
});
test("otherwise the card says who knows", () => {
  for (const only of [false, true]) for (const scene of ["", garam, naru + garam]) { const s = run([secretNote(), keyCard()], { scene, only }); assert.ok(s.ids.includes("l")); assert.match(s.text, /유품이다\.\n\(아는 인물: 가람, 다온\)/); }
});
test("unrelated, hand-written and locked cards and legacy rooms are untouched", () => {
  const open = keyCard({ body: "문을 여는 도구로 복도 끝 창고에 쓰인다." }), far = keyCard({ title: "은빛 우물", keywords: "구리 열쇠", sourceRefs: ["t9"] });
  for (const c of [open, far, keyCard({ source: "manual" }), keyCard({ locked: true })]) { const s = run([secretNote(), c], { scene: naru }); assert.ok(s.ids.includes("l"), JSON.stringify(c)); assert.ok(!s.text.includes("아는 인물: 가람, 다온)")); }
  const old = run([secretNote(), keyCard()], { scene: naru, preset: "legacy" }); assert.deepEqual(old.ids, ["l"]); assert.ok(!old.text.includes("아는 인물"));
});
test("a plan from the same turn is not the secret", () => {
  const n = secretNote({ body: secretNote().body + " 둘은 내일 아침 일곱 시에 세탁방에서 만나기로 했다." }), plan = keyCard({ type: "lore", title: "물결 세탁방 약속", keywords: "구리 열쇠", body: "내일 만나는 시간은 아침이다." });
  const s = run([n, plan], { scene: naru }); assert.ok(s.ids.includes("l")); assert.ok(!s.text.includes("아는 인물"));
  assert.ok(!run([n, plan], { scene: naru }).why("l")); assert.ok(!run([secretNote(), keyCard({ title: "서랍 속 유품" })], { scene: naru }).ids.includes("l"), "three shared words from one turn still count");
});
const told = "다온 씨한테만 말할게요. 사실 그 구리 열쇠는 돌아가신 이모가 남긴 거예요. 나루 씨한테는 비밀로 해 줘요.";
const apply = (cards, op, turns) => { const r = room(cards), { summary } = ctx.applyLoreUpdates(r, [{ op: "add", id: "", type: "item", title: "구리 열쇠", keywords: "구리 열쇠", body: keyCard().body, sourceRefs: [1], ...op }], ["t1", "t2"], 60, false, true, ctx.secretSentences(turns)); return { ...plain(summary), cards: plain(r.cards) }; };
test("what the player asked to keep quiet is not written into a card", () => {
  const s = apply([], {}, [{ user: told }]); assert.equal(s.added, 0); assert.equal(s.secret, 1);
  assert.equal(apply([], {}, [{ user: "이 구리 열쇠는 이모가 남긴 거예요." }]).added, 1, "an open story is still saved");
  assert.equal(apply([], { title: "언덕 찻집", keywords: "언덕 찻집", body: "강가 언덕에 있는 찻집으로 화요일에 쉰다." }, [{ user: "언덕 찻집은 강가에 있어요. 화요일에 쉬어요. 거기서 봐요. " + told }]).added, 1, "other facts of the same message stay");
  const base = keyCard({ body: "복도 끝 창고 문을 여는 도구다." });
  const up = apply([base], { op: "update", id: "l", body: "복도 끝 창고 문을 여는 도구다. 돌아가신 이모가 남긴 물건이다." }, [{ user: told }]); assert.equal(up.updated, 0); assert.equal(up.cards[0].body, base.body);
  assert.equal(apply([base], { op: "update", id: "l", body: "복도 끝 창고 문을 여는 도구다. 끝이 조금 휘었다." }, [{ user: told }]).updated, 1, "a harmless update goes through");
});
test("a guarded note under another title also stops the card", () => { assert.equal(apply([secretNote({ notKnows: ["나루"] })], {}, []).secret, 1); });

const place = (x = {}) => ({ id: "p", type: "lore", title: "물결 세탁방", keywords: "물결 세탁방, 세탁방", body: "시장 뒤 세탁방. 아침 여섯 시에만 문을 연다.", collection: "lore", source: "lore-ai", mode: "auto", createdAt: T, updatedAt: T, sourceRefs: ["old"], ...x });
const fix = "아, 정정할게요. 세탁방에서 만나는 시간은 여섯 시가 아니라 일곱 시예요.", turns = [["안녕.", "[나루]\n응."], [fix, "[나루]\n알았어."], ["가자.", "[나루]\n그래."]];
test("a correction rides along with the older card until the card is updated", () => {
  for (const only of [false, true]) assert.ok(run([place()], { q: "세탁방에서 언제 봐요?", turns, only }).text.includes("여섯 시가 아니라 일곱 시예요"), "only=" + only);
  const refs = plain(ctx.archiveTurns(rows(turns))).map(t => t.ref);
  const tail = (c, t = turns, o = {}) => run([c], { q: "세탁방에서 언제 봐요?", turns: t, ...o }).text.includes("나중에 정정한 말");
  assert.equal(tail(place({ sourceRefs: ["old", refs[1]] })), false, "updated from the correction"); assert.equal(tail(place({ sourceRefs: [refs[2]] })), false, "made later"); assert.equal(tail(place({ sourceRefs: [refs[0]] })), true, "made before");
  assert.equal(tail(place({ locked: true })), false); assert.equal(tail(place({ source: "manual" })), false); assert.equal(tail(place(), turns, { preset: "legacy" }), false);
  assert.equal(tail(place({ title: "언덕 세탁방 옆 서점", keywords: "세탁방", body: "책을 판다." })), false, "one shared word is not enough");
  assert.equal(tail(place(), [["정정할게요. 세탁방 여섯 시 약속은 나루한테 비밀이에요.", "[가람]\n응."]]), false, "a secret is not quoted");
  assert.equal(tail(place(), [[fix, "[나루]\n응."], ...Array.from({ length: 40 }, (_, i) => ["말" + i, "[나루]\n응."])]), false, "forgotten after 40 turns");
});

test("turn labels leave the summary, everything else stays", () => {
  assert.equal(ctx.stripCites("가람이 떠났다 [1, 2]. [12턴] 비가 왔다 [3-5턴]."), "가람이 떠났다. 비가 왔다.");
  for (const t of ["방 [302호]에서 [2023]년", "[가람] 안녕", "가 [ ] 나"]) assert.equal(ctx.stripCites(t), t);
});
const memory = (allTurns, cards = []) => ({ cards, context: [], turns: [{ ref: "t1", user: "가자.", ai: "[나루]\n그래." }], allTurns });
const update = date => ({ id: "", type: "event", title: "첫 소풍", body: "강가로 소풍을 갔다 [1].", date, keywords: "", source: [1], people: [], knows: [], uncertain: [], life: "active", importance: 3 });
const save = (date, texts, cards) => plain(ctx.prepareApiNarrative(JSON.stringify({ summary: "소풍을 갔다 [1].", segment: "강가 [1턴]에 갔다.", cards: [], updates: [update(date)] }), ["t1"], 1000, false, memory(texts.map(t => ({ user: t, ai: "" })), cards)).parsed);
test("a year the story never says is dropped", () => {
  assert.equal(save("2023-12-07", ["12월의 바람이 차다."]).updates[0].date, ""); assert.equal(save("2023-12-07", ["오늘은 12월 7일이다."]).updates[0].date, "12-07");
  for (const t of ["2023년 겨울", "때는 23년 12월", "2023-12-07(목)"]) assert.equal(save("2023-12-07", [t]).updates[0].date, "2023-12-07", t);
  assert.equal(save("2023-12-07", ["23년 전의 일이다. 112월 7일"]).updates[0].date, ""); assert.equal(save("축제 전날", ["안녕"]).updates[0].date, "축제 전날");
  const fixed = { id: "f", type: "fixed", title: "배경", body: "2023년 서울", collection: "memory", source: "manual", mode: "always", createdAt: 1, updatedAt: 1 };
  assert.equal(save("2023-12-07", ["안녕"], [fixed]).updates[0].date, "2023-12-07"); assert.equal(save("2023-12-07", ["안녕"], [{ ...fixed, source: "memory-ai", type: "event" }]).updates[0].date, "", "an earlier automatic note is no proof");
});
test("saved summary, segment and notes carry no labels", () => { const s = save("", ["안녕"]); assert.equal(s.summary, "소풍을 갔다."); assert.equal(s.segment, "강가에 갔다."); assert.equal(s.updates[0].body, "강가로 소풍을 갔다."); });
test("the time limit also stops the request and is not shown as a cancel", () => { assert.match(src, /timedOut=true;reject\(late\(\)\);control\.abort\(\);/); assert.match(src, /control\.signal\.aborted&&!timedOut/); });
test("another model does not inherit the failure count", () => {
  const cfg = m => ({ apiProvider: "openrouter", apiModels: { openrouter: m } }), r = room([], turns), e = Object.assign(Error("x"), { zlmValidation: {} });
  assert.deepEqual([cfg("a"), cfg("a"), cfg("b"), cfg("b")].map(c => ctx.holdAutoSummary("r", r, c, e)), [1, 2, 1, 2]);
});
for (const f of failures) console.log("FAIL " + f);
assert.equal(failures.length, 0);
console.log("Secrets under another title, corrections before a summary, turn labels, made-up years");
