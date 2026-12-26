"use strict";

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
  assert.ok(b0 > 0 && b1 > b0, "addon engine block missing");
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
  vm.runInNewContext(require("./addon-dependencies.cjs")(src) + src.slice(b0, b1), ctx, { filename: "addon-engine-tarot-test.js" });
  return ctx;
}

const ctx = loadValidator();
const presetPath = path.join(root, "addons/couple-tarot/preset.json");
const deckPath = path.join(root, "addons/resources/tarot-78.json");
const rawPreset = fs.readFileSync(presetPath, "utf8");
const rawDeck = fs.readFileSync(deckPath, "utf8");
const preset = JSON.parse(rawPreset);
const deck = JSON.parse(rawDeck);

// 1. Metadata & memory policy
assert.equal(preset.id, "official.couple-tarot");
assert.equal(preset.version, "3.2.0");
assert.equal(preset.app?.kind, "tarot-app");
assert.equal(preset.memory?.allowed, false, "tarot must keep memory.allowed=false");

// 2. Engine validation & CSS validation
const v = ctx.validateAddonPreset(preset, true);
assert.equal(v.ok, true, "tarot v3.2.0 preset must validate: " + (v.errors || []).join("; "));
assert.equal(ctx.validateAddonCss(preset.styles.css), null, "tarot v3.2.0 CSS must pass validateAddonCss");

// 3. Security checks
const badKind = JSON.parse(rawPreset);
badKind.app.kind = "evil-tarot";
assert.equal(ctx.validateAddonPreset(badKind, true).ok, false);
const badIcon = JSON.parse(rawPreset);
badIcon.app.icons.home = "<script>alert(1)</script>";
assert.equal(ctx.validateAddonPreset(badIcon, true).ok, false);

// 4. Enriched 78-card encyclopedia data (§15)
assert.equal(deck.length, 78);
assert.equal(deck.filter(c => c.suit === "major").length, 22);
assert.equal(deck.filter(c => c.suit === "wands").length, 14);
assert.equal(deck.filter(c => c.suit === "cups").length, 14);
assert.equal(deck.filter(c => c.suit === "swords").length, 14);
assert.equal(deck.filter(c => c.suit === "pentacles").length, 14);
for (const c of deck) {
  for (const f of ["sym", "base", "love", "mind", "advice"]) {
    assert.ok(typeof c[f] === "string" && c[f].length > 10, `${c.id} missing encyclopedia field ${f}`);
  }
  assert.ok(Array.isArray(c.upKw) && c.upKw.length >= 3, `${c.id} missing upKw`);
  assert.ok(Array.isArray(c.revKw) && c.revKw.length >= 3, `${c.id} missing revKw`);
}

// 5. Categories, 6 spreads (1/3/5/7/5/10), 4 themes, 5 styles, 4 back themes, 4 prompts
assert.equal(preset.app.categories.length, 8, "8 preset categories (+ custom = 9)");
assert.deepEqual(preset.app.spreads.map(s => [s.id, s.count]), [["one", 1], ["three", 3], ["relation", 5], ["inner", 7], ["choice", 5], ["celtic", 10]]);
assert.equal(preset.app.spreads.find(s => s.id === "three").variants.length, 4);
assert.equal(preset.app.spreads.find(s => s.id === "celtic").positions.length, 10);
assert.equal(preset.app.themes.length, 4);
assert.equal(preset.app.styles.length, 5);
assert.equal(preset.app.backThemes.length, 4);
for (const k of ["reading", "daily", "followup", "recommendSpread"]) {
  assert.ok(typeof preset.app.prompts[k] === "string" && preset.app.prompts[k].length > 20, `missing prompt ${k}`);
}

// 6. Catalog SHA-256 verification for both preset.json and tarot-78.json
const catalog = JSON.parse(fs.readFileSync(path.join(root, "addons/catalog.json"), "utf8"));
assert.ok(catalog.deploy >= 15, "catalog deploy must be >= 15");
const catEntry = catalog.presets.find(p => p.id === "official.couple-tarot");
assert.ok(catEntry && catEntry.version === "3.2.0");
assert.equal(catEntry.sha256, crypto.createHash("sha256").update(rawPreset, "utf8").digest("hex"));
assert.equal(catEntry.resources.cards.sha256, crypto.createHash("sha256").update(rawDeck, "utf8").digest("hex"));

// 7. Beta bundle integrity
assert.ok(betaSrc.includes('"tarot-app"'), "zerobook-beta.user.js must include tarot-app runtime");
assert.ok(betaSrc.includes(String`class=\\"brand-name\\">ARCANA</span>`), "zerobook-beta.user.js must include ARCANA TAROT brand");

// 8. 3.2.0: one font family, a small type scale, and no card encyclopedia
{
  const css = preset.styles.css;
  assert.ok(!/Georgia|serif[;}]/.test(css.replace(/sans-serif/g, "")), "no serif font in the tarot stylesheet");
  const families = new Set(css.match(/font-family:[^;}]+/g) || []);
  assert.equal(families.size, 1, "a single font-family declaration");
  assert.ok([...families][0].startsWith('font-family:"ZLM Pretendard Variable","ZLM Pretendard","Pretendard Variable",Pretendard,'), "Pretendard first");
  const sizes = [...new Set((css.match(/font-size:\s*[0-9.]+px/g) || []).map(s => parseFloat(s.split(":")[1])))].sort((a, b) => a - b);
  assert.deepEqual(sizes, [10, 11, 12, 13, 14, 15, 16, 18, 20], "type scale: " + sizes.join(","));
  assert.ok(!/zta-dex/.test(css), "no encyclopedia styles");
  assert.deepEqual(preset.app.ui.nav.map(n => n[0]), ["home", "draw", "hist"], "menu has no encyclopedia entry");
  assert.ok(!("dex" in preset.app.ui.titles) && !("dexPh" in preset.app.ui.s) && !("suits" in preset.app.ui) && !("book" in preset.app.icons), "no encyclopedia strings or icon left");
  assert.ok(/\.zta-nav\{[^}]*grid-template-columns:repeat\(3,1fr\)/.test(css), "three menu columns");
  const core = betaSrc.slice(betaSrc.indexOf("// ZEROBOOK_ADDON_ENGINE_BEGIN"));
  assert.ok(!/const rDex=|dex:rDex|dexSuit|dexSrch|dexLim/.test(core), "encyclopedia code removed from the runtime");
  assert.ok(core.includes(".card-front img,.bonus-card-art img{width:100%;height:100%;display:block;object-fit:contain}") && core.includes(".card-front img{position:absolute;inset:0}") && core.includes("void loadCard(card.id).then") && core.includes("if(url)image.src=url;else box.textContent=card.ko"), "deck image is bounded by the card face with a text fallback");
  assert.ok(!core.includes("favCards.includes"), "card favorites only existed for the encyclopedia");
  assert.ok(core.includes("const v={...old,...data};try{await addonRawWrite(key,v);}"), "saved data keeps the old field");
}

console.log("PASS zerobook-tarot-app");
