// An unusable model pauses automatic summaries for that provider/model, not for "this exact set of new turns":
// more turns, another summary interval or a reload of the settings must not restart the requests; choosing another
// model, signing in again or pressing the summary button yourself must. A refusal by the safety policy still
// resumes when new conversation arrives. Fictional data only; the real functions run against fakes.
"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
function extract(start) {
  const i = src.indexOf(start);
  assert.ok(i >= 0, "missing: " + start);
  let depth = 0, j = src.indexOf("{", src.indexOf(")", i));
  for (; j < src.length; j++) { if (src[j] === "{") depth++; else if (src[j] === "}" && --depth === 0) break; }
  return src.slice(i, j + 1);
}
const names = ["refusedSummaryKey", "maybeGenerateArchiveDraft"];
if (src.includes("function summaryModelKey(")) names.unshift("summaryModelKey", "clearSummaryModelBlocks");
const env = { calls: 0, behavior: "model", settings: { apiProvider: "chatgpt", apiModels: { chatgpt: "gpt-x" }, summaryInterval: 15 }, turns: 20, narrativeRefs: 0 };
const ctx = {
  env, isOoc: () => false, hostRoomId: () => "r", now: () => Date.now(),
  getSettings: async () => JSON.parse(JSON.stringify(env.settings)),
  getState: async () => ({ rooms: { r: { narrative: { refs: Array.from({ length: env.narrativeRefs }, (_, i) => "t" + i), updatedAt: 5 }, archiveLedger: { verifiedAt: 1, rows: [] } } } }),
  archiveTurns: () => Array.from({ length: env.turns }, (_, i) => ({ user: "u", ref: "t" + i })),
  diagReason: e => e.zlmReason || "x",
  generateVerifiedSummary: async () => {
    env.calls++;
    if (env.behavior === "model") throw Object.assign(Error("model"), { zlmReason: "model-not-found" });
    if (env.behavior === "blocked") throw Object.assign(Error("blocked"), { zlmReason: "content-blocked" });
    if (env.behavior === "busy") return { kind: "busy" };
    if (env.behavior === "idle") return { kind: "idle" };
    return { kind: "saved" };
  },
  summaryBackoff: new Map(), summaryModelBlocks: new Map(), endSummaryTask() {}, requestBookLock: null, navigator: undefined
};
vm.createContext(ctx);
vm.runInContext(names.map(n => extract((n === "maybeGenerateArchiveDraft" ? "async function " : n === "refusedSummaryKey" ? "async function " : "function ") + n + "(")).join("\n") +
  "\nthis.run=(force)=>maybeGenerateArchiveDraft('r',{archiveLedger:{verifiedAt:1}},!!force);this.clear=typeof clearSummaryModelBlocks==='function'?clearSummaryModelBlocks:null;", ctx);

const attempt = async (force = false) => { const before = env.calls; let r; try { r = await ctx.run(force); } catch (e) { r = { error: e.message }; } return { sent: env.calls - before, r }; };
(async () => {
  // the first automatic try fails with an unusable model
  let x = await attempt(); assert.equal(x.sent, 1, "first try is sent");
  // 100 new turns, a new interval: still paused
  env.turns += 100; x = await attempt(); assert.equal(x.sent, 0, "100 new turns do not restart requests with the same model");
  env.settings.summaryInterval = 5; x = await attempt(); assert.equal(x.sent, 0, "another summary interval does not restart requests");
  env.narrativeRefs = 3; x = await attempt(); assert.equal(x.sent, 0, "other room progress does not restart requests");
  assert.match(String(x.r.message || ""), /모델/, "the pause tells why");
  // another provider's model does not matter; another model does
  env.settings.apiModels.chatgpt = "gpt-y"; env.behavior = "ok"; x = await attempt(); assert.equal(x.sent, 1, "choosing another model tries again");
  // back to the broken model: blocked again after one failure
  env.settings.apiModels.chatgpt = "gpt-x"; env.behavior = "model"; x = await attempt(); assert.equal(x.sent, 1);
  env.turns += 1; x = await attempt(); assert.equal(x.sent, 0);
  // signing in again clears the pause
  assert.ok(ctx.clear, "a function clears model pauses"); ctx.clear("chatgpt"); env.behavior = "ok"; x = await attempt(); assert.equal(x.sent, 1, "reconnecting the account tries again");
  // a manual request always goes out, and if it fails the automatic path is blocked again
  env.behavior = "model"; x = await attempt(true); assert.equal(x.sent, 1, "manual retry is sent");
  env.turns += 50; x = await attempt(); assert.equal(x.sent, 0, "after a failed manual retry automatic requests stay blocked");
  env.behavior = "ok"; x = await attempt(true); assert.equal(x.sent, 1, "manual retry works once the model is usable");
  x = await attempt(); assert.equal(x.sent, 1, "a successful manual retry unblocks the automatic path");
  // a result that sent nothing (busy, idle) never lifts the pause; a real saved result does
  env.behavior = "model"; await attempt(true); env.behavior = "busy"; await attempt(true);
  env.behavior = "idle"; await attempt(true);
  env.behavior = "ok"; x = await attempt(); assert.equal(x.sent, 0, "busy / idle results do not release the model pause");
  x = await attempt(true); assert.equal(x.sent, 1); x = await attempt(); assert.equal(x.sent, 1, "a saved result releases it");
  // a block by the safety policy keeps its own rule: same turns stay paused, new turns try again
  ctx.summaryBackoff.clear(); env.behavior = "blocked"; x = await attempt(); assert.equal(x.sent, 1);
  x = await attempt(); assert.equal(x.sent, 0, "same conversation: still paused");
  env.turns += 1; env.behavior = "ok"; x = await attempt(); assert.equal(x.sent, 1, "new conversation after a refusal: tries again");
  // the model is never changed by itself
  assert.equal(env.settings.apiModels.chatgpt, "gpt-x");
  console.log("model block ok");
})().catch(e => { console.error(e); process.exit(1); });
