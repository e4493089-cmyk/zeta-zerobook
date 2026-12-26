"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");

const root = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(root, "zerobook.user.js"), "utf8").replace(/\r\n/g, "\n");
const block = src.match(/\/\/ ZEROBOOK_ADDON_ENGINE_BEGIN[\s\S]*?\/\/ ZEROBOOK_ADDON_ENGINE_END/);
assert.ok(block, "ZEROBOOK_ADDON_ENGINE_BEGIN/END block not found");

// Build isolated VM harness for engine functions
const gmStore = new Map();
const idbStore = new Map();
let backendMode = "gm", bookRooms = {};
const diagLog = [];

const ctx = vm.createContext({
  console,
  TextEncoder,
  TextDecoder,
  btoa: s => Buffer.from(s, "binary").toString("base64"),
  crypto: crypto.webcrypto,
  EDITION: { id: "beta", catalogBranch: "beta" },
  ADDON_ENGINE_VERSION: 1,
  CARD_TYPES: {
    fixed: "고정 설정", milestone: "이정표", spine: "핵심 서사", episode: "날짜별 에피소드",
    knowledge: "인지·비밀", place: "장소·조직", world: "세계관", event: "사건 로그",
    character: "인물 카드", relation: "인물 관계", item: "중요 물품", lore: "세계관 자료",
    keyword: "키워드북", thread: "미해결 떡밥", quote: "중요 대사", speech: "호칭·말투",
    state: "현재 상태", ooc: "OOC 보관함"
  },
  inChatFrame: true, // skip panelSheets push
  panelSheets: [],
  encoder: new TextEncoder(),
  now: () => 1700000000000,
  clone: v => JSON.parse(JSON.stringify(v)),
  equalData: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  stripFence: t => String(t).replace(/^```(?:markdown|json)?\s*|\s*```$/g, "").trim(),
  clean: s => String(s || "").trim(),
  isOoc: s => String(s || "").startsWith("[OOC]"),
  archiveTurns: rows => rows || [],
  emptyRoom: id => ({ roomId: id, turns: [], cards: [], narrative: { text: "", stale: false } }),
  normalizeNarrative: n => n || { text: "", stale: false },
  visibleCards: r => r?.cards || [],
  memoryAvailability: v => v || "active",
  knowledgePeople: r => [...new Set((r?.cards || []).flatMap(c => c.people || []))],
  knowledgeRows: (r, who) => (r?.cards || []).filter(c => c.type === "knowledge").map(card => ({
    card,
    state: card.hiding?.includes(who) ? "hiding"
      : card.mistaken?.includes(who) ? "mistaken"
      : card.suspects?.includes(who) ? "suspects"
      : card.knows?.includes(who) ? "known"
      : card.notKnows?.includes(who) ? "unknown"
      : card.uncertain?.includes(who) ? "uncertain" : "unrecorded"
  })),
  storageBackend: async () => backendMode,
  getState: async () => ({ rooms: bookRooms }),
  get: async (k, fb) => (gmStore.has(k) ? JSON.parse(JSON.stringify(gmStore.get(k))) : fb),
  set: async (k, v) => { gmStore.set(k, JSON.parse(JSON.stringify(v))); },
  deleteValue: async k => { gmStore.delete(k); },
  vaultRead: async k => (idbStore.has(k) ? JSON.parse(JSON.stringify(idbStore.get(k))) : null),
  vaultWrite: async (k, v) => { idbStore.set(k, JSON.parse(JSON.stringify(v))); },
  vaultDelete: async k => { idbStore.delete(k); },
  serializedMutation: async (_domain, fn) => fn(),
  runtimeDiag: (ev, data) => diagLog.push({ ev, data }),
  diagReason: e => e?.zlmReason || "other"
});

vm.runInContext(require("./addon-dependencies.cjs")(src) + block[0], ctx);

