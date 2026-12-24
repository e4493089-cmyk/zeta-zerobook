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
  vm.runInNewContext(require("./addon-dependencies.cjs")(src) + src.slice(b0, b1), ctx, { filename: "addon-engine-cb-test.js" });
  return ctx;
}

const ctx = loadValidator();
const presetPath = path.join(root, "addons/community-reaction/preset.json");
const rawPreset = fs.readFileSync(presetPath, "utf8");
const preset = JSON.parse(rawPreset);

// 1. Metadata & version (v3.4.1)
assert.equal(preset.id, "official.community-reaction");
assert.equal(preset.version, "3.4.1");
assert.equal(preset.app?.kind, "community-board");
assert.equal(preset.memory?.allowed, false, "community-reaction must never allow memory injection");
assert.equal(preset.state?.postCount?.default, 6, "default postCount must be 6");

// 2. Engine validation & CSS validation
const v = ctx.validateAddonPreset(preset, true);
assert.equal(v.ok, true, "v3.4.1 preset must pass validateAddonPreset: " + (v.errors || []).join("; "));
assert.equal(ctx.validateAddonCss(preset.styles.css), null, "v3.4.1 styles.css must pass validateAddonCss");

// 3. Security: reject unknown app.kind and unsafe SVG in app.icons
const badKind = JSON.parse(rawPreset);
badKind.app.kind = "arbitrary-eval";
assert.equal(ctx.validateAddonPreset(badKind, true).ok, false, "unknown app.kind must be rejected");

const badIcon = JSON.parse(rawPreset);
badIcon.app.icons.logo = '<script>alert(1)</script>';
assert.equal(ctx.validateAddonPreset(badIcon, true).ok, false, "script tag in app.icons must be rejected");

// 4. C-1: Explicit '년' slur prohibition & strong swear replacement in system + all 5 generation prompts
assert.ok(preset.prompt.system.includes("미친년") && preset.prompt.system.includes("썅년"), "C-1: system prompt must explicitly ban '년' slurs");
assert.ok(preset.prompt.system.includes("씨발") && preset.prompt.system.includes("존나"), "C-1: system prompt must specify replacement swears");
for (const k of ["genBatch", "regenPost", "moreComments", "reactUserPost", "replyUserComment"]) {
  assert.ok(preset.app.prompts[k].includes("미친년"), `C-1: app.prompts.${k} must include '년' prohibition`);
}

// 5. C-2 & C-6: Persona pool (>= 8), no global ㅋㅋㅋㅋ/ㅠㅠㅠㅠ/ㅅㅂ encouragement, commentPatterns (6)
assert.ok(!preset.prompt.system.includes("ㅋㅋㅋㅋ/ㅠㅠㅠㅠ/ㅅㅂ 등을 자연스럽게 섞되"), "C-2: old blanket slang phrase must be removed");
assert.ok(Array.isArray(preset.app.personas) && preset.app.personas.length >= 8, "C-2: at least 8 personas required");
assert.ok(Array.isArray(preset.app.commentPatterns) && preset.app.commentPatterns.length >= 6, "C-6: 6 comment patterns required");
assert.ok(preset.app.commentPatterns.some(p => p.includes("무플")), "C-6: must include 무플 (0-comment) pattern");
assert.ok(preset.app.prompts.genBatch.includes("{{input.slotPlan}}"), "C-2/C-6: genBatch must accept engine-assigned slotPlan");
assert.ok(preset.output.schema.posts.item.persona, "C-2: schema must include persona field");

// 6. C-3: Engine transmits prompt.system & defaults to spicy/high/6
assert.ok(src.includes("systemPrompt:ADDON_FIXED_SAFETY+\"\\n\"+fill(o.boardSystem||preset.prompt.system)"), "C-3: runAi must transmit preset.prompt.system");
assert.ok(src.includes('postCount:officialBoard?"auto":6,postLength:"random",commentCount:"random",vibe:"spicy",swearLevel:"high"'), "C-3: defaults must be spicy/high/6");

// 7. C-4, C-5, C-7, C-8, C-9, C-10 engine & CSS invariants
assert.ok(!src.includes("p.likes>=20"), "C-4: likes>=20 hot-post rule must be removed");
assert.ok(src.includes("const capHot="), "C-4: engine must cap hot posts per batch to <= 1/3");
assert.ok(!src.includes("openEps"), "C-5: episode manager openEps must be removed");
assert.ok(src.includes("if(isA(r.episodes))for(const e of r.episodes)add(e?.posts)"), "C-5: legacy episodes posts must be migrated into single posts list");
// 1.10.61 design: prev/next buttons are replaced by left/right swiping in the detail view.
assert.ok(src.includes("const goPost=dir=>") && src.includes("첫 번째 글입니다.") && src.includes("마지막 글입니다."), "C-7: detail view must page through posts by swiping");
assert.ok(src.includes('el("span",Z("reply-arrow"),"ㄴ")'), "C-8: reply marker must be text 'ㄴ'");
// 1.10.61 design: comments show no BEST tag or like counter.
assert.ok(!src.includes("bestId"), "C-9: BEST comment tag is not part of the new design");
assert.ok(preset.styles.css.includes(".zcb-app *,.zcb-app *::before,.zcb-app *::after{box-sizing:border-box;margin:0;padding:0;font-family:var(--font-main)"), "C-10: unified font-family CSS required");

// 8. Required icons & UI tabs
for (const k of ["logo", "search", "sun", "moon", "spark", "plus", "thumb", "bookmark", "bookmarkF"]) {
  assert.ok(typeof preset.app.icons[k] === "string" && preset.app.icons[k].length > 5, `missing app.icons.${k}`);
}
assert.deepEqual(preset.app.ui.tabs.map(t => t[0]), ["all", "hot", "bm", "mine"]);

// 9. Spoiler & meta isolation: references must never request knowledge/ooc/fixed/lore
for (const ref of preset.references) {
  if (ref.source === "cards") {
    for (const t of ref.types || []) {
      assert.ok(["character", "relation"].includes(t), `forbidden card ref type for community board: ${t}`);
    }
  }
  assert.notEqual(ref.source, "ooc");
}
assert.ok(src.includes("InfoBox") && src.includes("OOC"), "engine must strip InfoBox/OOC before community-board AI calls");

// 10. Catalog SHA-256 match
const catalog = JSON.parse(fs.readFileSync(path.join(root, "addons/catalog.json"), "utf8"));
assert.ok(catalog.deploy >= 17, "catalog deploy must be >= 17");
const catEntry = catalog.presets.find(p => p.id === "official.community-reaction");
assert.ok(catEntry, "community-reaction entry missing in catalog.json");
assert.equal(catEntry.version, "3.4.1");
const actualHash = crypto.createHash("sha256").update(rawPreset, "utf8").digest("hex");
assert.equal(catEntry.sha256, actualHash, "catalog.json sha256 must match preset.json");

// 11. Beta build integrity
assert.ok(betaSrc.includes('"community-board"'), "zerobook-beta.user.js must include community-board runtime");
assert.ok(betaSrc.includes('version:"3.4.1"'), "ZEROLAB_OFFICIAL_SUMMARY must advertise community-reaction 3.4.1");

console.log("PASS zerobook-community-board");
