// Which reply shapes can take the memory block and how each is protected: for every shape a faithful server write
// passes verification, and dropping or changing any non-text part (registry, status window, snapshot, choices, asset cut,
// plugin result) or any bubble text fails it. Fictional data only.
"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");

function extract(start) {
  const i = src.indexOf(start);
  assert.ok(i >= 0, "missing: " + start);
  let depth = 0, j = src.indexOf("{", src.indexOf(")", i));
  for (; j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}" && --depth === 0) break;
  }
  return src.slice(i, j + 1);
}

const fns = ["sameSnapshot", "pluginData", "plainPluginRegistry", "pluginPayload", "pluginResult", "carrierAttachment", "snapshotTextTarget", "plainNarrator",
  "hasCarrierMetadata", "multiCarrier", "sameSpeaker", "sameBubbleText", "sameMultiCarrier", "keptChoices", "keptAsset", "keptInfoBox", "keptExtra", "infoBoxesIn",
  "trailingInfoBoxes", "trailingAssets", "assetTextTarget", "choiceTextTarget", "editableTarget", "mixedPluginContents","pluginTextTarget","unchangedResults","journalTextTarget", "sameCarrierPart", "carrierDifference",
  "carrierTextDiff", "verifyCarrierPart"];
const env = { db: {}, events: [], steps: [] };
const api = vm.runInNewContext(
  'const CARRIER_START="[[memo]]",CARRIER_END="[[end]]";const set=async(k,v)=>{env.db[k]=v},carrierStep=(id,st,d)=>env.steps.push(d),memoryDiag=(id,e,d)=>env.events.push(d);' +
  fns.map(n => (n === "verifyCarrierPart" ? "async " : "") + extract("function " + n + "(")).join("\n") + "\n({" + fns.join(",") + "})", { env });

