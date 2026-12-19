const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(root, "zerobook.user.js"), "utf8");
const betaSrc = fs.readFileSync(path.join(root, "zerobook-beta.user.js"), "utf8");

function loadValidator() {
  const b0 = src.indexOf("// ZEROBOOK_ADDON_ENGINE_BEGIN");
  const b1 = src.indexOf("async function initAddonEngine");
  assert.ok(b0 > 0 && b1 > b0, "addon engine section missing");
  const ctx = {
    console, Math, Date, JSON, RegExp, Set, Map, Array, Object, Number, String, Boolean, Error,
    Promise, Uint8Array, Uint32Array, TextEncoder, TextDecoder, btoa, atob, crypto: globalThis.crypto,
    encoder: new TextEncoder(),
    CARD_TYPES: { character: "인물", relation: "관계", event: "사건", knowledge: "인지", fixed: "고정", lore: "로어", ooc: "OOC" },
    zbNotify() {}, runtimeDiag() {}, diagReason: () => "unknown",
    clone: x => JSON.parse(JSON.stringify(x)),
    now: () => Date.now(),
    clean: s => String(s || "").trim(),
    isOoc: () => false,
    emptyRoom: id => ({ id, turns: [], cards: [], narrative: null }),
    visibleCards: r => r.cards || [],
    memoryAvailability: () => "active",
    normalizeNarrative: n => n || { text: "", stale: false },
    knowledgePeople: () => [],
    knowledgeRows: () => [],
    archiveTurns: () => [],
    storageBackend: async () => "gm",
    get: async (_, d) => d, set: async () => {}, deleteValue: async () => {},
    serializedMutation: async (_, fn) => fn(),
    equalData: (a, b) => JSON.stringify(a) === JSON.stringify(b),
    EDITION: { id: "beta", catalogBranch: "beta" },
    ADDON_ENGINE_VERSION: 1,
    inChatFrame: false,
    panelSheets: [],
  };
  vm.runInNewContext(src.slice(b0, b1), ctx, { filename: "addon-engine-cb-test.js" });
  return ctx;
}

const ctx = loadValidator();
const presetPath = path.join(root, "addons/community-reaction/preset.json");
const rawPreset = fs.readFileSync(presetPath, "utf8");
const preset = JSON.parse(rawPreset);

// 1. Metadata & version
assert.equal(preset.id, "official.community-reaction");
assert.equal(preset.version, "3.0.0");
assert.equal(preset.app?.kind, "community-board");
assert.equal(preset.memory?.allowed, false, "community-reaction must never allow memory injection");
assert.equal(preset.state?.postCount?.default, 6, "default postCount must be 6");

// 2. Engine validation & CSS validation
const v = ctx.validateAddonPreset(preset, true);
assert.equal(v.ok, true, "v3.0.0 preset must pass validateAddonPreset: " + (v.errors || []).join("; "));
assert.equal(ctx.validateAddonCss(preset.styles.css), null, "v3.0.0 styles.css must pass validateAddonCss");

// 3. Security: reject unknown app.kind and unsafe SVG in app.icons
const badKind = JSON.parse(rawPreset);
badKind.app.kind = "arbitrary-eval";
assert.equal(ctx.validateAddonPreset(badKind, true).ok, false, "unknown app.kind must be rejected");

const badIcon = JSON.parse(rawPreset);
badIcon.app.icons.logo = '<script>alert(1)</script>';
assert.equal(ctx.validateAddonPreset(badIcon, true).ok, false, "script tag in app.icons must be rejected");

// 4. Required icons, prompts, UI config
for (const k of ["logo", "search", "sun", "moon", "spark", "plus", "layers", "thumb", "bookmark", "bookmarkF", "reply"]) {
  assert.ok(typeof preset.app.icons[k] === "string" && preset.app.icons[k].length > 5, `missing app.icons.${k}`);
}
for (const k of ["genWorkTitle", "genBatch", "regenPost", "moreComments", "reactUserPost", "replyUserComment"]) {
  assert.ok(typeof preset.app.prompts[k] === "string" && preset.app.prompts[k].length > 20, `missing app.prompts.${k}`);
}
assert.deepEqual(preset.app.ui.tabs.map(t => t[0]), ["all", "hot", "bm", "mine"]);

// 5. Spoiler & meta isolation (§12): references must never request knowledge/ooc/fixed/lore
for (const ref of preset.references) {
  if (ref.source === "cards") {
    for (const t of ref.types || []) {
      assert.ok(["character", "relation"].includes(t), `forbidden card ref type for community board: ${t}`);
    }
  }
  assert.notEqual(ref.source, "ooc");
}
assert.ok(src.includes("InfoBox") && src.includes("OOC"), "engine must strip InfoBox/OOC before community-board AI calls");

// 6. Catalog SHA-256 match
const catalog = JSON.parse(fs.readFileSync(path.join(root, "addons/catalog.json"), "utf8"));
assert.ok(catalog.deploy >= 14, "catalog deploy must be >= 14");
const catEntry = catalog.presets.find(p => p.id === "official.community-reaction");
assert.ok(catEntry, "community-reaction entry missing in catalog.json");
assert.equal(catEntry.version, "3.0.0");
const actualHash = crypto.createHash("sha256").update(rawPreset, "utf8").digest("hex");
assert.equal(catEntry.sha256, actualHash, "catalog.json sha256 must match preset.json");

// 7. Beta build integrity
assert.ok(betaSrc.includes('"community-board"'), "zerobook-beta.user.js must include community-board runtime");
assert.ok(betaSrc.includes('version:"3.0.0"'), "ZEROLAB_OFFICIAL_SUMMARY must advertise community-reaction 3.0.0");

console.log("PASS zerobook-community-board");
