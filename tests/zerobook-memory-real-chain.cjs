// The memory unit tests replace normalizeCards / noteKind / memoryAvailability / isLocked with stand-ins (identity,
// always true, "locked flag only"). This runs the REAL helpers end to end on messy stored cards and model output:
// normalize -> validate the AI's changes -> merge -> choose what goes into the next request. Fictional data only.
"use strict";
const vm = require("node:vm"), fs = require("node:fs"), assert = require("node:assert/strict");
const source = fs.readFileSync(__dirname + "/../zerobook.user.js", "utf8");
function boot(overrides, props = {}) {
  const src = source.replace("globalThis.__ZLM_TEST_API__ = {", () => overrides + "\n    globalThis.__ZLM_TEST_API__ = {");
  const context = { crypto, URL, URLSearchParams, console, TextEncoder, TextDecoder, document: {}, window: {}, navigator: { locks: { request: async (k, o, f) => f({}) } },
    __ZLM_TEST__: true, location: { origin: "https://zeta-ai.io", pathname: "/ko/rooms/a" }, setTimeout, clearTimeout, GM_getValue: async (k, d) => d, GM_setValue: async () => {}, GM_deleteValue: async () => {}, ...props };
  vm.runInNewContext(src, context); return context;
}
const env = {}; boot("env.api={normalizeCards,parseNoteUpdates,applyNoteUpdates,notePromptContext,isLocked,memoryAvailability,noteKind};", { env });
const A = env.api, plain = x => JSON.parse(JSON.stringify(x));
const raw = (id, title, extra = {}) => ({ id, collection: "memory", type: "event", title, body: title + " 내용", people: [], updatedAt: 10, source: "memory-ai", sourceRefs: ["t1"], knows: [], notKnows: [], uncertain: [], life: "active", ...extra });

// 1. messy stored cards are cleaned by the real normalizer
const stored = [
  raw("a", "지도 발견"), raw("m", "직접 쓴 메모", { source: "memory-manual" }), raw("d", "지워진 일", { deleted: true, sourceRefs: ["t3"], deletedEvidence: ["t4"] }),
  raw("x", "알 수 없는 종류", { type: "no-such-type" }), { id: 5, type: "event", title: "숫자 id" }, null, "문자열", raw("v", "비활성", { availability: "archived" }),
  raw("a", "지도 발견(옛 사본)", { updatedAt: 3 }), raw("w", "이상한 상태", { availability: "weird", life: "???" })
];
const norm = plain(A.normalizeCards(stored));
assert.deepEqual(norm.map(c => c.id).sort(), ["a", "d", "m", "v", "w"], "unknown type, non-string id, null and text entries are dropped; the older copy of a duplicate id loses");
assert.equal(norm.find(c => c.id === "a").title, "지도 발견", "the newer copy of a duplicate id wins");
assert.equal(norm.find(c => c.id === "w").availability, "active", "an invalid availability becomes active");
assert.equal(A.isLocked(norm.find(c => c.id === "m")), true, "a manual memory counts as locked even without the locked flag (a flag-only stand-in misses this)");
assert.equal(A.isLocked(norm.find(c => c.id === "a")), false);

// 2. the AI's changes go through the real validator and merger
const turns = ["t1", "t2", "t9"];
const upd = o => ({ id: "", type: "event", title: "", body: "", keywords: "", date: "", sourceRefs: ["t9"], ...o });
const merge = (list, allowed) => plain(A.applyNoteUpdates(stored, list, allowed, 50, []));
let out;
{ // refused outright (the AI is told to retry) or ignored - in no case rewritten
  let body = null; try { body = merge([upd({ id: "m", title: "직접 쓴 메모", body: "AI가 고치려 함" })], ["m"]).find(c => c.id === "m").body; } catch (e) { assert.match(e.message, /수정할 수 없는|허용/); }
  assert.ok(body === null || body === "직접 쓴 메모 내용", "a manual memory is never rewritten by the AI");
}
assert.throws(() => merge([upd({ id: "d", title: "지워진 일", body: "되살리기" })], ["d"]), /수정할 수 없는|ID/, "a deleted memory cannot be edited");
assert.throws(() => merge([upd({ id: "zzz", title: "없음" })], ["zzz"]), /기존 기억에 없는/, "an unknown id is refused");
assert.throws(() => merge([upd({ id: "a", title: "지도 발견", body: "허용 안 됨" })], []), /허용되지 않은/, "an id not offered this time is refused");
assert.throws(() => merge([upd({ id: "v", title: "비활성", body: "x" })], ["v"]), /수정할 수 없는/, "an archived memory cannot be edited");
out = merge([upd({ title: "지워진 일", body: "같은 근거로 다시 만든 것", sourceRefs: ["t3"] })], []);
assert.equal(out.filter(c => c.title === "지워진 일").length, 1, "a deleted memory is not recreated from the same evidence");
out = merge([upd({ title: "지워진 일", body: "새 근거가 생겼다", sourceRefs: ["t9"] })], []);
assert.equal(out.filter(c => c.title === "지워진 일").length, 2, "new evidence may create it again");
out = merge([upd({ id: "a", title: "지도 발견", body: "지도는 가짜였다", sourceRefs: ["t1", "t9"] })], ["a"]);
assert.equal(out.find(c => c.id === "a").body, "지도는 가짜였다"); assert.equal(out.find(c => c.id === "m").body, "직접 쓴 메모 내용");
// the same updates through the real parser: a bad item is refused as a whole
assert.throws(() => A.parseNoteUpdates([{ id: "", type: "no-such-type", title: "x", body: "y", keywords: "", date: "", sourceRefs: ["t9"] }], new Set(turns)), /허용되지 않는|type/);
assert.throws(() => A.parseNoteUpdates("not a list", new Set(turns)));

// 3. what goes into the next request: only active, undeleted memories; the manual one is read-only
const ctx = plain(A.notePromptContext(stored, [{ user: "지도 이야기", ai: "메모" }]));
const ids = ctx.map(c => c.id);
assert.ok(ids.includes("a") && ids.includes("m") && ids.includes("w"), "active memories are offered");
assert.ok(!ids.includes("d") && !ids.includes("v") && !ids.includes("x"), "deleted, archived and invalid memories are not offered: " + ids);
assert.equal(ctx.find(c => c.id === "m").readOnly, true, "a manual memory is offered read-only");
assert.equal(ctx.find(c => c.id === "a").readOnly, false);
console.log("memory real chain ok");