const A = { type: "TEXT", position: "NARRATOR", speakerName: null, text: "  가상 서술\n\n둘째 줄" };
const B = { type: "TEXT", position: "LEFT", speakerName: "가상", text: "가상 대사 하나" };
const C = { type: "TEXT", position: "LEFT", speakerName: "다른", text: "\n\n가상 대사 둘" };
const cut = { type: "PLUGIN", pluginId: "asset-cut", data: { cutId: "c1", name: "가상", imageUrl: "https://example.invalid/c.png" } };
const phoneCmd = { type: "PLUGIN", pluginId: "plugin-phone", data: { kind: "app", command: { open: "msg" }, title: "t", app: "a", target: "b" } };
const bgm = { pluginId: "plugin-bgm", data: { type: "audio", action: "play", cue: "가상", title: "곡", audioUrl: "https://example.invalid/a.mp3" } };
const box = { type: "INFO_BOX", scenes: [{ label: "장소", value: "가상 카페" }], characters: [{ name: "가상", items: [{ label: "기분", value: "평온" }] }] };
const choices = { choices: [{ text: "문을 연다", title: "선택 1" }, { text: "기다린다" }] };
const snap = "https://example.invalid/snap.png";
const base = (contents, extra = {}) => ({ cyoa: null, snapshotImage: null, plugins: [], contents, ...extra });
// [name, reply, expected injectable]
const shapes = [
  ["일반 글 한 개", base([B]), true],
  ["복수 말풍선 3개", base([A, B, C]), true],
  ["일반 글 + 상태창", base([B, box]), true],
  ["복수 말풍선 + 상태창", base([A, B, C, box]), true],
  ["일반 글 + 플러그인 등록 정보", base([B, box], { plugins: [bgm] }), true],
  ["복수 말풍선 + 플러그인 등록 정보", base([A, B, C], { plugins: [bgm] }), true],
  ["일반 글 + 선택지", base([B], { cyoa: choices }), true],
  ["일반 글 + 상태창 + 선택지", base([B, box], { cyoa: choices }), true],
  ["일반 글 + 캐릭터 컷 이미지", base([B, cut]), true],
  ["복수 말풍선 + 캐릭터 컷", base([A, B, cut]), true],
  ["일반 글 + 스냅샷", base([B], { snapshotImage: snap }), true],
  ["일반 글 + 플러그인 결과 말풍선", base([B, phoneCmd]), true],
  ["복수 말풍선 + 플러그인 결과 말풍선", base([A, B, phoneCmd]), true],
  ["플러그인 결과만", base([phoneCmd]), false],
  ["음성 답변", base([B], { voice: { url: "https://example.invalid/v.mp3" } }), false],
  ["별도 결과물 필드", base([B], { pluginResult: { value: 1 } }), false],
  ["이미 기억이 붙은 답변", base([{ ...B, text: B.text + "\n\n[[memo]] 이전 기억 [[end]]" }]), false]
];
const tail = "\n\n[[memo]] 새 기억 [[end]]";
const clone = x => JSON.parse(JSON.stringify(x));
const journalFor = raw => {
  const editable = api.editableTarget(raw), multi = api.multiCarrier(editable);
  if (!multi || api.carrierAttachment(editable)) return null;
  const j = { roomId: "r", messageId: "m", candidateId: "c", original: multi.original, injected: multi.original, parts: multi.parts, layout: 6, phase: "verified" };
  const mixed = api.mixedPluginContents(raw);
  if (raw.snapshotImage) j.snapshotImage = raw.snapshotImage;
  if (!j.cyoa && api.keptChoices(raw.cyoa)) j.cyoa = raw.cyoa;
  if (api.plainPluginRegistry(raw.plugins)) j.registry = clone(raw.plugins);
  if (mixed) { j.mixedParts = clone(mixed); j.checkText = true; }
  const projected = mixed ? api.pluginTextTarget(raw) : raw;
  const assets = api.trailingAssets(projected)?.filter(api.keptAsset);
  if (assets?.length) j.assets = assets;
  if (api.trailingInfoBoxes(projected)) j.infoBox = api.trailingInfoBoxes(projected);
  return j;
};
// What a faithful server stores after the edit: the same reply, the memory block added to the last text bubble.
const written = (raw, bubbleTail) => { const v = clone(raw); const last = v.contents.map(p => p.type).lastIndexOf("TEXT"); v.contents[last].text += bubbleTail; return v; };
(async () => {
  const table = [];
  for (const [name, raw, expected] of shapes) {
    const j = journalFor(raw);
    assert.equal(!!j, expected, name + ": injectable = " + expected);
    if (!j) { table.push([name, "건너뜀", "-", "-"]); continue; }
    const good = written(raw, tail), want = j.original + tail;
    assert.ok(api.sameCarrierPart(good, j, want), name + ": a faithful write passes");
    assert.ok(api.sameCarrierPart(clone(good), j, want), name + ": the re-read copy passes");
    assert.ok(api.sameCarrierPart(raw, j, j.original), name + ": the untouched original passes (restore check)");
    let rejected = 0, accepted = [];
    const trial = (label, mutate, mustReject = true) => {
      const v = clone(good); mutate(v);
      const pass = api.sameCarrierPart(v, j, want);
      if (mustReject) assert.ok(!pass, name + ": must reject " + label); else if (pass) accepted.push(label);
      rejected += pass ? 0 : 1;
    };
    const textAt = v => v.contents.findIndex(p => p.type === "TEXT");
    trial("text changed", v => { const i = textAt(v); v.contents[i].text = v.contents[i].text.replace(/가상|서술/, "변조"); });
    trial("memory block changed", v => { const i = v.contents.map(p => p.type).lastIndexOf("TEXT"); v.contents[i].text = v.contents[i].text.replace("새 기억", "다른 기억"); });
    trial("speaker changed", v => { const i = v.contents.findIndex(p => p.type === "TEXT" && p.position === "LEFT"); if (i >= 0) v.contents[i].speakerName = "다른사람"; else v.contents[0].text += "!"; });
    if (raw.contents.some(p => p.type === "INFO_BOX")) trial("status window dropped", v => { v.contents = v.contents.filter(p => p.type !== "INFO_BOX"); });
    if (raw.contents.some(p => p.type === "INFO_BOX")) trial("status window edited", v => { v.contents.find(p => p.type === "INFO_BOX").scenes[0].value = "변조"; });
    if (raw.plugins?.length) trial("registry dropped", v => { v.plugins = []; });
    if (raw.plugins?.length) trial("registry edited", v => { v.plugins[0].data.cue = "변조"; });
    if (raw.cyoa) trial("choices dropped", v => { v.cyoa = null; });
    if (raw.cyoa) trial("choices edited", v => { v.cyoa.choices[0].text = "변조"; });
    if (raw.snapshotImage) trial("snapshot dropped", v => { v.snapshotImage = null; });
    if (raw.snapshotImage) trial("snapshot changed", v => { v.snapshotImage = "https://example.invalid/other.png"; });
    if (raw.contents.some(p => p.type === "PLUGIN" && p.pluginId !== "asset-cut")) {
      trial("plugin result dropped", v => { v.contents = v.contents.filter(p => !(p.type === "PLUGIN" && p.pluginId !== "asset-cut")); });
      trial("plugin result edited", v => { v.contents.find(p => p.type === "PLUGIN" && p.pluginId !== "asset-cut").data.target = "변조"; });
    }
    if (raw.contents.some(p => p.type === "PLUGIN" && p.pluginId === "asset-cut")) trial("character cut lost (decoration, logged by the verifier)", v => { v.contents = v.contents.filter(p => p.pluginId !== "asset-cut"); }, false);
    table.push([name, "주입 가능", rejected + "건 변조 거부", accepted.length ? "허용: " + accepted.join(", ") : "-"]);
  }
  console.table(table);
  console.log("inject shapes ok");
})().catch(e => { console.error(e); process.exit(1); });
