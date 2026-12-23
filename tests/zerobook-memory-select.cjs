// Which stored memories go into a summary request. Virtual conversation: 10 characters, 240 events, 20 threads, 3 pinned.
// No extra AI call: scoring only. Stored memory is never removed; only the request is trimmed.
"use strict";
const assert = require("node:assert/strict"), vm = require("node:vm"), src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
const c = { normalizeCards: x => x, noteKind: () => true, memoryAvailability: x => x || "active", isLocked: x => !!x.locked, loreTerms: x => x ? String(x).split(",").map(s => s.trim()).filter(Boolean) : [], memoryNames: x => x || [], memoryImportance: x => x || 3, now: () => 1, AUTO_NOTE_TYPES: [] };
vm.createContext(c);
for (const name of ["noteTerms", "noteScore", "noteRank", "correctionText", "historyContext", "notePromptContext"]) {
  const i = src.indexOf("function " + name + "("); assert(i >= 0, name);
  vm.runInContext(src.slice(i, src.indexOf("\n  }", i) + 4), c);
}
const names = ["하린", "도윤", "세아", "민재", "유나", "지호", "서윤", "태오", "나래", "가온"], places = ["등대", "시장", "도서관", "항구", "온실", "다락방", "정원", "공방"];
const cards = [];
names.forEach((n, i) => cards.push({ id: "p" + i, type: "character", title: n, body: n + "은 조용하고 책을 좋아한다. 취향은 " + places[i % 8] + "에서 드러난다.", people: [n], keywords: n, updatedAt: 10 + i, source: "memory-ai", sourceRefs: [] }));
for (let i = 0; i < 240; i++) { const n = names[i % 10], pl = places[(i * 3) % 8]; cards.push({ id: "e" + i, type: "event", title: n + "의 " + pl + " 사건 " + i, body: n + "이 " + pl + "에서 일을 겪었다. " + "상세 내용 ".repeat(30), people: [n], keywords: n + "," + pl, date: "", updatedAt: 100 + i, source: "memory-ai", sourceRefs: [] }); }
for (let i = 0; i < 20; i++) cards.push({ id: "t" + i, type: "thread", title: names[i % 10] + "의 약속 " + i, body: names[i % 10] + "이 약속한 일. " + "세부 ".repeat(20), people: [names[i % 10]], life: i < 8 ? "active" : "resolved", updatedAt: 50 + i, source: "memory-ai", sourceRefs: [], keywords: "" });
cards.push({ id: "pin1", type: "world", title: "마법의 규칙", body: "밤에는 문이 잠긴다", locked: true, updatedAt: 1, source: "user", people: [], keywords: "" }, { id: "pin2", type: "item", title: "은빛 열쇠", body: "하린이 가진 열쇠", locked: true, updatedAt: 1, source: "user", people: ["하린"], keywords: "" });
const old = cards.find(x => x.id === "e7"); old.title = "태오의 은빛 폭풍 사건"; old.keywords = "태오,은빛 폭풍"; old.body = "은빛 폭풍이 항구를 덮쳤고 태오가 사람들을 구했다.";
cards.push({ id: "state", type: "state", title: "현재 상태", body: "저녁, 등대", updatedAt: 999, source: "memory-ai", people: [], keywords: "" });
for (const x of cards) { x.knows = x.knows || []; x.uncertain = x.uncertain || []; x.notKnows = x.notKnows || []; x.people = x.people || []; x.life = x.life || "active"; x.sourceRefs = x.sourceRefs || []; }
const frozen = JSON.stringify(cards);
const turns = [{ user: "하린이 등대에서 도윤에게 은빛 열쇠를 보여줬다", ai: "도윤은 열쇠를 보고 예전 은빛 폭풍을 떠올렸다" }];
const chosen = c.notePromptContext(cards, turns, true), ids = new Set(chosen.map(x => x.id));
const size = JSON.stringify(chosen).length;
if (process.env.DEBUG_SELECT) { const r = c.noteRank(cards, turns.map(t => t.user + "\n" + t.ai).join("\n"), ""); console.log(r.slice(0, 8).map(x => x.c.id + ":" + x.score).join(" "), "p0 score", r.find(x => x.c.id === "p0").score); const tc = {}; for (const x of chosen) tc[x.type] = (tc[x.type] || 0) + 1; console.log(JSON.stringify(tc), chosen.slice(0, 6).map(x => x.id).join(",")); }
console.log("선택 " + chosen.length + "/" + cards.length + "개, " + size + "자");
assert.equal(JSON.stringify(cards), frozen, "stored memory untouched");
assert.ok(size <= 28000 + 100, "within the request budget");
// present characters and the state are always in
for (const id of ["state", "p0", "p1"]) assert.ok(ids.has(id), id + " (현재 인물·상태)");
// an old event that the conversation mentions again is in, although it is old
assert.ok(ids.has("e7"), "다시 언급된 오래된 사건(최근 아님: 갱신 순위 233번째)");
// open threads of present characters beat unrelated characters' events
assert.ok(chosen.some(x => x.type === "thread" && x.life === undefined && /^(하린|도윤)/.test(x.title)), "진행 중인 약속");
// unrelated characters do not flood the request
const unrelated = chosen.filter(x => x.type === "event" && !/^(하린|도윤)/.test(x.title)).length, related = chosen.filter(x => x.type === "event" && /^(하린|도윤)/.test(x.title)).length;
console.log("관련 사건 " + related + " · 무관 사건 " + unrelated);
assert.ok(unrelated <= related, "무관한 인물의 사건이 관련 사건보다 많이 선택되지 않음");
// user-pinned records: the item of a present character and the world rule
assert.ok(ids.has("pin2"), "고정한 정보(현재 인물의 물건)");
assert.ok(ids.has("pin1"), "고정한 세계 규칙은 현재 장면과 무관해도 포함");
console.log("memory select ok");