const validUserPreset = {
  specVersion: 1,
  id: "user.sample-test",
  version: "1.0.0",
  minEngine: 1,
  name: "테스트 애드온",
  icon: "✦",
  description: "범용 엔진 검증용 가상 프리셋",
  genres: ["common"],
  author: "tester",
  license: "CC-BY-4.0",
  forkedFrom: null,
  targets: { modes: ["one"], default: "one" },
  references: [
    { id: "recent", source: "turns.recent", count: 10, maxChars: 4000 },
    { id: "secrets", source: "cards", types: ["knowledge"], perspective: "target", maxChars: 2000 }
  ],
  state: { tab: { type: "enum", values: ["a", "b"], default: "a" } },
  actions: [{ id: "make", type: "generate", label: "생성" }],
  prompt: { system: "가상 역할극 도우미", user: "{{ref.recent}}\n{{ref.secrets}}", language: "ko", temperature: 0.7 },
  output: { mode: "json", schema: { title: { type: "text", max: 80 }, items: { type: "list", max: 5, item: { type: "text", max: 100 } } } },
  template: { main: "<section class=\"box\"><h3>{{output.title}}</h3>{{#each output.items}}<p>{{@number}}. {{this}}</p>{{/each}}</section>", empty: "<p>비어 있음</p>" },
  styles: { css: ".box{padding:12px;background:linear-gradient(#fff,#f5f5f5)}" },
  resources: { badge: { type: "svg", inline: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><circle cx='5' cy='5' r='4'/></svg>" } },
  memory: { allowed: false },
  limits: { promptChars: 10000 }
};

// 1. Preset validation tests
assert.equal(ctx.validateAddonPreset(validUserPreset, false).ok, true, "valid user preset must pass");
for (const output of [{ mode: "json", fields: { text: { type: "text" } } }, { mode: "json", schema: {} }]) assert.match(ctx.validateAddonPreset({ ...validUserPreset, output }, false).errors.join(), /output\.schema/, "a preset that can only render blanks must be rejected");
{
  const bad = JSON.parse(JSON.stringify(validUserPreset));
  bad.unknownField = 123;
  assert.equal(ctx.validateAddonPreset(bad, false).ok, false, "unknown top-level field must be rejected");
}
{
  const bad = JSON.parse(JSON.stringify(validUserPreset));
  bad.references.push({ id: "x", source: "cards", types: ["ooc"], maxChars: 500 });
  assert.equal(ctx.validateAddonPreset(bad, false).ok, false, "ooc card reference must be rejected");
}
{
  const bad = JSON.parse(JSON.stringify(validUserPreset));
  bad.resources.ext = { type: "svg", src: "resources/x.svg" };
  assert.equal(ctx.validateAddonPreset(bad, false).ok, false, "user preset resource src must be rejected");
}
{
  // CSS escape attack: \75rl(
  assert.ok(ctx.validateAddonCss("body{background:\\75rl(https://evil.example/x)}"), "hex-escaped url() must be rejected");
  assert.ok(ctx.validateAddonCss("@import 'https://evil.example/a.css';"), "@import must be rejected");
  assert.ok(ctx.validateAddonCss("@font-face{font-family:a}"), "@font-face must be rejected");
  assert.equal(ctx.validateAddonCss(".a{background:repeating-linear-gradient(transparent 0, #eee 28px)}"), null, "gradients must be allowed");
}
{
  // SVG attacks
  assert.ok(ctx.validateAddonSvg("<svg><script>alert(1)</script></svg>"), "SVG script rejected");
  assert.ok(ctx.validateAddonSvg("<svg><foreignObject>hi</foreignObject></svg>"), "SVG foreignObject rejected");
  assert.ok(ctx.validateAddonSvg("<svg><image href='https://evil.example/1.png'/></svg>"), "SVG external href rejected");
  assert.equal(ctx.validateAddonSvg("<svg><use href='#local'/></svg>"), null, "SVG local #href allowed");
}
{
  const bad = JSON.parse(JSON.stringify(validUserPreset));
  bad.template.main = "<p>{{output.__proto__.polluted}}</p>";
  assert.equal(ctx.validateAddonPreset(bad, false).ok, false, "__proto__ path must be rejected");
}
{
  const bad = JSON.parse(JSON.stringify(validUserPreset));
  bad.prompt.user = "{{secrets.apiKey}}";
  assert.equal(ctx.validateAddonPreset(bad, false).ok, false, "unknown prompt variable must be rejected");
}

// 2. Permission expansion check
{
  const next = JSON.parse(JSON.stringify(validUserPreset));
  assert.equal(ctx.isPermissionExpanded(validUserPreset, next), false);
  next.memory.allowed = true;
  assert.equal(ctx.isPermissionExpanded(validUserPreset, next), true, "memory.allowed false->true is expansion");
  const next2 = JSON.parse(JSON.stringify(validUserPreset));
  next2.references[0].maxChars = 9000;
  assert.equal(ctx.isPermissionExpanded(validUserPreset, next2), true, "increased maxChars is expansion");
  // Two references reading the same source (people + secrets from cards) must be
  // compared to their own old counterpart, not to whichever came last.
  const twoCards = { ...validUserPreset, references: [
    { id: "people", source: "cards", types: ["character", "relation"], maxChars: 4000 },
    { id: "secrets", source: "cards", types: ["knowledge"], maxChars: 3000 }] };
  assert.equal(ctx.isPermissionExpanded(twoCards, JSON.parse(JSON.stringify(twoCards))), false, "identical repeated-source references are not an expansion");
  const moreSecrets = JSON.parse(JSON.stringify(twoCards)); moreSecrets.references[1].types.push("event");
  assert.equal(ctx.isPermissionExpanded(twoCards, moreSecrets), true, "a new card type is still an expansion");
  const biggerSecrets = JSON.parse(JSON.stringify(twoCards)); biggerSecrets.references[1].maxChars = 3500;
  assert.equal(ctx.isPermissionExpanded(twoCards, biggerSecrets), true, "a larger secrets allowance is an expansion even though people reads more");
  const newSource = JSON.parse(JSON.stringify(twoCards)); newSource.references.push({ id: "past", source: "records", maxChars: 100 });
  assert.equal(ctx.isPermissionExpanded(twoCards, newSource), true, "a new source is an expansion");
}

// 3. Template rendering, escaping, helpers, depth & iteration limits
{
  const rendered = ctx.renderAddonTemplate(validUserPreset.template.main, {
    output: { title: "<b>제목</b>", items: ["하나", "둘"] }
  });
  assert.ok(rendered.includes("&lt;b&gt;제목&lt;/b&gt;"), "text interpolation must escape HTML");
  assert.ok(rendered.includes("1. 하나") && rendered.includes("2. 둘"), "@number helper must work");

  const cmp = ctx.renderAddonTemplate("{{#eq state.tab 'a'}}OK{{else}}NO{{/eq}}{{#lt state.n 3}}YES{{/lt}}", { state: { tab: "a", n: 2 } });
  assert.equal(cmp, "OKYES");

  // Iteration limit (> 2000)
  const bigList = Array.from({ length: 2005 }, (_, i) => i);
  assert.throws(() => ctx.renderAddonTemplate("{{#each items}}x{{/each}}", { items: bigList }), /반복 상한/);
}

// 4. Character perspective secret leak prevention across ALL references
{
  const room = {
    roomId: "r1",
    narrative: { text: "서사 요약 본문", stale: false },
    turns: [
      { ref: "t1", user: "안녕", ai: "@서도윤: 어서 오세요." },
      { ref: "t2", user: "비밀 편지를 숨겼다", ai: "@강민재: 아무도 몰라야 해." }
    ],
    cards: [
      { id: "k1", type: "knowledge", title: "숨긴 계약서", body: "실제 진실은 민재가 계약서를 숨김", notKnows: ["서도윤"], sourceRefs: ["t2"] },
      { id: "k2", type: "knowledge", title: "열쇠 위치", body: "카운터 아래", hiding: ["서도윤"], knows: ["서도윤"], sourceRefs: ["t1"] },
      { id: "k3", type: "knowledge", title: "오해한 약속", body: "실제 진실은 취소됨", mistaken: ["서도윤"], knowledgeDetail: "하은이 금요일에 온다고 오해함", sourceRefs: ["t1"] }
    ]
  };
  const col = ctx.collectAddonReferences(validUserPreset, room, ["서도윤"]);
  assert.ok(!col.refs.secrets.includes("숨긴 계약서"), "unknown secret must be excluded");
  assert.ok(!col.refs.recent.includes("비밀 편지를 숨겼다"), "turn linked to unknown secret must be masked from turns.recent");
  assert.ok(col.refs.secrets.includes("[알고 있으나 숨기는 중] 열쇠 위치"), "hiding knowledge must be included with label");
  assert.ok(col.refs.secrets.includes("하은이 금요일에 온다고 오해함"), "mistaken must include knowledgeDetail");
  assert.ok(!col.refs.secrets.includes("실제 진실은 취소됨"), "mistaken must not leak ground truth body");
}

// 4a. 1.11.29: what does not fit is the oldest part; the latest scene always reaches the AI
{
  const room = { roomId: "r3", narrative: { text: Array.from({ length: 200 }, (_, i) => "장면 " + i + "번에서 둘은 걸었다.").join(" "), stale: false }, turns: Array.from({ length: 150 }, (_, i) => ({ turnId: "t" + i, user: "말 " + i, ai: "답 " + i + " " + "가".repeat(60) })), cards: [] };
  const go = (ref, r = room, opts) => ctx.collectAddonReferences({ ...validUserPreset, references: [{ id: "x", ...ref }, { id: "notes", source: "cards", types: ["knowledge"], perspective: "target", maxChars: 500 }] }, r, ["서도윤"], opts).refs.x;
  let x = go({ source: "turns.recent", count: 20, maxChars: 500 });
  assert.match(x, /답 149 /); assert.match(x, /^\[\d+\] 사용자: 말 /, "whole turns only"); assert.ok(x.length <= 500 && !x.includes("답 130 "));
  x = go({ source: "turns.range", range: "last100", maxChars: 500 }); assert.match(x, /답 149 /); assert.ok(!x.includes("답 50 "));
  assert.match(go({ source: "turns.range", range: "last100", maxChars: 500 }, room, { rangeStart: 3, rangeEnd: 90 }), /^\[1\] 사용자: 말 2\n/, "a chosen range starts where the user said");
  x = go({ source: "turns.recent", count: 5, maxChars: 40 }); assert.equal(x.length, 40); assert.ok(room.turns.at(-1).ai.endsWith(x.slice(-20)), "one long turn keeps its end");
  x = go({ source: "narrative", maxChars: 600 }); assert.ok(x.length <= 600);
  assert.match(x, /^장면 0번에서 둘은 걸었다\./); assert.match(x, /걸었다\.\n\(중략\)\n장면 \d+번에서/); assert.match(x, /장면 199번에서 둘은 걸었다\.$/);
  const secret = { id: "k", type: "knowledge", title: "숨긴 반지", body: "반지를 숨겼다.", notKnows: ["서도윤"], sourceRefs: ["zz"] };
  x = go({ source: "narrative", maxChars: 600 }, { ...room, cards: [secret] }); assert.ok(x.length <= 600); assert.match(x, /장면 199번에서[^]*\[주의: 대상 인물이 모르는[^\]]*\]$/, "the warning is never cut off");
  assert.equal(go({ source: "narrative", maxChars: 90000 }).includes("(중략)"), false, "a story that fits is sent as it is");
  // 1.11.32: a story without sentence ends is not lost, a tiny limit is kept, and switching the notes off does not switch the protection off
  for (const text of ["가".repeat(4990) + "끝.", "가".repeat(5000)]) { x = go({ source: "narrative", maxChars: 1000 }, { ...room, narrative: { text, stale: false } }); assert.ok(x.length > 900 && x.length <= 1000, "length " + x.length); assert.ok(x.endsWith(text.slice(-20))); }
  for (const maxChars of [30, 45, 50, 60, 100]) { x = go({ source: "narrative", maxChars }, { ...room, cards: [secret] }); assert.ok(x.length <= maxChars); if (maxChars >= 50) assert.match(x, /언급하지 말 것\]$/, "limit " + maxChars); }
  x = go({ source: "turns.recent", count: 5, maxChars: 2000 }, { ...room, turns: [...room.turns, { turnId: "z", ref: "zz", user: "반지를 숨겼다", ai: "그래" }], cards: [secret] }, { disabledRefs: ["notes"] }); assert.ok(!x.includes("반지") && x.includes("답 149 "));
  // 1.11.30: with too many notes, people come first and then the latest events
  const notes = [...Array.from({ length: 60 }, (_, i) => ({ id: "e" + i, type: "event", title: "사건 " + i + "번", body: "가상 내용 " + i, updatedAt: i + 1 })), { id: "p", type: "character", title: "서도윤", body: "가상 인물", updatedAt: 1 }];
  x = go({ source: "cards", types: ["character", "event"], maxChars: 300 }, { ...room, cards: notes });
  assert.match(x, /^\[[^\]]+\] 서도윤/); assert.match(x, /사건 59번/); assert.ok(!x.includes("사건 0번"));
}

