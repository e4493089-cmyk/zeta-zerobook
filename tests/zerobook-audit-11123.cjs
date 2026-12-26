// 1.11.23: findings of the full review. Virtual data only.
const assert = require("node:assert/strict"), fs = require("fs"), vm = require("vm");
const src = fs.readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert(i >= 0 && j > i, a); return src.slice(i, j); }, fn = a => { const i = src.indexOf("\n  " + a), j = src.indexOf("\n  }", i); assert(i >= 0, a); return src.slice(i, j + 4); };
(async () => {
  // ---- a heading inside a message survives export and import ----
  { const c = { clean: s => String(s || "").trim(), isOoc: () => false }; vm.runInNewContext(fn("function markdownText(") + fn("function buildMarkdown(") + fn("function importedTurns(") + ";this.b=buildMarkdown;this.i=importedTurns;", c);
    const say = (role, speaker, text) => ({ role, speaker, parts: [{ type: "dialogue", role, speaker, text }], images: [] }), user = "안녕\n## 2. 캐릭터\n# 제목";
    const t = c.i(c.b({ title: "가상 방", exportedAt: "2026-01-01", url: "https://zeta-ai.io/ko/rooms/r" }, [say("user", "", user), say("assistant", "나루", "그래.")]), "md");
    assert.equal(t.length, 1); assert.equal(t[0].user, user); assert.match(t[0].ai, /^\[나루\]\n그래\.$/); }
  // ---- the vault stays in use although the script manager does not keep the setting ----
  { const go = async ({ mark = "idb", revision = 5, fail = false }) => { let sets = 0; const c = { VAULT_MODE: "mode", STORE: { state: "state" }, inChatFrame: false, storageMark: () => mark && { b: mark }, vaultRecord: async () => ({ revision }), unsealVault: async () => ({}), get: async (k, d) => k === "state" ? { revision: 4 } : d, set: async () => { sets++; if (fail) throw Error("not kept"); } };
      vm.runInNewContext(cut("  let vaultResume=null", "  async function readArchiveState(") + ";this.s=storageBackend;", c); return [await c.s(), await c.s(), sets]; };
    assert.deepEqual(await go({}), ["idb", "idb", 1]); assert.deepEqual(await go({ fail: true }), ["idb", "idb", 1]); assert.deepEqual(await go({ revision: 3 }), ["gm", "gm", 0], "an older vault is not used"); assert.deepEqual(await go({ mark: "gm" }), ["gm", "gm", 0], "after switching back"); }
  // ---- the report counts fixed and state notes ----
  assert.match(src, /noteKind\(c\)&&c\.type==="fixed"/); assert.match(src, /noteKind\(c\)&&c\.type==="state"/); assert.doesNotMatch(src, /noteKind\(c\)===/); assert.doesNotMatch(src, /\.auxJob\b/);
  // ---- an app registers its room once, together with other changes to it ----
  { let cfg = { records: [{ id: "a" }], appKeys: ["app.r.x"] }, n = 0; const c = { rid: "r", loadRoomCfg: async () => cfg, mutateRoomCfg: async (rid, f) => { n++; f(cfg); } }; vm.runInNewContext(src.slice(src.indexOf("const regDone="), src.indexOf("\n", src.indexOf("const regDone="))) + ";this.g=regAppKey;", c);
    await c.g("app.r.y"); await c.g("app.r.y"); assert.equal(n, 1); assert.deepEqual([...cfg.appKeys], ["app.r.x", "app.r.y"]); assert.equal(cfg.records.length, 1); }
  console.log("full review 1.11.23 ok");
})().catch(e => { console.error(e); process.exit(1); });
