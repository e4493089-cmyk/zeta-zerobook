// Findings of the 1.11.55 review: merging a backup, the oldest saves, signing out, damaged streams, small windows and an icon the page removed.
// The real script runs in an isolated realm. Fictional data only.
"use strict";
const assert = require("node:assert/strict"), vm = require("node:vm"), fs = require("node:fs");
const source = fs.readFileSync(__dirname + "/../zerobook.user.js", "utf8");
const plain = x => JSON.parse(JSON.stringify(x));
function boot(names, over = "", props = {}) {
  const env = {}, db = {}, ctx = { crypto, URL, URLSearchParams, console, TextEncoder, TextDecoder, document: {}, window: {}, navigator: { locks: { request: async (k, o, f) => f({}) } }, env, __ZLM_TEST__: true,
    location: { origin: "https://zeta-ai.io", pathname: "/ko/rooms/a" }, setTimeout, clearTimeout, GM_getValue: async (k, d) => k in db ? plain(db[k]) : d, GM_setValue: async (k, v) => { db[k] = plain(v); }, GM_deleteValue: async k => { delete db[k]; }, ...props };
  vm.runInNewContext(source.replace("globalThis.__ZLM_TEST_API__ = {", () => over + "\n    env.api={" + names + "};\n    globalThis.__ZLM_TEST_API__ = {"), ctx);
  return { api: env.api, env, db, ctx };
}
(async () => {
  // 1. Merging a newer backup keeps the work and the story of this device.
  {
    const { api } = boot("emptyState,normalizeRoom,mergeStates");
    const st = room => ({ ...api.emptyState("t"), rooms: { a: api.normalizeRoom(room, "a") } });
    const here = st({ updatedAt: 10, archiveDraft: { createdAt: 5 }, initialBuild: { done: 4 }, importBuild: { done: 1 }, narrative: { text: "이 기기의 서사", refs: ["t0"], updatedAt: 10 } });
    const there = st({ updatedAt: 20, narrative: { text: "다른 기기의 서사", refs: ["t0"], updatedAt: 20 } });
    const a = plain(api.mergeStates(here, there).rooms.a);
    assert.deepEqual([a.archiveDraft?.createdAt, a.initialBuild?.done, a.importBuild?.done, a.narrative.text], [5, 4, 1, "다른 기기의 서사"]);
    assert.deepEqual(a.memoryHistory.map(h => [h.reason, h.narrative.text]), [["합치기 전 기억", "이 기기의 서사"]]);
    const again = plain(api.mergeStates({ ...api.emptyState("t"), rooms: { a } }, there).rooms.a); assert.equal(again.memoryHistory.length, 1, "the same story is not kept twice");
    // work that only the newer backup has is still taken
    const b = plain(api.mergeStates(st({ updatedAt: 1 }), st({ updatedAt: 2, initialBuild: { done: 7 } })).rooms.a); assert.equal(b.initialBuild.done, 7); assert.equal(b.memoryHistory.length, 0);
  }
  // 2. The oldest saves: an empty answer does not shift who said what, and present settings are not replaced.
  {
    const { api, db } = boot("convertLegacyRooms,migrateLegacy,STORE,getSettings");
    const rows = m => plain(api.convertLegacyRooms([], { a: { messages: m } })).a.turns.map(t => [t.user, t.ai]);
    assert.deepEqual(rows(["U1", "", "U2", "A2"]), [["U1", ""], ["U2", "A2"]]); assert.deepEqual(rows(["", "", "U2", "A2"]), [["U2", "A2"]]);
    const S = api.STORE; db[S.oldSettings] = { model: "old-model", apiKey: "old-key" }; db[S.settings] = { apiProvider: "openai", carrierRooms: { a: { enabled: true } } }; db[S.secrets] = { openRouterKey: "present" };
    await api.migrateLegacy(); assert.equal(db[S.settings].apiProvider, "openai"); assert.ok(db[S.settings].carrierRooms.a); assert.equal(db[S.secrets].openRouterKey, "present"); assert.equal(db[S.migrated], true);
    delete db[S.migrated]; delete db[S.settings]; db[S.secrets] = {}; await api.migrateLegacy(); assert.equal(db[S.settings].ongoingModel, "old-model"); assert.equal(db[S.secrets].openRouterKey, "old-key");
  }
  // 3. Signing out: a sign-in made meanwhile stays, one that was only refreshed goes.
  {
    for (const [after, left] of [[{ sid: "new", refresh: "r2" }, "new"], [{ sid: "old", refresh: "r2" }, undefined], [null, undefined]]) {
      const { api, db } = boot("gptLogout,STORE,set");
      db[api.STORE.secrets] = { chatgptAuth: { sid: "old", refresh: "r1", clientId: "c" } };
      const b = boot("gptLogout,STORE", "gptForm=async()=>{await env.during();return {};};", { GM_getValue: async (k, d) => k in db ? plain(db[k]) : d, GM_setValue: async (k, v) => { db[k] = plain(v); } });
      b.env.during = async () => { if (after) db[api.STORE.secrets] = { chatgptAuth: { clientId: "c", ...after } }; };
      await b.api.gptLogout(); assert.equal(db[api.STORE.secrets].chatgptAuth?.sid, left, JSON.stringify(after));
    }
  }
  // 4. A damaged piece of a streamed answer: the finished answer is used, without one it does not count.
  {
    const { api, env } = boot("askChatGPT", "gptToken=async()=>'t';memoryRequest=async()=>({status:200,responseText:env.body});recordApiUsage=async()=>{};logApiResponseMeta=()=>{};");
    const d = x => "data: " + JSON.stringify(x) + "\n", bit = t => d({ type: "response.output_text.delta", delta: t }), end = t => d({ type: "response.completed", response: { output: t ? [{ type: "message", content: [{ type: "output_text", text: t }] }] : [] } });
    const ask = body => { env.body = body; return api.askChatGPT("x", false, "m", {}); };
    assert.equal(await ask(bit("A") + bit("B") + end("AB")), "AB"); assert.equal(await ask(bit("A") + bit("B") + end("") + "data: [DONE]\n"), "AB");
    assert.equal(await ask(bit("A") + "data: {\"type\":\"response.out\n" + end("AB")), "AB"); await assert.rejects(ask(bit("A") + "data: {\"type\":\"response.out\n" + end("")));
  }
  // 5. A small window without a published output limit never asks for more than a quarter of it (4,096 at least).
  {
    const { api } = boot("modelCapacity,modelMeta"); api.modelMeta.set("openrouter/x/small", { contextTokens: 8192, outputTokens: 0 }); api.modelMeta.set("openrouter/x/big", { contextTokens: 200000, outputTokens: 0 });
    assert.equal(api.modelCapacity("openrouter/x/small").outputTokens, 4096); assert.equal(api.modelCapacity("openrouter/x/big").outputTokens, 10000);
  }
  // 6. The page takes the icon out: that is not our own change. Putting it elsewhere is.
  {
    const node = { nodeType: 1, id: "zlm-button", closest: () => ({}) }, rec = { target: { nodeType: 1, closest: () => null }, addedNodes: [], removedNodes: [node] };
    let there = null; const { api } = boot("isZerobookUiMutation", "", { document: { getElementById: () => there } });
    assert.equal(api.isZerobookUiMutation(rec), false); there = node; assert.equal(api.isZerobookUiMutation(rec), true);
  }
  // 7. One failed read right after saving is asked again before the save is believed.
  {
    let reads = 0; const { api } = boot("verifyGMWrite", "", { GM_getValue: async () => { if (reads++ === 0) throw Error("x"); return { revision: 1 }; } });
    reads = 0; await assert.rejects(api.verifyGMWrite("state", "k", { revision: 2 }), /저장 버전 확인 실패/); assert.equal(reads, 2);
  }
  // 8. A drive backup switched off and on again keeps the saved token and password.
  {
    const cfg = { provider: "none", endpoint: "https://script.google.com/macros/s/abc/exec", token: "t".repeat(40), password: "p".repeat(12), auto: false }, el = { "zlm-cloud-enabled": { checked: true }, "zlm-cloud-endpoint": { value: cfg.endpoint }, "zlm-cloud-token": { value: "" }, "zlm-cloud-password": { value: "" }, "zlm-cloud-auto": { checked: false } };
    const { api, db } = boot("saveCloudForm,CLOUD_SETTINGS", "zlmDialog=async()=>true;cloudRequest=async c=>({protocol:1,provider:c.provider});", { document: { getElementById: id => el[id] } });
    db[api.CLOUD_SETTINGS] = cfg; await api.saveCloudForm(); assert.deepEqual([db[api.CLOUD_SETTINGS].provider, db[api.CLOUD_SETTINGS].token], ["drive", cfg.token]);
    db[api.CLOUD_SETTINGS] = cfg; el["zlm-cloud-endpoint"].value = "https://script.google.com/macros/s/other/exec"; await assert.rejects(api.saveCloudForm(), /토큰/, "another address never gets the old token");
  }
  // 9. The question about cancelling was still open when another tab began a new build: the new one stays.
  {
    const { api, env } = boot("cancelInitialBuild,emptyState,normalizeRoom", "env.st=emptyState('t');env.st.rooms.a=normalizeRoom({initialBuild:{id:'A'}},'a');getState=async()=>env.st;saveState=async()=>{};zlmDialog=async()=>{env.during?.();return true;};");
    env.during = () => { env.st.rooms.a.initialBuild = { id: "B" }; }; await assert.rejects(api.cancelInitialBuild("a"), /새 작업은 그대로/); assert.equal(env.st.rooms.a.initialBuild.id, "B");
    env.during = null; await api.cancelInitialBuild("a"); assert.equal(env.st.rooms.a.initialBuild, null);
  }
  // 10. Two answers that differ in one emoji are two turns, and reading the screen again adds nothing.
  {
    const { api, env } = boot("importFreshDomItems,emptyState,normalizeRoom,mergeDomBatches", "env.st=emptyState('t');env.st.rooms.a=normalizeRoom({},'a');getState=async()=>env.st;saveState=async s=>{env.st=JSON.parse(JSON.stringify(s));env.st.rooms.a=normalizeRoom(env.st.rooms.a,'a');};env.epoch=()=>archiveSourceEpoch;");
    const items = [{ user: "x", ai: "😀" }, { user: "x", ai: "😡" }]; assert.equal(api.mergeDomBatches(items, items).length, 2);
    for (let i = 0; i < 2; i++) { await api.importFreshDomItems("a", items, "가상", false, env.epoch()); assert.deepEqual(plain(env.st.rooms.a.turns.map(t => t.ai)), ["😀", "😡"]); }
  }
  // 11. What was left to build is deleted: the last finished part closes the build. A long turn further on does not stop the part at hand.
  {
    const { api } = boot("recoverBuildPlan,adaptBuildPlan"), turn = (ref, n) => ({ ref, user: "가", ai: "나".repeat(n) });
    const job = { mode: "api", model: "openai/gpt-5", large: true, chunkTurns: 0, narrativeMax: 6000, parts: [["t0", "t1"], ["t2"]], next: 1, narrative: "완료", checkpoints: [{ next: 0, narrative: "" }] };
    const r = plain(api.recoverBuildPlan(job, [turn("t0", 10), turn("t1", 10)])); assert.deepEqual([r.next, r.parts], [0, [["t0", "t1"]]]);
    assert.throws(() => api.recoverBuildPlan(job, []), /남은 유효 원문이 없습니다/);
    assert.equal(plain(api.recoverBuildPlan(job, [turn("t0", 10), turn("t1", 10), turn("t9", 10)])).next, 1, "finished parts stay finished while something is left");
    const a = plain(api.adaptBuildPlan({ ...job, parts: [["t0", "t1"], ["t2", "t3"]], next: 0 }, [turn("t0", 2500), turn("t1", 2500), turn("t2", 60000), turn("t3", 10)], 5000));
    assert.deepEqual(a.parts, [["t0"], ["t1"], ["t2"], ["t3"]]);
  }
  console.log("review 1155 ok");
})().catch(e => { console.error(e); process.exit(1); });
