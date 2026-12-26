/* 1.10.87: small format slips of a light model are repaired, real problems are still set aside one by one, and a single
   passing failure of an automatic summary stays quiet. Real functions, fictional data only. */
"use strict";
const assert = require("node:assert/strict");
const { load, src } = require("./lib/policy-harness.cjs");
const plain = v => JSON.parse(JSON.stringify(v));
const failures = [], tests = [], test = (name, fn) => tests.push([name, fn]);
const { ctx } = load({ MEMORY_LANGUAGE: "", uid: p => p + "-new", now: () => 50 }, ["prepareApiNarrative", "applyNoteUpdates", "normalizeCards", "parseNoteUpdates", "assembleTurnResponse", "parseLoreJson"]);
const refs = ["r1", "r2"], turns = [{ ref: "r1", user: "서점으로 간다", ai: "비가 온다" }, { ref: "r2", user: "문을 연다", ai: "나루가 웃는다" }];
const base = { id: "", type: "event", title: "서점 방문", body: "가람이 서점에 갔다.", date: "", keywords: "서점", source: [1] };
const stored = (x = {}) => ctx.normalizeCards([{ id: "m1", type: "thread", title: "우산 약속", body: "가람은 우산을 돌려주기로 했다.", mode: "auto", source: "memory-ai", collection: "memory", sourceRefs: ["r0"], ...x }])[0];
const run = (updates, cards = []) => { const p = ctx.prepareApiNarrative(JSON.stringify({ summary: "가람은 서점에 갔다.", cards: [], updates }), refs, 6000, false, { cards, context: cards, turns }).parsed; return { ok: plain(p.updates), reviews: plain(p.reviews.map(r => r.reason)), fixed: p.sanitized }; };
const one = (x, cards) => { const r = run([{ ...base, ...x }], cards); assert.deepEqual(r.reviews, [], JSON.stringify(x)); assert.equal(r.ok.length, 1); return { ...r, u: r.ok[0] }; };

