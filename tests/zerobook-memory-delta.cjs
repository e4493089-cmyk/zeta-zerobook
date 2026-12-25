// Change-only memory updates: the AI returns only new or changed records; the program merges them.
// Characterises what the existing merge guarantees: untouched records and absent characters stay, new records
// are added, a change needs an allowed id, user-edited / locked records are never overwritten, a resolved event
// changes state, a rejected update leaves the stored memory exactly as it was. Fictional data only.
const assert = require("node:assert/strict"), vm = require("node:vm"), src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
const c = {
  normalizeCards: x => x, noteKind: () => true, memoryAvailability: x => x || "active", isLocked: x => !!x.locked, loreTerms: x => x ? x.split(",") : [], memoryNames: x => x || [], memoryImportance: () => 3, now: () => 1,
  noteDefaultMode: () => "auto", noteKey: x => x.type + "|" + x.title, uid: p => p + "-new" + (++c.n), n: 0, splitSecrets: x => x, nextRelationTrace: () => [], relationTrace: () => [],
  validationFailure: (...a) => { throw new Error("validation:" + a.join("|")); }
};
vm.createContext(c);
const i = src.indexOf("function applyNoteUpdates("); assert(i >= 0);
vm.runInContext(src.slice(i, src.indexOf("\n  }\n  // PROMPT_TRIM_EMPTY_CONTEXT", i) + 4), c);
const card = (id, title, extra = {}) => ({ id, type: "event", title, body: title + " 내용", people: [], updatedAt: 1, source: "memory-ai", sourceRefs: ["t1"], knows: [], notKnows: [], uncertain: [], life: "active", ...extra });
const store = [card("a", "지도 발견", { people: ["하린"] }), card("b", "약속", { life: "pending", people: ["도윤"] }), card("c", "사용자 수정", { source: "user" }), card("d", "고정", { locked: true })];
store.push(card("e", "하린", { type: "character", people: ["하린"] }), card("f", "현재 상태", { type: "state" }));
const frozen = JSON.stringify(store);
c.noteKey = x => x.type + "|" + String(x.title || "").trim().toLowerCase();
const upd = (o) => ({ id: "", type: "event", title: "", body: "", keywords: "", date: "", sourceRefs: ["t9"], ...o });

