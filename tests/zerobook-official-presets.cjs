"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");

const root = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(root, "zerobook.user.js"), "utf8").replace(/\r\n/g, "\n");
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

// 1. Validate all 4 official presets and their resources
const expectedIds = [
  "official.community-reaction",
  "official.sumone",
  "official.relationship-recap",
  "official.couple-tarot"
];

const dirs = ["community-reaction", "sumone", "relationship-recap", "couple-tarot"];
const presets = new Map();

for (const dir of dirs) {
  const file = path.join(root, "addons", dir, "preset.json");
  const raw = fs.readFileSync(file, "utf8");
  const p = JSON.parse(raw);
  const v = ctx.validateAddonPreset(p, true);
  assert.equal(v.ok, true, `${dir} preset failed validation: ${v.errors.join("; ")}`);
  presets.set(p.id, { p, raw });

  for (const [rk, rv] of Object.entries(p.resources || {})) {
    assert.ok(rv.src, `${dir} official resource ${rk} must use src`);
    const rPath = path.join(root, rv.src);
    assert.ok(fs.existsSync(rPath), `missing resource ${rv.src}`);
    const rRaw = fs.readFileSync(rPath, "utf8");
    if (rv.type === "svg") {
      assert.equal(ctx.validateAddonSvg(rRaw), null, `invalid svg ${rv.src}`);
    } else if (rv.type === "data") {
      JSON.parse(rRaw);
    }
  }
}

for (const id of expectedIds) assert.ok(presets.has(id), `missing official preset ${id}`);

// Memory reflection policy (§7): ONLY sumone proposes memory candidates in v1
assert.equal(presets.get("official.sumone").p.memory.allowed, true);
for (const id of expectedIds.filter(x => x !== "official.sumone")) {
  assert.equal(presets.get(id).p.memory.allowed, false, `${id} must have memory.allowed=false`);
}

// 2. Verify 78-card Tarot deck (22 Major + 56 Minor) and unique draw
const deck = JSON.parse(fs.readFileSync(path.join(root, "addons/resources/tarot-78.json"), "utf8"));
assert.equal(deck.length, 78, "tarot deck must have 78 cards");
assert.equal(deck.filter(c => c.arcana === "major").length, 22, "22 major arcana");
assert.equal(deck.filter(c => c.arcana === "minor").length, 56, "56 minor arcana");
const drawn3 = ctx.addonCryptoDraw(deck, 3, true, true);
assert.equal(drawn3.length, 3);
assert.equal(new Set(drawn3.map(c => c.id)).size, 3);