// 4b. 1.11.23: the real room keeps turns without a reference, and a secret may rest on a whole stretch
{
  const raw = [["안녕.", "@서도윤: 오늘 날씨가 좋네요."], ["(혼자 있다)", "@강민재: 은색 반지를 서랍 밑에 숨겼다."], ["산책하자.", "@서도윤: 강가로 가요."]];
  const make = (card, people = ["서도윤", "강민재"]) => ({ roomId: "r2", participantNames: people, narrative: { text: "둘은 강가를 걸었다. 민재는 은색 반지를 서랍 밑에 숨겼다. 저녁에는 비가 왔다.", stale: false },
    turns: raw.map(([user, ai], i) => ({ turnId: "t" + i, user, ai })), archiveLedger: { rows: raw.map(([user, ai], i) => ({ turnId: "t" + i, ref: "t" + i + ":h", user, ai })) },
    cards: [{ id: "k", type: "knowledge", title: "숨긴 반지", body: "은색 반지를 서랍 밑에 숨겼다.", sourceRefs: ["t1:h"], ...card }] });
  const go = card => ctx.collectAddonReferences({ ...validUserPreset, references: [...validUserPreset.references.filter(x => x.id !== "story"), { id: "story", source: "narrative", maxChars: 2000 }] }, make(card), ["서도윤"]).refs;
  let refs = go({ notKnows: ["서도윤"] }); assert.ok(!refs.recent.includes("혼자 있다"), "the turn itself is left out"); assert.match(refs.recent, /날씨가 좋네요[\s\S]*강가로/);
  assert.ok(!refs.story.includes("서랍")); assert.match(refs.story, /강가를 걸었다\. 저녁에는 비가/);
  for (const x of [{ notKnows: ["서도윤"], evidenceScope: "chunk", sourceRefs: ["t0:h", "t1:h", "t2:h"] }, { mistaken: ["서도윤"] }, { suspects: ["서도윤"] }, { uncertain: ["서도윤"] }, { knows: ["강민재"] }, {}]) { refs = go(x); assert.ok(!(refs.recent + refs.story).includes("서랍"), "no truth: " + JSON.stringify(x)); assert.match(refs.recent, /날씨가 좋네요[\s\S]*혼자 있다[\s\S]*강가로/, "the rest of the stretch stays"); }
  // 1.11.33: not sure of it, or nothing written down about them: the truth stays out; other notes without a mark are still sent
  refs = go({ uncertain: ["서도윤"] }); assert.ok(!refs.secrets.includes("서랍")); assert.match(refs.secrets, /\[불확실\] 숨긴 반지: .*확실히 알지 못함/); assert.ok(!go({}).secrets.includes("반지"));
  refs = go({ type: "event", knows: ["강민재"] }); assert.match(refs.recent, /서랍/);
  refs = go({ knows: ["서도윤"] }); assert.match(refs.recent, /서랍/); assert.match(refs.story, /서랍/);
  // 1.11.25: with two people chosen, what the second one must not know stays out as well
  const two = card => ctx.collectAddonReferences({ ...validUserPreset, references: [{ id: "recent", source: "turns.recent", count: 10, maxChars: 2000 }, { id: "story", source: "narrative", maxChars: 2000 }, { id: "notes", source: "cards", types: ["knowledge"], perspective: "target", maxChars: 2000 }] }, make(card), ["강민재", "서도윤"]).refs;
  refs = two({ knows: ["강민재"], notKnows: ["서도윤"] }); assert.ok(!(refs.recent + refs.story + refs.notes).replace(/\[주의[^\]]*\]/g, "").includes("서랍")); assert.match(refs.recent, /날씨가 좋네요/);
  refs = two({ knows: ["강민재", "서도윤"] }); assert.match(refs.notes, /\[알고 있음\] 숨긴 반지/); assert.match(refs.recent, /서랍/);
}