// add a new record; everything else untouched, absent characters stay
let out = c.applyNoteUpdates(store, [upd({ title: "새 만남", body: "새 인물이 나타났다", people: ["세아"] })], ["a", "b"], 5, []);
assert.equal(out.length, 7); for (const id of ["a", "b", "c", "d"]) assert.deepEqual(JSON.parse(JSON.stringify(out.find(x => x.id === id))), store.find(x => x.id === id), id + " unchanged");
assert.ok(out.find(x => x.title === "새 만남").people.includes("세아"), "new character added");
// change an existing record with an allowed id and keep its evidence
out = c.applyNoteUpdates(store, [upd({ id: "a", title: "지도 발견", body: "지도는 가짜로 밝혀졌다", sourceRefs: ["t1", "t9"] })], ["a"], 5, []);
assert.equal(out.find(x => x.id === "a").body, "지도는 가짜로 밝혀졌다"); assert.equal(out.length, 6);
// a promise is resolved: state changes, record stays (never deleted)
out = c.applyNoteUpdates(store, [upd({ id: "b", title: "약속", body: "약속을 지켰다", life: "resolved" })], ["b"], 5, []);
assert.equal(out.find(x => x.id === "b").life, "resolved"); assert.equal(out.length, 6);
// user-edited and locked records are protected even with an allowed id
out = c.applyNoteUpdates(store, [upd({ id: "c", title: "사용자 수정", body: "AI가 덮어쓰기" }), upd({ id: "d", title: "고정", body: "AI가 덮어쓰기" })], ["c", "d"], 5, []);
assert.equal(out.find(x => x.id === "c").body, "사용자 수정 내용"); assert.equal(out.find(x => x.id === "d").body, "고정 내용");
// an id that is not allowed or not known is refused, and the stored memory is untouched
assert.throws(() => c.applyNoteUpdates(store, [upd({ id: "zzz", body: "x" })], ["a"], 5, []), /validation/);
assert.throws(() => c.applyNoteUpdates(store, [upd({ id: "b", body: "x" })], ["a"], 5, []), /validation/);
assert.throws(() => c.applyNoteUpdates(store, [upd({ id: "a", type: "relation", body: "x" })], ["a"], 5, []), /validation/);
assert.equal(JSON.stringify(store), frozen, "input memory is never modified by a merge or a failed merge");
// an empty delta changes nothing
assert.equal(JSON.stringify(c.applyNoteUpdates(store, [], [], 5, [])), frozen);
// resolve: op + life, the record stays
out = c.applyNoteUpdates(store, [upd({ op: "resolve", id: "b", title: "약속", body: "약속을 지켰다", life: "resolved" })], ["b"], 5, []);
assert.equal(out.find(x => x.id === "b").life, "resolved");
// delete: soft, needs new evidence, never for fixed/state, never for user or locked records
out = c.applyNoteUpdates(store, [upd({ op: "delete", id: "a", title: "지도 발견", body: "그런 일은 없었다고 확인됨", sourceRefs: ["t9"] })], ["a"], 7, []);
const gone = out.find(x => x.id === "a"); assert.equal(gone.deleted, true); assert.equal(gone.deletedBy, "ai-delta"); assert.equal(gone.body, "지도 발견 내용", "the old text is kept so it can be restored"); assert.deepEqual(JSON.parse(JSON.stringify(gone.deletedEvidence)), ["t9"]);
assert.throws(() => c.applyNoteUpdates(store, [upd({ op: "delete", id: "a", title: "지도 발견", body: "추측", sourceRefs: ["t1"] })], ["a"], 7, []), /validation/, "evidence already known is not proof");
assert.throws(() => c.applyNoteUpdates(store, [upd({ op: "delete", id: "f", type: "state", title: "현재 상태", body: "x", sourceRefs: ["t9"] })], ["f"], 7, []), /validation/);
out = c.applyNoteUpdates(store, [upd({ op: "delete", id: "c", title: "사용자 수정", body: "x", sourceRefs: ["t9"] }), upd({ op: "delete", id: "d", title: "고정", body: "x", sourceRefs: ["t9"] })], ["c", "d"], 7, []);
assert.ok(!out.find(x => x.id === "c").deleted && !out.find(x => x.id === "d").deleted);
// a character record cannot be renamed or turned into another person
assert.throws(() => c.applyNoteUpdates(store, [upd({ op: "change", id: "e", type: "character", title: "도윤", body: "다른 인물" })], ["e"], 7, []), /validation/);
out = c.applyNoteUpdates(store, [upd({ op: "change", id: "e", type: "character", title: "하린", body: "새 특징이 밝혀졌다", people: ["하린"] })], ["e"], 7, []);
assert.equal(out.find(x => x.id === "e").body, "새 특징이 밝혀졌다");
// a deleted record is not recreated from the same evidence, but new evidence may add it again
const afterDelete = c.applyNoteUpdates(store, [upd({ op: "delete", id: "a", title: "지도 발견", body: "무효", sourceRefs: ["t9"] })], ["a"], 7, []);
assert.equal(c.applyNoteUpdates(afterDelete, [upd({ title: "지도 발견", body: "다시", sourceRefs: ["t9"] })], [], 8, []).filter(x => x.title === "지도 발견").length, 1, "same evidence: not recreated");
assert.equal(c.applyNoteUpdates(afterDelete, [upd({ title: "지도 발견", body: "진짜 지도를 찾았다", sourceRefs: ["t20"] })], [], 8, []).filter(x => x.title === "지도 발견" && !x.deleted).length, 1, "new evidence: allowed");
assert.equal(JSON.stringify(store), frozen, "input memory never modified");
// op validation in the parser
{
  const pc = { AUTO_NOTE_TYPES: ["event", "character", "thread"], validationFailure: (...a) => { throw new Error("validation:" + a.join("|")); }, validateEvidenceCard: (x, refs) => ({ type: x.type, title: x.title, body: x.body, date: "", keywords: "", sourceRefs: refs.slice(0, 1) }) };
  vm.createContext(pc);
  const s = src.indexOf("function parseNoteUpdates("); vm.runInContext(src.slice(s, src.indexOf("\n  }\n  function applyNoteUpdates", s) + 4), pc);
  const base = { id: "", type: "event", keywords: "", date: "", title: "t", body: "b", source: [1] };
  assert.equal(pc.parseNoteUpdates([{ ...base, op: "add" }], ["r1"])[0].op, "add");
  assert.equal(pc.parseNoteUpdates([{ ...base, id: "x", op: "resolve" }], ["r1"])[0].life, "resolved");
  assert.equal(pc.parseNoteUpdates([{ ...base }], ["r1"])[0].op, undefined, "old-style updates without op still work");
  for (const bad of [{ op: "remove" }, { op: "add", id: "x" }, { op: "delete" }, { op: "change" }]) assert.throws(() => pc.parseNoteUpdates([{ ...base, ...bad }], ["r1"]), /validation/, JSON.stringify(bad));
}
console.log("memory delta ok");
