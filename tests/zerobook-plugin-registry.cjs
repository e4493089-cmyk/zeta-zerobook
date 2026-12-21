// Replies that carry a plugin registry ({pluginId,data} entries kept on the reply itself, e.g. a BGM cue or a
// phone state) can take the memory block when the registry is kept exactly; any change pauses the room.
// Replies with real result data stay protected. Fictional data only.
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

const bgm = { pluginId: "plugin-bgm", data: { type: "audio", action: "play", cue: "가상 장면", title: "가상 곡", audioUrl: "https://example.invalid/a.mp3" } };
const phone = { pluginId: "plugin-phone", data: { type: "phone", state: { screen: "home", unread: 2 }, commandless: true } };
const box = { type: "INFO_BOX", scenes: [{ label: "장소", value: "가상 카페" }], characters: [{ name: "가상", items: [{ label: "기분", value: "평온" }] }] };
const line = { type: "TEXT", position: "LEFT", speakerName: "가상", text: "가상 대사" };
const narrator = { type: "TEXT", position: "NARRATOR", speakerName: "서술", text: "가상 서술" };
const reply = (extra = {}, contents = [line, box]) => ({ cyoa: null, snapshotImage: null, plugins: [bgm, phone], contents, ...extra });

(async () => {
  // ---- what counts as result data ----
  assert.equal(api.carrierAttachment(reply()), false, "a plain registry is not result data");
  assert.equal(api.carrierAttachment(reply({ plugins: [] })), false);
  assert.equal(api.carrierAttachment(reply({ plugins: ["status"] })), false, "names only");
  assert.equal(api.carrierAttachment(reply({ plugins: [{}] })), false, "empty marker");
  for (const [name, plugins] of [
    ["extra key", [{ ...bgm, state: 1 }]],
    ["no data", [{ pluginId: "x" }]],
    ["no id", [{ data: { a: 1 } }]],
    ["array data", [{ pluginId: "x", data: [1] }]],
    ["mixed with an unknown entry", [bgm, { weird: { a: 1 } }]],
    ["string data", [{ pluginId: "x", data: "text" }]]
  ]) assert.equal(api.carrierAttachment(reply({ plugins })), true, "still protected: " + name);
  assert.equal(api.carrierAttachment(reply({ pluginResult: { value: 1 } })), true, "real result data stays protected");
  assert.equal(api.carrierAttachment(reply({ pluginOutput: { value: 1 } })), true);
  const phoneCommand = { type: "PLUGIN", pluginId: "plugin-phone", data: { kind: "app", command: { open: "msg" }, title: "t", app: "a", target: "b" } };
  assert.equal(api.carrierAttachment(api.assetTextTarget(reply({}, [line, phoneCommand, box]))), true, "a command part in the bubbles stays protected");

  // ---- injection is possible and the registry is verified ----
  const raw = reply({}, [narrator, line, box]);
  const multi = api.multiCarrier(api.editableTarget(raw));
  assert.ok(multi, "text bubbles of a registry reply can take a block");
  const j = { ...multi, layout: 6, roomId: "r", infoBox: api.trailingInfoBoxes(raw), registry: JSON.parse(JSON.stringify(raw.plugins)) };
  const tail = "\n\n[[memo]] 기억 [[end]]";
  const written = { ...raw, contents: [narrator, line, box, { type: "TEXT", position: "NARRATOR", speakerName: null, text: tail.trim() }] };
  assert.ok(api.sameCarrierPart(written, j, j.original + tail), "unchanged registry passes");
  assert.ok(api.sameCarrierPart(JSON.parse(JSON.stringify(written)), j, j.original + tail), "fresh read copy");
  const dropped = { ...written, plugins: [] };
  const edited = { ...written, plugins: [bgm, { ...phone, data: { ...phone.data, state: { screen: "home", unread: 0 } } }] };
  const reordered = { ...written, plugins: [phone, bgm] };
  const noField = (({ plugins, ...rest }) => rest)(written);
  for (const [name, v] of [["dropped", dropped], ["state changed", edited], ["reordered", reordered], ["field missing", noField]])
    assert.ok(!api.sameCarrierPart(v, j, j.original + tail), "rejected: " + name);
  assert.equal(api.carrierDifference(dropped, j, j.original + tail), "metadata");
  // the original text of a reply that lost its registry also fails the same-reply check
  assert.ok(!api.sameCarrierPart(dropped, j, j.original), "restore check sees the lost registry");
  assert.ok(api.sameCarrierPart(raw, j, j.original), "untouched original passes");

  // a lost registry pauses this room's plugin-reply injection
  await assert.rejects(api.verifyCarrierPart(dropped, j, j.original + tail, {}, "verify-read"), /플러그인 정보 유지 확인 실패/);
  assert.equal(env.db["zetaMemory.v2.pluginBlockPaused.r"], true);
  assert.ok(env.events.some(d => d.keptPlugins === false));
  await api.verifyCarrierPart(written, j, j.original + tail, {}, "verify-read");

  // a journal without a registry (older backups) keeps working as before
  const old = { ...j }; delete old.registry;
  assert.ok(api.sameCarrierPart(written, old, old.original + tail));

  // ---- wiring ----
  assert.ok(src.includes('j.registry=clone(target.plugins)'), "journal records the registry");
  assert.ok(src.includes('if(!j&&(mixed||plainPluginRegistry(target.plugins))&&await get("zetaMemory.v2.pluginBlockPaused."+roomId,false))'), "paused rooms skip");
  assert.ok(src.includes('pluginPaused:"플러그인 정보 유지 확인 실패 · 오류 제보 필요"'), "status label");
  assert.ok(src.includes('"snapshotPaused","infoBoxPaused","pluginPaused"'), "counts as a failure outcome");
  console.log("plugin registry passed");
})().catch(e => { console.error(e); process.exitCode = 1; });
