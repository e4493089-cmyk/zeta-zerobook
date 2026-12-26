// Findings of the full 1.11.47 review. The real functions run on fictional data only.
"use strict";
const assert = require("node:assert/strict"), vm = require("node:vm"), fs = require("node:fs");
const src = fs.readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
const fn = n => { const a = src.search(new RegExp("^  (?:async )?function " + n + "\\(", "m")); assert.ok(a >= 0, n); const line = src.slice(a, src.indexOf("\n", a)); return line.trimEnd().endsWith("}") && line.split("{").length === line.split("}").length ? line : src.slice(a, src.indexOf("\n  }", a) + 4); };
const line = k => { const a = src.indexOf(k); assert.ok(a >= 0, k); return src.slice(a, src.indexOf("\n", a)); };
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, crypto: globalThis.crypto, performance, atob, btoa, Blob, AbortController, structuredClone, navigator: {}, window: {}, document: {}, __ZLM_TEST__: true, location: { origin: "https://zeta-ai.io", pathname: "/ko/rooms/a" }, setTimeout, clearTimeout, setInterval, clearInterval, GM_getValue: async (k, d) => d, GM_setValue: async () => {}, GM_deleteValue: async () => {} };
ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx); const A = ctx.__ZLM_TEST_API__;
(async () => {
  // 1. A secret in the state note or in a story carried from another room stays out while the speaker does not know it.
  const base = { collection: "memory", source: "memory-ai", uncertain: [], createdAt: 1, updatedAt: 1, people: ["나루빛"], knows: ["나루빛"] }, secret = "금고 열쇠를 지하실 화분 밑에 숨겼다.";
  const room = (card, off = false) => A.normalizeRoom({ roomId: "r1", participantNames: ["다온결", "나루빛"], narrative: { text: "", refs: [], stale: false }, cards: [...(off ? [] : [{ ...base, id: "k", type: "knowledge", title: "금고 열쇠", body: secret, mode: "auto", notKnows: ["다온결"] }]), card] }, "r1");
  const text = (r, who = "다온결", preset = "mixed") => A.memoryWithCards(r, "안녕", 10000, "[" + who + "]\n안녕", {}, {}, { preset }).text;
  const state = { ...base, id: "s", type: "state", title: "현재 상태", body: "나루빛은 거실에서 차를 마신다. " + secret, mode: "always" };
  const world = { ...base, id: "w", type: "world", title: "이전 대화 서사", body: "마을 축제가 열렸다. " + secret, mode: "always", knows: [], source: "import-ai" };
  for (const [card, keep] of [[state, "차를 마신다"], [world, "축제가 열렸다"]]) {
    const t = text(room(card)); assert.ok(!t.includes("화분 밑"), card.id + ": secret left out"); assert.ok(t.includes(keep), card.id + ": the rest stays");
    assert.ok(text(room(card), "나루빛").includes("화분 밑"), card.id + ": the one who knows still gets it");
    assert.ok(text(room(card, true)).includes("화분 밑"), card.id + ": nothing is cut without a secret note");
    assert.ok(text(room({ ...card, locked: true })).includes("화분 밑"), card.id + ": a locked note stays whole");
    assert.ok(text(room(card), "다온결", "legacy").includes("화분 밑"), card.id + ": legacy is unchanged");
  }
  // 2. A slow gateway answer is sent once and says so; a quick one is retried.
  const ask = async (status, wait) => { let sent = 0, t = 0; const f = Function("env", "let clock=0;const now=()=>env.t,roomIdFromUrl=()=>'r',throwIfBuildPaused=()=>{},getSettings=async()=>({apiProvider:'openai',apiModels:{openai:'m'}}),getSecrets=async()=>({}),memoryDiag=()=>{},runtimeDiag=()=>{},traceDiag=()=>{},diagReason=()=>'x',diagDetail=()=>'x',waitApiRetry=async()=>{};let diagRequestSeq=0;const askAIInternal=env.send;" + fn("requestMayHaveBeenGenerated") + "\n" + fn("apiRetryDelay") + "\n" + fn("askAI") + ";return askAI"); const env = { t: 0, send: async () => { sent++; env.t += wait; throw Object.assign(Error("x"), { zlmHttp: status, zlmRetry: true }); } }; try { await f(env)("p", false, "", { retryTransient: true }); } catch (e) { return [sent, /다시 보내지 않았어요/.test(e.message)]; } };
  assert.deepEqual(await ask(504, 100000), [1, true]); assert.deepEqual(await ask(524, 100000), [1, true]);
  assert.deepEqual(await ask(504, 3000), [2, false]); assert.deepEqual(await ask(408, 100000), [2, false]);
  // 3. A damaged key in the script manager does not hide a good key kept by the browser.
  const keys = (browser, raw) => Function("browserKey", "raw", "const VAULT_KEY='k',get=async()=>raw,vaultRecord=async()=>null,fromB64=v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0));" + fn("vaultKeys") + ";return vaultKeys()")(browser, raw);
  assert.deepEqual(await keys("good", "%%"), ["good"]); await assert.rejects(keys(null, "%%"), /암호화 키 손상/); assert.deepEqual(await keys(null, ""), []);
  // 4. After cleaning a copied memory, a server that still shows the old reply is asked again, with one bubble or several.
  const put = async (before, replies) => { const j = { roomId: "r", messageId: "m", candidateId: "c", original: "가", parts: [1], before: JSON.stringify(before) }; let n = 0; const same = v => v.contents.length === 1 && v.contents[0].text === "가"; await Function("env", "const hostRoomId=()=>'r',carrierWire=()=>'가',mixedWrite=()=>({}),encoder=new TextEncoder(),carrierFetch=async()=>null,candidateFromResponse=()=>env.read(),sameCarrierPart=v=>env.same(v),carrierStep=()=>{},carrierDifference=()=>'',setTimeout=f=>f(),readCarrier=async()=>env.read(),verifyCarrierPart=async v=>{if(!env.same(v))throw Error('unverified')};" + fn("putCarrier") + ";return putCarrier")({ same, read: () => ({ contents: replies[Math.min(n++, replies.length - 1)].map(t => ({ text: t })) }) })({}, j, "가"); return n; };
  for (const before of [["가 사본"], ["가", "사본"]]) await put(before, [before, before, before, ["가"]]);
  await assert.rejects(put(["가 사본"], [["가 사본"], ["다른 글"], ["가"]]), /unverified/, "something else is never waited for");
  assert.match(fn("echoPlan"), /before:JSON\.stringify\(parts\.map\(p=>p\.text\)\)/);
  // 5. Independent records: an unrelated card no longer throws the finished parts away; a changed episode does.
  const match = Function("noteKind", "normalizeCards", "managementCards", "equalData", line("  const storyBase=") + "\n" + fn("auxBaseMatches") + ";return auxBaseMatches")(c => c.collection === "memory", x => x, r => r.cards, (a, b) => JSON.stringify(a) === JSON.stringify(b));
  const ep = { collection: "memory", type: "episode", body: "1" }, job = { kind: "story", baseCards: [ep] };
  assert.equal(match(job, { cards: [ep, { collection: "memory", type: "item", body: "새 물건" }] }), true); assert.equal(match(job, { cards: [{ ...ep, body: "2" }] }), false);
  // 6. Saving a card keeps its history and links, and reads the memory again after the question.
  assert.match(fn("saveCard"), /\["hiding","mistaken","suspects","relationTrace","links"\]/); assert.match(fn("saveCard"), /await saveCard\(cardMark\(edited\)\);return;/);
  // 7. Moving back to the script manager compares again under the archive lock before the mode changes.
  const move = fn("switchArchiveStorage"), at = move.indexOf('migrateAddonStorage("idb","gm")'), lock = move.indexOf('serializedMutation("archive-state"', at), cmp = move.indexOf('equalData(state,await vaultRead("state"))', lock), mode = move.indexOf('set(VAULT_MODE,"gm")', cmp);
  assert.ok(at > 0 && lock > at && cmp > lock && mode > cmp);
  // 8. Removing a room also removes what was derived from its memories.
  for (const k of ["loreUndoKey", "semanticKey", "recallKey", "loreFixKey", "libraryReportKey", "lastTurnInjectionKey"]) assert.ok(fn("deleteRoom").includes(k), k);
  // 9. Modules made by others: no app shell, no outside address, no way out of the style block.
  const a = src.indexOf("const ADDON_LIMITS"), b = src.indexOf("function isPermissionExpanded(", a);
  const Z = Function("ADDON_SPEC_VERSION", "ADDON_ENGINE_VERSION", "encoder", "RP_SOURCE_GUIDE", "CARD_TYPES", src.slice(a, b) + ";return {validateAddonCss,validateAddonSvg,validateAddonPreset}")(1, 1, new TextEncoder(), "", {});
  const mod = { specVersion: 1, minEngine: 1, id: "user.test-app", name: "가상", version: "1.0.0", description: "t", icon: "x", genres: ["common"], targets: { modes: ["one"] }, references: [], prompt: { system: "s", user: "u" }, output: { mode: "json", schema: { type: "object", properties: { a: { type: "string" } } } }, template: { kind: "document", main: "<p>hi</p>" }, memory: { allowed: false }, styles: { theme: "light", css: "p{color:red}" } };
  assert.equal(Z.validateAddonPreset(mod, false).ok, true); assert.equal(Z.validateAddonPreset({ ...mod, app: { kind: "community-board" } }, false).ok, false);
  for (const css of ['a{content:"/*"} b{background:url(https://example.invalid/x)} c{content:"*/"}', "b{}</style><a href='https://example.invalid'>x</a>", "b{background:u\\72l(x)}", "@im/**/port 'x'"]) assert.ok(Z.validateAddonCss(css), css);
  for (const css of ["/* 설명 */ .a>b{color:red}", "@media (width<600px){a{color:red}}"]) assert.equal(Z.validateAddonCss(css), null, css);
  for (const svg of ["<svg><image href=https://example.invalid/x /></svg>", '<svg><use xlink:href="https://example.invalid/x"/></svg>', '<svg></svg><img src="x"><svg></svg>']) assert.ok(Z.validateAddonSvg(svg), svg);
  assert.equal(Z.validateAddonSvg('<svg><use href = "#a"/><use href=#b /><g id="a"/></svg>'), null);
  // 10. Pictures no module uses any more leave with the module; shared ones stay, and an unreadable module stops the cleaning.
  const drop = Function("addonRawRead", src.slice(src.indexOf("async function dropUnusedResources("), src.indexOf("async function installUserPreset(")) + ";return dropUnusedResources");
  const run = async store => { const gone = [], tx = { manifest: { presets: { p: {} }, resources: { one: {}, two: {} } }, stageDelete: async k => gone.push(k) }; await drop(async k => store[k])(tx); return gone; };
  assert.deepEqual(await run({ "preset.p": { resources: { a: { sha256: "one" } } } }), ["resource.two"]); assert.deepEqual(await run({}), []);
  // 11. Chrome refuses 192-bit keys: the helper hands out 256-bit codes and the page takes them.
  assert.match(fs.readFileSync(__dirname + "/../connect/connect.mjs", "utf8"), /secret=randomBytes\(32\)/); assert.ok(src.includes("[a-f0-9]{64}"));
  console.log("review 1.11.48 ok");
})().catch(e => { console.error(e); process.exit(1); });
