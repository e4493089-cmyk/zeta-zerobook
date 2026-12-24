// Injection cycle: a full memory block every N turns, and in between only lorebook entries whose
// keywords appear now. Covers the schedule rule, the lore-only selection, the setting plumbing and
// the skip handling in prepareCarrier. Fictional data only.
"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");

function extract(start) {
  const i = src.indexOf(start);
  assert.ok(i >= 0, "missing: " + start);
  let depth = 0, j = src.indexOf("{", src.indexOf(")", i));
  for (; j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}" && --depth === 0) break;
  }
  return src.slice(i, j + 1);
}
const line = start => { const i = src.indexOf(start); assert.ok(i >= 0, "missing: " + start); return src.slice(i, src.indexOf("\n", i)) + "\n"; };

// ---- schedule rule ----
{
  const light = vm.runInNewContext(line("const CARRIER_EVERY") + extract("function injectionIsLight(") + "\ninjectionIsLight");
  assert.equal(light(1, 8, { turn: 7 }), false, "every turn: never light");
  assert.equal(light(10, 8, null), false, "no earlier full block: full");
  assert.equal(light(10, 0, { turn: 0 }), false, "no collected turns yet: full");
  assert.equal(light(10, 5, { turn: 5 }), false, "same turn again (resend): full");
  assert.equal(light(10, 6, { turn: 5 }), true, "next turn: light");
  assert.equal(light(10, 14, { turn: 5 }), true, "9 turns later: still light");
  assert.equal(light(10, 15, { turn: 5 }), false, "10 turns later: full");
  assert.equal(light(10, 30, { turn: 5 }), false, "long gap: full");
  assert.equal(light(10, 3, { turn: 5 }), false, "history shrank: full");
  assert.equal(light(3, 7, { turn: 5 }), true);
  assert.equal(light(3, 8, { turn: 5 }), false);
  assert.equal(light(5, 7, { turn: -1 }), false, "bad record: full");
}

// ---- lore-only selection ----
function build(room, query, retained = {}) {
  const ctx = vm.createContext({
    CARD_TYPES: { event: "사건" }, ctx: null,
    normalizeInjectionBudget: () => ({ mode: "auto", caps: {}, counts: {}, preset: "legacy", items: {}, chain: { depth: 0, max: 4 }, alwaysShare: 30 }),
    normalizeNarrative: n => n || { text: "", stale: false, refs: [] },
    archiveFreshRefs: () => null,
    visibleCards: r => r.cards,
    sceneKnowledgeGuard: () => () => "",
    evidenceDiversity: () => ({ signature: () => null, similar: () => false, remember() {} }),
    carrierEscapeComment: s => s,
    knowledgeText: c => c.body,
    noteKind: c => c?.collection === "memory",
    memoryImportance: n => Number(n) || 3, memoryAvailability: a => a || "active",
    clean: s => String(s || ""), isOoc: () => false,
    currentStateCard: () => null,
    noteRank: () => { throw Error("full selection must not run in lore-only mode"); }
  });
  vm.runInContext(["loreRuleText", "normalizeLoreRules", "loreTerms", "loreActivation", "memoryWithCards"].map(n => extract("function " + n + "(")).join("\n"), ctx);
  return ctx.memoryWithCards(room, query, 8000, "", retained, {}, null, false, null, true);
}
{
  const card = (id, keywords, extra = {}) => ({ id, title: id, body: id + " 본문", type: "place", collection: "lore", mode: "auto", keywords, rules: {}, updatedAt: 1, importance: 3, ...extra });
  const room = {
    narrative: { text: "서사 요약 본문", stale: false, refs: [] }, turns: [],
    cards: [
      card("서고", "비밀서고"), card("별관", "별관"), card("꺼짐", "서고", { mode: "off" }),
      { ...card("인물", "서고"), collection: "memory", type: "person" }
    ]
  };
  const hit = build(room, "비밀서고에 들어간다");
  assert.deepEqual([...hit.picked.map(p => p.id)], ["서고"], "only the keyword-matched lore entry");
  assert.ok(hit.text.startsWith("로어북\n") && hit.text.includes("서고 본문"), "lore section only");
  assert.ok(!hit.text.includes("서사 요약") && !hit.text.includes("인물"), "no summary and no memory notes in a light turn");
  assert.deepEqual([...Object.keys(hit.sectionTexts)], ["lore"]);
  assert.ok(hit.skipped.some(s => s.id === "별관"), "a lore entry without its keyword is skipped, not added");
  const none = build(room, "아무 일도 없는 하루");
  assert.equal(none.text, "", "no keyword: nothing to add");
  assert.equal(none.picked.length, 0);
}

// ---- settings and wiring ----
{
  const opts = vm.runInNewContext(
    line("const CARRIER_LIMITS") + line("const CARRIER_EVERY") +
    "const normalizeInjectionBudget=()=>({}),storedUserNote=()=>'',configuredStatusTemplate=()=>'',displayMode=()=>'off';\n" +
    extract("const carrierOptions = ").replace(/^const carrierOptions = /, "const carrierOptions = ") + "\ncarrierOptions");
  const get = every => opts({ enabled: true, carrierRooms: { r: { enabled: true, every } } }, "r").every;
  assert.equal(get(undefined), 1, "default: every turn, same as before");
  assert.equal(get(10), 10);
  assert.equal(get(7), 1, "unknown value falls back to every turn");
  assert.equal(get("5"), 5);
}
{
  const ui = src;
  assert.ok(ui.includes('<select id="zlm-carrier-every">') && ui.includes('<option value="10">10턴마다</option>'), "settings control");
  assert.ok(ui.includes('["zlm-carrier-every","every"]'), "quick setting bound");
  assert.ok(ui.includes('if(field==="every"&&!CARRIER_EVERY.includes(value))throw Error("주입 주기 확인");'), "value validated before saving");
  const prep = extract("async function prepareCarrier(");
  assert.ok(prep.includes("options.every>1&&!reference&&!plan.readOnly&&(kind===\"send\"||kind===\"regenerate\")"), "reroll and read-only paths are never scheduled");
  assert.ok(prep.includes("memoryDiag(roomId,\"carrier-skipped\",{kind,reason:\"cycle-skip\"})") && prep.includes('capture.outcome="cycle"'), "a skipped turn is reported, not warned");
  assert.ok(prep.includes("carrierFullKey(roomId),{turn:cycleTurn,at:now()}"), "full block recorded after a verified write");
  assert.ok(/else if\(light\)\{memoryDiag\(roomId,"carrier-skipped",\{kind,reason:"cycle-skip"\}\);if\(capture\)capture\.outcome="cycle";\}else\{/.test(prep), "no summary warning on a scheduled skip");
  assert.ok(src.includes('cycle:"주입 주기 · 이번 턴은 건너뜀(로어북 발동 없음)"'), "status label");
  assert.ok(prep.includes('const idle=options.every>1&&j.injected===j.original;')&&prep.includes('capture.outcome=idle?"cycle":"unverified";'), "a reroll after a skipped turn is not reported as a failure");
}
console.log("injection cycle passed");