// 3. Render every official preset template through the generic template engine
{
  const commPreset = presets.get("official.community-reaction").p;
  assert.equal(commPreset.state.postCount.default, 5, "community-reaction must default to 5 posts");
  // Backward compatibility: old v1.1.0 record (no preview field, custom nick) still renders cleanly with 익명 & 댓글1
  const commLegacyHtml = ctx.renderAddonTemplate(commPreset.template.main, {
    state: { tab: "전체" },
    output: { board: "가상 게시판", posts: [{ cat: "화제", title: "옛 기록 제목", nick: "옛닉네임", time: "방금", views: "100", likes: 12, body: "옛 기록 본문", comments: [{ nick: "댓글러", text: "좋아요", best: true }, { nick: "댓글러2", text: "동의", reply: true }] }] }
  });
  assert.ok(commLegacyHtml.includes("가상 게시판") && commLegacyHtml.includes("BEST") && commLegacyHtml.includes("댓글1") && commLegacyHtml.includes("댓글2") && commLegacyHtml.includes("익명"), "community v2.0.0 must render old records with 댓글1/댓글2 and 익명");

  const tarotHtml = ctx.renderAddonTemplate(presets.get("official.couple-tarot").p.template.main, {
    state: { topic: "상대방의 속마음", revealed: 1 },
    draw: { draw: drawn3 },
    resources: { back: "data:image/svg+xml;base64,AA==" },
    output: null
  });
  assert.ok(tarotHtml.includes(drawn3[0].ko) && tarotHtml.includes("타로 카드 뒷면"), "tarot sequential reveal must show 1 front and 2 backs");

  const tarotEmpty = presets.get("official.couple-tarot").p.template.empty;
  assert.ok(tarotEmpty.includes("'카드 뽑기'") && !tarotEmpty.includes("'새 카드 뽑기'"), "tarot empty hint must match first button '카드 뽑기'");

  const recapPreset = presets.get("official.relationship-recap").p;
  assert.equal(recapPreset.styles.theme, "light", "relationship-recap v1.2.0 must use light theme");

  const sumonePreset = presets.get("official.sumone").p;
  assert.equal(sumonePreset.styles.theme, "light", "sumone v1.2.0 must use light theme");
  assert.ok(sumonePreset.styles.css.includes("#FFF5F8"), "sumone v1.2.0 must use pastel pink palette");

  // Validate & render official presets end-to-end
  const sampleOutputs = {
    "official.community-reaction": { board: "밤독자 익명판", posts: Array.from({ length: 5 }, (_, i) => ({ cat: ["화제", "추리", "주접", "후기", "화제"][i], title: `최신화 반응 ${i + 1}`, preview: "한 줄 미리보기", nick: "익명", time: `${i + 1}분 전`, views: "420", likes: 30 + i, body: "가상 작품 최신화 본문 반응입니다.", comments: [{ text: "첫 댓글", best: true }, { text: "두 번째 댓글", reply: true }] })) },
    "official.relationship-recap": { rangeLabel: "최근 30턴", headline: "가까워진 거리", tags: ["설렘"], summary: "요약", timeline: [{ point: "초반", title: "만남", desc: "인사" }], quotes: [{ who: "가상 A", text: "안녕", note: "첫마디" }], views: [{ who: "가상 A", tone: "차분", body: "기억" }], promises: ["다시 만나기"] },
    "official.sumone": { dayLabel: "DAY 1", question: "오늘 기분은?", userName: "나", userAnswer: "좋아", charName: "가상 A", charAnswer: "나도 좋아", memoryCandidates: ["오늘 기분이 좋았다."] }
  };
  for (const [id, sample] of Object.entries(sampleOutputs)) {
    const p = presets.get(id).p;
    const parsed = ctx.parseAndValidateAddonOutput(JSON.stringify(sample), p);
    assert.ok(parsed && parsed.data, `${id} must validate sample output`);
    const st = {};
    for (const [k, v] of Object.entries(p.state || {})) st[k] = v.default;
    const rendered = ctx.renderAddonTemplate(p.template.main, { state: st, output: parsed.data, resources: {} }, p.output.mode === "html" ? { htmlField: p.output.field, allowedClasses: p.output.classes || [] } : {});
    assert.ok(rendered.length > 20, `${id} must render non-empty HTML`);
  }
}

// 4. Verify addons/catalog.json if present
const catalogPath = path.join(root, "addons/catalog.json");
if (fs.existsSync(catalogPath)) {
  const cat = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  assert.equal(cat.catalogVersion, 1);
  assert.ok(Number.isInteger(cat.deploy) && cat.deploy >= 1);
  assert.match(cat.commit, /^[a-f0-9]{40}$/i);
  assert.equal(cat.presets.length, 4);
  for (const entry of cat.presets) {
    const raw = fs.readFileSync(path.join(root, entry.file), "utf8");
    assert.equal(sha256(raw), entry.sha256, `catalog sha256 mismatch for ${entry.id}`);
    for (const [rk, rv] of Object.entries(entry.resources || {})) {
      const rRaw = fs.readFileSync(path.join(root, rv.file), "utf8");
      assert.equal(sha256(rRaw), rv.sha256, `catalog resource sha256 mismatch for ${entry.id}.${rk}`);
    }
  }
}

console.log("zerobook-official-presets OK");
