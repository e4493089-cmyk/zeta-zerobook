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
vm.runInContext(require("./addon-dependencies.cjs")(src) + block[0], ctx);

const sha256 = str => crypto.createHash("sha256").update(str, "utf8").digest("hex");

// 1. Validate official.love-it v1.2.0 preset, CSS, icon, and declarative app spec
const presetRaw = fs.readFileSync(path.join(root, "addons/love-it/preset.json"), "utf8");
const preset = JSON.parse(presetRaw);
assert.equal(preset.version, "1.2.0", "official.love-it must be v1.2.0");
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
assert.equal(Object.keys(preset.app.prompts).length, 9, "9 AI prompt templates required (including fullApp)");
assert.ok(typeof preset.app.prompts.fullApp === "string" && preset.app.prompts.fullApp.includes("charDiary"), "L-5: fullApp prompt required");
for (const [k, frag] of Object.entries(preset.app.icons)) {
  assert.equal(ctx.validateAddonSvg(`<svg viewBox="0 0 24 24">${frag}</svg>`), null, `app.icons.${k} must be safe SVG`);
}

// 2. L-1..L-7 checks
// L-1: White base (#FFFFFF) + pastel pink default (#F7B3C6) + high-contrast accentTx
const rose = preset.app.themes.find(t => t.id === "rose");
assert.ok(rose, "rose theme required");
assert.equal(rose.bg, "#FFFFFF", "L-1: rose theme bg must be pure white");
assert.equal(rose.accent, "#F7B3C6", "L-1: rose theme accent must be pastel pink");
assert.ok(rose.accentTx && rose.accentTx !== rose.accent, "L-1: high-contrast accentTx required");
for (const t of preset.app.themes) {
  assert.equal(t.bg, "#FFFFFF", `L-1: theme ${t.id} must use white base`);
}
// L-2 & L-3: Settings spacing & unified font-family inheritance
assert.ok(preset.styles.css.includes(".zla-set-sec{"), "L-2: settings section class required");
assert.ok(preset.styles.css.includes("margin-bottom:22px"), "L-2: section spacing >= 20px required");
assert.ok(preset.styles.css.includes("min-height:44px"), "L-2: 44px touch height required");
assert.ok(preset.styles.css.includes(".zla-phone button,.zla-phone input,.zla-phone select,.zla-phone textarea,.zla-phone label{font-family:inherit}"), "L-3: unified font-family inheritance required");
// L-4: Home today question smaller class
assert.ok(preset.styles.css.includes(".zla-hq{font-size:13.5px;font-weight:600"), "L-4: .zla-hq 13.5px 600 class required");
// L-5, L-6, L-7: Engine checks
assert.ok(src.includes("const generateAllContent=act(()=>generate(false))") && src.includes('genBtn.addEventListener("click", generateAllContent)'), "L-5: genFullApp handler required");
assert.ok(src.includes("function calcDday(startDateStr)") && src.includes('getElementById("header-dday").textContent = calcDday(state.profile.startDate)'), "L-7: auto anniversary countdown helper required");
assert.ok(!src.includes("새 커플 문답 만들기"), "L-6: Q&A create button must not appear on Home");

// 3. Security validation for declarative app schema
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

// 4. Catalog integrity & non-duplication with removed sumone
const catalog = JSON.parse(fs.readFileSync(path.join(root, "addons/catalog.json"), "utf8"));
const entry = catalog.presets.find(p => p.id === "official.love-it");
assert.ok(entry, "catalog must include official.love-it");
assert.equal(entry.version, "1.2.0");
assert.equal(entry.sha256, sha256(presetRaw), "catalog sha256 must match addons/love-it/preset.json");
assert.equal(catalog.icons.loveit.sha256, sha256(iconRaw), "catalog loveit icon sha256 must match loveit.svg");
assert.equal(catalog.presets.some(p => p.id === "official.sumone"), false, "removed official.sumone must not reappear");

// 5. Engine & beta bundle invariants
assert.equal(vm.runInContext("ADDON_MEMORY_INJECTION_ENABLED", ctx), false, "ADDON_MEMORY_INJECTION_ENABLED must remain false");
assert.ok(src.includes("async function openPhoneAppViewer(preset,seq)"), "zerobook.user.js must include openPhoneAppViewer");
assert.ok(betaSrc.includes("async function openPhoneAppViewer(preset,seq)"), "zerobook-beta.user.js must include openPhoneAppViewer");
assert.ok(betaSrc.includes('version:"1.2.0"'), "ZEROLAB_OFFICIAL_SUMMARY must advertise love-it 1.2.0");
assert.ok(src.includes("rCfg?.appKeys"), "deleteRoomAddonData must clean up room appKeys");
assert.ok(src.includes('viewer.className="zae-viewer";viewer.onclick=null'), "closeViewer must reset phone app viewer host classes and click handler");

// 1.10.61: browsers ignore @font-face written inside a shadow root, so the editorial font (GowoonDodum) and
// PretendardVariable are declared once at document level and the shadow template must not declare them again.
{
  const tpl = betaSrc.split("\n").find(l => l.startsWith("rootUI.innerHTML=\"  <style>")) || "";
  assert.ok(tpl.length > 1000, "love-it template line not found");
  assert.ok(!tpl.includes("@font-face"), "love-it shadow template must not declare @font-face (ignored inside shadow roots)");
  assert.ok(/@font-face\{font-family:"GowoonDodum";/.test(betaSrc), "GowoonDodum must be declared at document level");
  assert.ok(/@font-face\{font-family:"PretendardVariable";/.test(betaSrc), "PretendardVariable must be declared at document level");
  for (const id of ["qna-prev", "qna-next", "qna-toggle-list", "diary-prev", "diary-next", "diary-toggle-list"]) assert.ok(tpl.length && betaSrc.includes(id), "love-it navigation " + id + " missing");
}
console.log("love-it regression tests passed");
