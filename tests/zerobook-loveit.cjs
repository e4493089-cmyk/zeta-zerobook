"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");

const root = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(root, "zerobook.user.js"), "utf8").replace(/\r\n/g, "\n");
const betaSrc = fs.readFileSync(path.join(root, "zerobook-beta.user.js"), "utf8").replace(/\r\n/g, "\n");
const block = src.match(/\/\/ ZEROBOOK_ADDON_ENGINE_BEGIN[\s\S]*?\/\/ ZEROBOOK_ADDON_ENGINE_END/);
assert.ok(block, "engine block not found");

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
  inChatFrame: true,
  panelSheets: [],
  encoder: new TextEncoder(),
  now: () => 1700000000000,
  clone: v => JSON.parse(JSON.stringify(v)),
  stripFence: t => String(t).replace(/^```(?:markdown|json)?\s*|\s*```$/g, "").trim()
});
vm.runInContext(block[0], ctx);

const sha256 = str => crypto.createHash("sha256").update(str, "utf8").digest("hex");

// 1. Validate official.love-it preset, CSS, icon, and declarative app spec
const presetRaw = fs.readFileSync(path.join(root, "addons/love-it/preset.json"), "utf8");
const preset = JSON.parse(presetRaw);
const res = ctx.validateAddonPreset(preset, true);
assert.equal(res.ok, true, `official.love-it failed validation: ${res.errors.join("; ")}`);
assert.equal(ctx.validateAddonCss(preset.styles.css), null, "love-it styles.css must pass validateAddonCss");

const iconRaw = fs.readFileSync(path.join(root, "addons/resources/icons/loveit.svg"), "utf8");
assert.equal(ctx.validateAddonSvg(iconRaw), null, "loveit.svg must pass validateAddonSvg");

assert.equal(preset.app.kind, "couple-journal");
assert.equal(preset.app.themes.length, 6, "6 color themes required");
assert.equal(preset.app.categories.length, 16, "16 Q&A categories required");
assert.equal(preset.app.answerModes.length, 4, "4 answer modes required");
assert.equal(preset.app.diaryTypes.length, 4, "4 diary types required");
assert.equal(preset.app.anniversaryPresets.length, 7, "7 anniversary presets required");
assert.equal(preset.app.ui.nav.length, 5, "5 bottom navigation tabs required");
assert.equal(Object.keys(preset.app.prompts).length, 8, "8 AI prompt templates required");
for (const [k, frag] of Object.entries(preset.app.icons)) {
  assert.equal(ctx.validateAddonSvg(`<svg viewBox="0 0 24 24">${frag}</svg>`), null, `app.icons.${k} must be safe SVG`);
}

// 2. Security validation for declarative app schema
{
  const badKind = JSON.parse(presetRaw);
  badKind.app.kind = "arbitrary-eval";
  assert.equal(ctx.validateAddonPreset(badKind, true).ok, false, "unknown app.kind must be rejected");

  const badVar = JSON.parse(presetRaw);
  badVar.app.prompts.qaRegenQ = "leak {{apiKey}}";
  assert.equal(ctx.validateAddonPreset(badVar, true).ok, false, "disallowed prompt variable in app.prompts must be rejected");

  const badSvg = JSON.parse(presetRaw);
  badSvg.app.icons.home = '<path d="M0 0"/><script>alert(1)</script>';
  assert.equal(ctx.validateAddonPreset(badSvg, true).ok, false, "script tag in app.icons must be rejected");

  const badProto = JSON.parse(presetRaw);
  badProto.app.extra = JSON.parse('{"__proto__":{"polluted":1}}');
  assert.equal(ctx.validateAddonPreset(badProto, true).ok, false, "dangerous key inside app must be rejected");
}

// 3. Catalog integrity & non-duplication with removed sumone
const catalog = JSON.parse(fs.readFileSync(path.join(root, "addons/catalog.json"), "utf8"));
const entry = catalog.presets.find(p => p.id === "official.love-it");
assert.ok(entry, "catalog must include official.love-it");
assert.equal(entry.sha256, sha256(presetRaw), "catalog sha256 must match addons/love-it/preset.json");
assert.equal(catalog.icons.loveit.sha256, sha256(iconRaw), "catalog loveit icon sha256 must match loveit.svg");
assert.equal(catalog.presets.some(p => p.id === "official.sumone"), false, "removed official.sumone must not reappear");

// 4. Engine & beta bundle invariants
assert.equal(vm.runInContext("ADDON_MEMORY_INJECTION_ENABLED", ctx), false, "ADDON_MEMORY_INJECTION_ENABLED must remain false");
assert.ok(src.includes("async function openPhoneAppViewer(preset,seq)"), "zerobook.user.js must include openPhoneAppViewer");
assert.ok(betaSrc.includes("async function openPhoneAppViewer(preset,seq)"), "zerobook-beta.user.js must include openPhoneAppViewer");
assert.ok(src.includes("rCfg?.appKeys"), "deleteRoomAddonData must clean up room appKeys");
assert.ok(src.includes('viewer.className="zae-viewer";viewer.onclick=null'), "closeViewer must reset phone app viewer host classes and click handler");

console.log("love-it regression tests passed");
