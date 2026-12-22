// Change-only memory updates: the AI returns only new or changed records; the program merges them.
// Characterises what the existing merge guarantees: untouched records and absent characters stay, new records
// are added, a change needs an allowed id, user-edited / locked records are never overwritten, a resolved event
// changes state, a rejected update leaves the stored memory exactly as it was. Fictional data only.
const assert = require("node:assert/strict"), vm = require("node:vm"), src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
const c = {
  normalizeCards: x => x, noteKind: () => true, memoryAvailability: x => x || "active", isLocked: x => !!x.locked, loreTerms: x => x ? x.split(",") : [], memoryNames: x => x || [], memoryImportance: () => 3, now: () => 1,
  noteDefaultMode: () => "auto", noteKey: x => x.type + "|" + x.title, uid: p => p + "-new" + (++c.n), n: 0, nextRelationTrace: () => [], relationTrace: () => [],
  validationFailure: (...a) => { throw new Error("validation:" + a.join("|")); }
};
vm.createContext(c);
const i = src.indexOf("function applyNoteUpdates("); assert(i >= 0);
vm.runInContext(src.slice(i, src.indexOf("\n  }\n  function noteDeltaInstructions", i) + 4), c);
const card = (id, title, extra = {}) => ({ id, type: "event", title, body: title + " 내용", people: [], updatedAt: 1, source: "memory-ai", sourceRefs: ["t1"], knows: [], notKnows: [], uncertain: [], life: "active", ...extra });
const store = [card("a", "지도 발견", { people: ["하린"] }), card("b", "약속", { life: "pending", people: ["도윤"] }), card("c", "사용자 수정", { source: "user" }), card("d", "고정", { locked: true })];
const frozen = JSON.stringify(store);
const upd = (o) => ({ id: "", type: "event", title: "", body: "", keywords: "", date: "", sourceRefs: ["t9"], ...o });

// add a new record; everything else untouched, absent characters stay
let out = c.applyNoteUpdates(store, [upd({ title: "새 만남", body: "새 인물이 나타났다", people: ["세아"] })], ["a", "b"], 5, []);
assert.equal(out.length, 5); for (const id of ["a", "b", "c", "d"]) assert.deepEqual(JSON.parse(JSON.stringify(out.find(x => x.id === id))), store.find(x => x.id === id), id + " unchanged");
assert.ok(out.find(x => x.title === "새 만남").people.includes("세아"), "new character added");
// change an existing record with an allowed id and keep its evidence
out = c.applyNoteUpdates(store, [upd({ id: "a", title: "지도 발견", body: "지도는 가짜로 밝혀졌다", sourceRefs: ["t1", "t9"] })], ["a"], 5, []);
assert.equal(out.find(x => x.id === "a").body, "지도는 가짜로 밝혀졌다"); assert.equal(out.length, 4);
// a promise is resolved: state changes, record stays (never deleted)
out = c.applyNoteUpdates(store, [upd({ id: "b", title: "약속", body: "약속을 지켰다", life: "resolved" })], ["b"], 5, []);
assert.equal(out.find(x => x.id === "b").life, "resolved"); assert.equal(out.length, 4);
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
console.log("memory delta ok");