test("null, arrays, long text", () => {
  const r = one({ id: null, date: null, keywords: ["서점", "비"], people: null, knows: "가람", knowledgeDetail: null });
  assert.equal(r.u.keywords, "서점, 비"); assert.deepEqual(r.u.knows, ["가람"]); assert.equal(r.fixed, 1);
  const l = one({ date: "가".repeat(81), keywords: "나".repeat(600), knowledgeDetail: "다".repeat(2100) });
  assert.deepEqual([l.u.date.length, l.u.keywords.length, l.u.knowledgeDetail.length], [80, 500, 2000]);
  assert.equal(one({}).fixed, 0, "a clean item is not counted as repaired");
});
test("importance and life", () => {
  for (const [v, want] of [["3", 3], [3.5, 4], [0, 1], [6, 5], ["많음", undefined], [null, undefined], [true, undefined]]) assert.equal(one({ importance: v }).u.importance, want, String(v));
  assert.equal(one({ life: " Active " }).u.life, "active");
  assert.equal(one({ life: "진행" }).u.life, undefined);
  const done = stored({ life: "resolved" }), r = run([{ ...base, id: "m1", op: "change", type: "thread", title: done.title, body: "가람은 우산을 돌려주기로 했다. 이미 돌려줬다.", life: "unknown" }], [done]);
  assert.deepEqual(r.reviews, []); assert.equal(ctx.applyNoteUpdates([done], r.ok, ["m1"], 60, turns)[0].life, "resolved", "an unknown life never reopens a finished thread");
});
test("op and temporary ids", () => {
  assert.equal(one({ op: "add", id: "new-1" }).u.id, ""); assert.equal(one({ op: "Create", id: "temp" }).u.op, "add"); assert.equal(one({ op: null }).u.op, undefined);
  const old = stored(), body = old.body + " 비가 그쳤다.";
  let r = one({ op: "add", id: "m1", type: "thread", title: old.title, body }, [old]); assert.deepEqual([r.u.op, r.u.id], ["change", "m1"]);
  r = one({ op: "add", type: "thread", title: old.title, body }, [old]); assert.deepEqual([r.u.op, r.u.id], ["change", "m1"], "same title, no id");
  r = one({ op: "add", id: "m1", type: "thread", title: "다른 약속", body: "나루는 책을 빌려주기로 했다." }, [old]); assert.deepEqual([r.u.op, r.u.id], ["add", ""]);
  const out = ctx.applyNoteUpdates([old], r.ok, ["m1"], 60, turns); assert.equal(out.find(c => c.id === "m1").body, old.body, "the stored record is untouched");
});
test("type names", () => {
  assert.equal(one({ type: "인물" }).u.type, "character"); assert.equal(one({ type: " NPC " }).u.type, "character"); assert.equal(one({ type: "Item" }).u.type, "item");
  for (const t of ["episode", "milestone", "place"]) assert.equal(one({ type: t }).u.type, t, "an exact note type is never renamed");
  assert.equal(run([{ ...base, type: "없는종류" }]).reviews.length, 1); assert.equal(run([{ ...base, type: "fixed" }]).reviews.length, 1);
});
test("two current states", () => {
  const st = x => ({ ...base, type: "state", title: "현재 상태", ...x });
  let r = run([st({ body: "가람은 거리에 있다." }), base, st({ body: "가람은 서점에 있다." })]);
  // 1.10.89 (review): the state that is not used is kept for the user instead of being dropped in silence.
  assert.equal(r.reviews.length, 1); assert.match(r.reviews[0], /현재 상태가 둘로/); assert.deepEqual(r.ok.filter(u => u.type === "state").map(u => u.body), ["가람은 서점에 있다."]); assert.equal(r.ok.length, 2); assert.equal(r.fixed, 0);
  r = run([st({ body: "가람은 서점에 있다." }), st({ body: "가람은 서점에 있다. " })]); assert.deepEqual(r.reviews, [], "the same text twice needs no review"); assert.equal(r.fixed, 1);
  r = run([st({ body: "가람은 거리에 있다." }), st({ body: "" })]); assert.equal(r.ok[0].body, "가람은 거리에 있다.", "an empty last one does not win");
  const old = stored({ type: "state", title: "현재 상태", mode: "always" });
  r = run([st({ id: "m1", op: "change", body: "가람은 거리에 있다." }), st({ op: "add", body: "가람은 서점에 있다." })], [old]);
  assert.equal(r.reviews.length, 1); assert.deepEqual([r.ok[0].id, r.ok[0].op], ["m1", "change"]);
});
test("lorebook types in Korean", () => {
  const cards = ["장소", " 물건 ", "NPC", "lore", "없는종류"].map((type, i) => ({ type, title: "카드" + i, body: "내용 " + i, date: "", keywords: "카드" + i, source: [1] }));
  const p = ctx.prepareApiNarrative(JSON.stringify({ summary: "요약", cards, updates: [] }), refs, 6000, true).parsed;
  assert.deepEqual(plain(p.cards.map(c => c.type)), ["lore", "item", "character", "lore"]); assert.equal(p.reviews.length, 1);
});
test("words around a broken answer", () => {
  const want = { summary: "첫줄\n둘째줄" }, body = '{"summary": "첫줄\n둘째줄",}';
  for (const x of ["요약입니다.\n" + body, body + "\n이상입니다.", "결과:\n```json\n" + body + "\n```\n끝", "'요약' \"결과\"\n" + body]) assert.deepEqual(plain(ctx.parseLoreJson(x)), want, x);
  assert.deepEqual(plain(ctx.parseLoreJson('안내 {"a":"닫는 } 와 [ 는 글자",} 끝')), { a: "닫는 } 와 [ 는 글자" });
  assert.deepEqual(plain(ctx.parseLoreJson("[" + body + ",]")), [want], "1.11.49: a bare list");
  assert.deepEqual(plain(ctx.parseLoreJson('{"a":[{"n":1,text":"말, body\\": 도 글자",\n likes":2},{ok":true}]}')), { a: [{ n: 1, text: '말, body": 도 글자', likes: 2 }, { ok: true }] }, "1.11.50: a field name without its first quote");
  for (const x of ['{"a":1,b:2}', '{"a":1,b c":2}', '{"a":"x"b":2}', '{"a":1,text":"끝']) assert.throws(() => ctx.parseLoreJson(x), undefined, x);
  for (const x of [body + body, "예시 {} 결과 " + body, "[" + body + "]x", "설명 [" + body + "]", "[" + body + "][" + body + "]", body + " 참고 [1]", "[1] " + body, "설명 " + body.slice(0, -2)]) assert.throws(() => ctx.parseLoreJson(x), undefined, x);
});
test("real problems stay blocked, alone", () => {
  const old = stored(), bad = [
    { ...base, title: "" }, { ...base, body: " " }, { ...base, op: "change", id: "ghost", title: "없는 기억" }, { ...base, op: "resolve", title: "id 없음" },
    { ...base, title: "충돌", knows: ["가람"], notKnows: ["가람"] }, { ...base, title: "충돌2", suspects: ["가람"], mistaken: ["가람"] },
    { ...base, type: "thread", op: "delete", id: "m1", title: old.title, source: [] , sourceRefs: [] }, { ...base, op: "erase", title: "모르는 동작" }, "글자", null];
  const kept = stored({ sourceRefs: ["r1", "r2"] });
  const r = run([base, ...bad, { ...base, title: "문 열기", body: "가람이 문을 열었다.", source: [2] }], [kept]);
  assert.deepEqual(r.ok.map(u => u.title), ["서점 방문", "문 열기"]); assert.equal(r.reviews.length, bad.length);
});
test("an id that was not offered", () => {
  const old = stored(), p = ctx.prepareApiNarrative(JSON.stringify({ summary: "요약", cards: [], updates: [{ ...base, id: "m1", op: "change", type: "thread", title: old.title }] }), refs, 6000, false, { cards: [old], context: [{ ...old, readOnly: true }], turns }).parsed;
  assert.equal(p.updates.length, 0); assert.equal(p.reviews.length, 1);
});
test("broken JSON", () => {
  assert.deepEqual(plain(ctx.parseLoreJson('{"a":"첫 줄\n둘째\t줄, ] 그대로",\n "b":[1,2,],}')), { a: "첫 줄\n둘째\t줄, ] 그대로", b: [1, 2] });
  assert.deepEqual(plain(ctx.parseLoreJson('{"a":"따옴표 \\" 와 ,} 는 그대로",}')), { a: '따옴표 " 와 ,} 는 그대로' });
  for (const cut of ['{"a":"잘린', '{"a":1', '{"a":1}{"a":2}', "설명 없이 글"]) assert.throws(() => ctx.parseLoreJson(cut), undefined, cut);
  const seg = "가람은 서점에 들어가 책을 골랐다.\n나루가 뒤따라왔다.";
  assert.match(JSON.parse(ctx.assembleTurnResponse('{"segment":"' + seg + '","updates":[],}', "앞 이야기", 2000, 2)).summary, /앞 이야기[\s\S]*나루가/);
});
test("strict parser and hand import are unchanged", () => {
  for (const x of [{ date: null }, { keywords: ["a"] }, { importance: "3" }, { life: "Active" }, { op: "add", id: "new-1" }]) assert.throws(() => ctx.parseNoteUpdates([{ ...base, ...x }], refs), JSON.stringify(x));
  const manual = src.slice(src.indexOf("  function parseNarrativeManual("), src.indexOf("  async function exportInitialPart("));
  assert.ok(manual.includes("parseModelJson(raw)") && !/repairApiCard|parseLoreJson|singleState/.test(manual));
});