// 5. Crypto draw uniqueness & orientation
{
  const pool = Array.from({ length: 78 }, (_, i) => ({ id: i + 1, name: "Card " + (i + 1) }));
  const drawn = ctx.addonCryptoDraw(pool, 5, true, true);
  assert.equal(drawn.length, 5);
  assert.equal(new Set(drawn.map(c => c.id)).size, 5, "unique draw must not repeat cards");
  assert.ok(drawn.every(c => c.orientation === "정방향" || c.orientation === "역방향"));
}

// 6. Storage: crash recovery, multi-tab CAS, GM->IDB migration + plaintext cleanup, deleteRoomAddonData
(async () => {
  // Install user preset
  const installed = await ctx.installUserPreset(validUserPreset, "테스트");
  assert.equal(installed.id, "user.sample-test");
  const m1 = await ctx.readAddonManifest();
  assert.ok(m1.presets["user.sample-test"]);
  assert.ok(m1.revision >= 1);

  // Multi-tab CAS conflict
  await assert.rejects(
    () => ctx.mutateAddon(m1.revision - 1, async () => {}),
    /다른 탭에서 애드온 데이터를 변경/
  );

  // Simulated crash with pendingOp orphan key -> reconcileAddonStorage cleans it
  gmStore.set("zetaMemory.v2.addon.orphan.key", { temp: true });
  const crashedM = await ctx.readAddonManifest();
  crashedM.pendingOp = { at: Date.now(), stagedKeys: ["orphan.key"] };
  gmStore.set("zetaMemory.v2.addon.engine", crashedM);
  await ctx.reconcileAddonStorage();
  assert.equal(gmStore.has("zetaMemory.v2.addon.orphan.key"), false, "reconcile must remove uncommitted orphan key");
  assert.equal((await ctx.readAddonManifest()).pendingOp, null);

  // Add room record and test GM -> IDB migration & GM plaintext deletion
  const m2 = await ctx.readAddonManifest();
  await ctx.mutateAddon(m2.revision, async tx => {
    await tx.stageWrite("record.roomA.user.sample-test.rec1", { id: "rec1", output: { title: "ok" } });
    await tx.stageWrite("room.roomA", { records: [{ id: "rec1", presetId: "user.sample-test", bytes: 40 }] });
    tx.manifest.rooms.roomA = { bytes: 80 };
  });
  await (await ctx.migrateAddonStorage("gm", "idb"))();
  assert.ok(idbStore.has("zetaMemory.v2.addon.engine"), "IDB vault must hold migrated manifest");
  assert.ok(idbStore.has("zetaMemory.v2.addon.record.roomA.user.sample-test.rec1"), "IDB vault must hold migrated record");
  assert.equal(gmStore.has("zetaMemory.v2.addon.record.roomA.user.sample-test.rec1"), false, "GM plaintext addon key must be deleted after verified IDB migration");

  // 1.11.23: app records move too, also for a room that only used an app and was never listed
  const A = "zetaMemory.v2.addon.", put = (m, k, v) => m.set(A + k, v), loveKey = "app.roomB.official.love-it.default", taKey = "app.roomA.official.couple-tarot.default";
  const had = new Map(idbStore); gmStore.clear(); idbStore.clear(); bookRooms = { roomA: {}, roomB: {}, roomC: {} };
  put(gmStore, "engine", { ...JSON.parse(JSON.stringify(m2)), rooms: { roomA: { bytes: 1 } } }); put(gmStore, "room.roomA", { records: [], appKeys: [taKey] }); put(gmStore, taKey, { archive: [1] }); put(gmStore, "room.roomB", { records: [], appKeys: [loveKey] }); put(gmStore, loveKey, { qa: [1] });
  const before = new Map(gmStore);
  assert.deepEqual([...await ctx.addonRooms(await ctx.readAddonManifest())].sort(), ["roomA", "roomB"]);
  await (await ctx.migrateAddonStorage("gm", "idb"))(); for (const k of [taKey, loveKey, "room.roomB"]) { assert.ok(idbStore.has(A + k), k); assert.ok(!gmStore.has(A + k), "no plaintext copy: " + k); }
  // Someone who switched on an older version: the records are still in GM and are found there.
  gmStore.clear(); for (const [k, v] of before) gmStore.set(k, v); for (const k of [taKey, loveKey, "room.roomB"]) idbStore.delete(A + k); backendMode = "idb";
  assert.deepEqual(JSON.parse(JSON.stringify(await ctx.addonRawRead(loveKey))), { qa: [1] }); assert.equal((await ctx.addonRawRead("room.roomB")).appKeys[0], loveKey);
  await ctx.addonRawWrite(loveKey, { qa: [1, 2] }); assert.ok(!gmStore.has(A + loveKey), "saved again: only in the vault"); assert.equal((await ctx.addonRawRead(loveKey)).qa.length, 2);
  put(gmStore, loveKey, { qa: ["old"] }); await ctx.addonRawWrite(loveKey, { qa: ["new"] }); assert.ok(gmStore.has(A + loveKey), "an older record that was never taken over is not thrown away"); assert.equal((await ctx.addonRawRead(loveKey)).qa[0], "new");
  await ctx.addonRawDelete(loveKey); assert.equal(await ctx.addonRawRead(loveKey), null); await ctx.deleteRoomAddonData("roomB"); assert.equal(await ctx.addonRawRead("room.roomB"), null, "an unlisted room is deleted too, and stays deleted");
  await ctx.addonRawDelete(taKey); assert.equal(await ctx.addonRawRead(taKey), null);
  // 1.11.25: there and back again. What was deleted on GM stays deleted, what never came along is not lost.
  const reset = () => { gmStore.clear(); idbStore.clear(); for (const [k, v] of before) idbStore.set(k, v); }, kept = m => [...m].filter(([k]) => k.startsWith(A + "before.")).map(([k, v]) => [k.replace(/^.*?before\.\d+\./, ""), v]);
  reset(); await ctx.migrateAddonStorage("idb", "gm"); backendMode = "gm"; assert.ok(gmStore.has(A + loveKey));
  await ctx.addonRawDelete(loveKey); put(gmStore, taKey, { archive: [1, 2] }); await (await ctx.migrateAddonStorage("gm", "idb"))(); backendMode = "idb";
  assert.equal(await ctx.addonRawRead(loveKey), null, "deleted on GM, not back on IndexedDB"); assert.equal((await ctx.addonRawRead(taKey)).archive.length, 2); assert.deepEqual(kept(idbStore), []); assert.ok(!idbStore.has(A + "moved"));
  // 1.11.26: a switch that stopped half way is tried again, and the deleted record still stays away.
  { reset(); backendMode = "idb"; await ctx.migrateAddonStorage("idb", "gm"); backendMode = "gm"; await ctx.addonRawDelete(loveKey); const w = idbStore.set.bind(idbStore); idbStore.set = () => { throw Error("busy"); }; await assert.rejects(ctx.migrateAddonStorage("gm", "idb")); idbStore.set = w; assert.ok(idbStore.has(A + "moved")); await (await ctx.migrateAddonStorage("gm", "idb"))(); backendMode = "idb"; assert.equal(await ctx.addonRawRead(loveKey), null); assert.deepEqual(kept(idbStore), []); assert.ok(!idbStore.has(A + "moved")); }
  // Left behind by an older version: a different record under the same key is put aside, not overwritten.
  reset(); for (const [k, v] of before) gmStore.set(k, v); put(gmStore, loveKey, { qa: ["새 기록"] }); await (await ctx.migrateAddonStorage("gm", "idb"))(); assert.deepEqual((await ctx.addonRawRead(loveKey)).qa, ["새 기록"]); assert.deepEqual(JSON.parse(JSON.stringify(kept(idbStore))), [[loveKey, { qa: [1] }]]);
  // The script manager went back to older data meanwhile: a missing record is not a deleted one.
  reset(); await ctx.migrateAddonStorage("idb", "gm"); gmStore.delete(A + loveKey); put(gmStore, "engine", { ...gmStore.get(A + "engine"), revision: 1 }); idbStore.get(A + "moved").rev = 9; await (await ctx.migrateAddonStorage("gm", "idb"))(); assert.deepEqual(JSON.parse(JSON.stringify(await ctx.addonRawRead(loveKey))), { qa: [1] });
  // Two tabs: the older GM copy goes first, so nobody can read it once the vault is empty.
  { reset(); put(gmStore, loveKey, { qa: ["old"] }); const del = idbStore.delete.bind(idbStore); let left = null; idbStore.delete = k => { left = gmStore.has(k); return del(k); }; await ctx.addonRawDelete(loveKey); idbStore.delete = del; assert.equal(left, false); }
  // A failed change puts a record that was only in GM back into GM, even when the vault no longer takes anything.
  { reset(); idbStore.delete(A + loveKey); put(gmStore, loveKey, { qa: [7] }); const w = idbStore.set.bind(idbStore); await assert.rejects(ctx.mutateAddon(null, async tx => { await tx.stageDelete(loveKey); idbStore.set = () => { throw Error("full"); }; await tx.stageWrite("room.roomA", { records: [] }); })); idbStore.set = w; assert.deepEqual(gmStore.get(A + loveKey), { qa: [7] }); }
  bookRooms = {}; gmStore.clear(); idbStore.clear(); for (const [k, v] of had) idbStore.set(k, v);

  // Room deletion on IDB backend
  backendMode = "idb";
  await ctx.deleteRoomAddonData("roomA");
  assert.equal(idbStore.has("zetaMemory.v2.addon.record.roomA.user.sample-test.rec1"), false, "deleteRoomAddonData must remove room records");
  assert.equal(Boolean((await ctx.readAddonManifest()).rooms.roomA), false);

  // Export preset contains zero PII / no room records
  const exported = JSON.parse(await ctx.exportPresetJson("user.sample-test"));
  assert.equal(exported.id, "user.sample-test");
  assert.ok(exported.resources.badge.inline.includes("<svg"), "export must inline resources");
  assert.equal(exported._meta, undefined, "export must strip internal metadata");

  console.log("zerobook-addon-engine OK");
})().catch(e => { console.error(e); process.exit(1); });
