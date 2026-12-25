// The player's profile: read for the current room only, tidied, and used in memory requests only when switched on, never sent to Zeta. Fictional data only.
"use strict";
const assert = require("node:assert/strict"), src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert(i >= 0 && j > i, a); return src.slice(i, j); };
(async () => {
  let room = "a", calls = [], reply = { ok: true, json: async () => ({ name: " 가상 나 ", profileImageUrl: "x", description: "나이: 25세\n성별: \n직업:\n\n외모:\n갈색 머리\n전적: 1회" }) };
  const deps = { inChatFrame: false, hostRoomId: () => room, currentRoomIdentity: id => ({ plotId: id === "noplot" ? "" : "P1" }), frameRoomIdentity: async () => ({ plotId: "" }), findSceneRequest: () => async (d, o) => { calls.push([d.method, d.path, o.redirect]); return typeof reply === "function" ? reply() : reply; } };
  const make = () => Function(...Object.keys(deps), cut("  const userProfileCache=", "  async function frameRoomIdentity(") + "return {userProfile,profileNote,tidyProfile};")(...Object.values(deps));
  let api = make();
  const p = await api.userProfile("a");
  assert.deepEqual(p, { name: "가상 나", text: "나이: 25세\n\n외모:\n갈색 머리\n전적: 1회" }, "empty labels are dropped, headings stay");
  assert.deepEqual(calls, [["GET", "/v1/plots/P1/rooms/a/user-personas/selected", "error"]]);
  await api.userProfile("a"); assert.equal(calls.length, 1, "asked once a minute");
  assert.equal(await api.userProfile("b"), null, "another room is never read"); assert.equal(calls.length, 1);
  room = "b"; await api.userProfile("b"); assert.match(calls[1][1], /rooms\/b\//, "each room has its own"); room = "a";
  for (const bad of [{ ok: false }, { ok: true, json: async () => ({}) }, () => { throw Error("x"); }]) { api = make(); reply = bad; assert.equal(await api.userProfile("a"), null); }
  reply = { ok: true, json: async () => ({ name: "가상 나", description: "" }) }; assert.equal((await api.userProfile("a")).name, "가상 나", "a failure is not remembered");
  api = make(); reply = () => new Promise(() => {}); assert.equal(await api.userProfile("a"), null, "a slow answer does not hold the summary");
  // The chat screen has no plot id: it is taken from the room itself.
  room = "noplot"; const persona = { ok: true, json: async () => ({ name: "가상 나", description: "" }) };
  for (const [info, want] of [[{ id: "noplot", plotId: "P9" }, "가상 나"], [{ room: { plot: { id: "P9" } } }, "가상 나"], [{}, undefined]]) { calls = []; const q = [{ ok: true, json: async () => info }, persona]; reply = () => q.shift(); assert.equal((await make().userProfile("noplot"))?.name, want); assert.deepEqual(calls.map(c => c[1]), want ? ["/v1/rooms/noplot", "/v1/plots/P9/rooms/noplot/user-personas/selected"] : ["/v1/rooms/noplot"]); }
  room = "a";
  assert.equal(api.tidyProfile("가".repeat(5000)).length, 2000);

  // Summary requests: only memory prompts, only when on.
  const ask = async (settings, prompt, options = {}, profile = { name: "가상 나", text: "직업: 화가" }) => {
    let sent = "", read = 0;
    const d = { roomIdFromUrl: () => "a", now: () => 0, throwIfBuildPaused() {}, getSettings: async () => ({ apiProvider: "p", apiModels: { p: "m" }, ...settings }), getSecrets: async () => ({}), memoryDiag() {}, MEMORY_LANGUAGE: "[언어]", userProfile: async () => { read++; return profile; }, profileNote: api.profileNote, askAIInternal: async x => { sent = x; return "ok"; } };
    await Function(...Object.keys(d), "let diagRequestSeq=0;" + cut("  async function askAI(", "  async function askAIInternal(") + "return askAI;")(...Object.values(d))(prompt, true, "", options); return { sent, read };
  };
  assert.deepEqual(await ask({}, "[언어]요약"), { sent: "[언어]요약", read: 0 }, "off by default, not even read");
  const on = await ask({ profileSummary: true }, "[언어]요약");
  assert.ok(on.sent.startsWith("[언어]\n[참고 배경 · 유저 프로필]") && on.sent.endsWith("요약")); assert.match(on.sent, /이름: 가상 나\n직업: 화가/); assert.match(on.sent, /never record anything from it as an event[^]*Only the memory card about this very character/);
  assert.equal((await ask({ profileSummary: true }, "[언어]요약", {}, null)).sent, "[언어]요약", "unreadable: sent without it");
  assert.equal((await ask({ profileSummary: true }, "[언어]요약", { profile: false })).read, 0);
  assert.equal((await ask({ profileSummary: true }, "[언어]요약", { purpose: "addon" })).read, 0);
  assert.equal((await ask({ profileSummary: true }, "Connection test.")).read, 0);
  assert.match(src, /profileSummary:false,/); assert.match(src, /memoryTask:true,profile:false,stage:"lore-update",summaryRoomId/, "checking an edit does not use it");
  // Every summary prompt must still begin with the shared text the note is put after.
  const compact = cut("  function compactPrompt(", "  function narrativeInstructions("), lang = cut("  const MEMORY_LANGUAGE=", "\n");
  for (const m of compact.matchAll(/for\(const dup of (\[.*?\])\)/g)) for (const dup of JSON.parse(m[1])) assert.ok(!lang.includes(dup), dup);

  // Zeta has the profile already: nothing of it goes into the injected memory.
  assert.deepEqual([...src.matchAll(/await userProfile\((\w+)\)/g)].map(m => m[1]), ["id", "roomId"], "used by the memory request and by Home only"); assert.ok(!/\.userProfile\b/.test(src));
  console.log("user profile ok");
})().catch(e => { console.error(e); process.exit(1); });