// quiet first failure: the real generateVerifiedSummary with a failing request
function summary() {
  const env = { turns: 20, model: "m1", error: null, sent: 0, ended: [] };
  const seed = {
    env, summaryTask: null, hostRoomId: () => "r", isOoc: () => false, panelOpen: () => false, parentActionBusy: false,
    apiLabels: {}, now: () => 1, getSecrets: async () => ({}), getSettings: async () => ({ apiProvider: "gemini", apiModels: { gemini: env.model } }),
    archiveTurns: () => Array.from({ length: env.turns }, (_, i) => ({ ref: "t" + i, user: "u", ai: "a" })),
    summaryEligibility: () => ({ kind: "ready", turns: [{ ref: "t0", user: "u", ai: "a" }], n: { text: "", refs: [], updatedAt: 0 } }),
    getState: async () => ({ rooms: { r: room } }), summaryStep() {}, traceDiag() {}, memoryDiag() {}, selectedApiKey: () => "k", archiveInterval: () => 1,
    beginSummaryTask: () => ({ detail: "작업" }), endSummaryTask: (_t, state, detail) => env.ended.push([state, detail]),
    narrativeTarget: () => 6000, canReuseSummarySource: () => true, narrativePrefix() {}, noteVersion: () => "v", notePromptContext: () => [], turnPrompt: () => "p", combinedGuide: () => "",
    regularChunk: t => t, memoryApiProfile: () => ({ outputTokens: 1 }), autoStartFirstBuild: async () => null, noticeAutoSummaryBlocked() {}, commitArchiveDraft: async () => {}, autoLoreAfterSummary: async () => "",
    validatedNarrativeRequest: async () => { env.sent++; if (env.error) throw env.error(); throw Object.assign(Error("응답 뒤 중단"), { after: true }); }
  };
  const room = { archiveLedger: { rows: [], verifiedAt: 1 }, fullImport: {}, narrative: { refs: [], updatedAt: 0 } };
  const c = load(seed, ["generateVerifiedSummary", "holdAutoSummary", "autoSummaryHold"]).ctx;
  return { env, c, go: async (force = false, task = null) => { const sent = env.sent; let r, e; try { r = await c.generateVerifiedSummary("r", room, force, task, true); } catch (x) { e = x; } return { sent: env.sent - sent, r, e, end: env.ended.at(-1) }; } };
}
const E = { net: () => Object.assign(Error("네트워크"), { zlmRetry: true, zlmWaitMs: 500 }), limit: () => Object.assign(Error("HTTP 429"), { zlmRetry: true, zlmHttp: 429 }), json: () => Object.assign(Error("형식"), { zlmValidation: {} }) };
test("first passing failure is quiet, the second is told", async () => {
  for (const [name, err] of Object.entries(E)) {
    const { env, go } = summary(); env.error = err;
    let x = await go(); assert.equal(x.e.zlmQuiet, true, name); assert.equal(x.end[0], "idle");
    x = await go(); assert.deepEqual([x.sent, x.r.kind], [0, "paused"], "no resend until a new turn");
    env.turns++; x = await go(); assert.equal(x.sent, 1); assert.ok(!x.e.zlmQuiet); assert.equal(x.end[0], "error"); assert.match(x.e.message, /2턴/);
    for (const [wait, next] of [[2, 4], [4, 5], [5, 5]]) {
      for (let i = 1; i < wait; i++) { env.turns++; assert.equal((await go()).sent, 0, "waits " + wait); }
      env.turns++; x = await go(); assert.equal(x.sent, 1); assert.equal(x.end[0], "error", "still failing: told again"); assert.ok(x.e.message.includes(next + "턴 더"));
    }
  }
});
test("settings problems and possibly billed requests are told at once", async () => {
  for (const err of [() => Object.assign(Error("HTTP 401"), { zlmHttp: 401 }), () => Error("API 키가 없습니다"), () => Object.assign(Error("끊김"), { zlmRetry: true, zlmWaitMs: 30000 }), () => Object.assign(Error("거부"), { zlmReason: "content-blocked" })]) {
    const { env, go } = summary(); env.error = err; const x = await go(); assert.ok(!x.e.zlmQuiet); assert.equal(x.end[0], "error"); assert.equal((await go()).sent, 1, "not held");
  }
});
test("a manual summary is never held or quiet; another model starts over", async () => {
  const { env, go } = summary(); env.error = E.json; await go();
  let x = await go(true, { detail: "수동" }); assert.equal(x.sent, 1); assert.ok(!x.e.zlmQuiet);
  env.model = "m2"; x = await go(); assert.equal(x.sent, 1); assert.equal(x.e.zlmQuiet, true);
});
test("callers", () => {
  assert.ok(/id===hostRoomId\(\)&&!e\.zlmQuiet\)showToast\("대화 수집 또는 자동 요약 실패/.test(src));
  assert.ok(src.includes("checked}=response;autoSummaryHold.delete(id);"), "an accepted answer clears the count");
  assert.ok(src.includes('ctrl.signal.aborted||x?.zlmPaused?Object.assign(Error("cancelled"),{name:"AbortError"})'), "cancel is not an error");
});
(async () => {
  for (const [n, f] of tests) try { await f(); } catch (e) { failures.push(n); console.log("FAIL " + n + ": " + e.message.split("\n").slice(0, 6).join(" ")); }
  assert.equal(failures.length, 0); console.log("API repair, isolation and quiet retry passed (" + tests.length + ")");
})().catch(e => { console.error(e.message); process.exitCode = 1; });
