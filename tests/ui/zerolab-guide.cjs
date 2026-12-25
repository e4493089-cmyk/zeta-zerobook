// The authoring guide people paste into an AI: its two examples install, run and look right, and what it says about the engine
// is what the engine does. Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
(async () => {
  const b = await pw.chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 360, height: 740 } }), errors = []; p.on("pageerror", e => errors.push(String(e)));
    await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
    const guide = await p.evaluate(async () => { await H.boot(); await H.installAll(); return ADDON_AI_GUIDE; });
    // Every top-level field, reference source, tag and genre the validator knows is named, and nothing else is offered as a field.
    const facts = await p.evaluate(() => ({ keys: [...ADDON_TOP_KEYS], genres: [...ADDON_GENRES], tags: [...ADDON_ALLOWED_TAGS], cards: [...ADDON_REF_CARD_TYPES] }));
    for (const k of [...facts.keys, ...facts.genres, ...facts.cards, "turns.recent", "turns.range", "narrative", "records"]) assert.ok(guide.includes(k), "guide names " + k);
    const tagLine = guide.split("\n").find(l => l.startsWith("- 태그:")); for (const t of ["div", "details", "ruby", "table", "img", "figure"]) assert.ok(tagLine.includes(t));
    for (const t of tagLine.replace("- 태그:", "").replace("h1~h4", "h1 h2 h3 h4").replace(/\./g, "").trim().split(/\s+/)) assert.ok(facts.tags.includes(t), "tag " + t);
    const banned = guide.split("\n").find(l => l.startsWith("- 설치 거부:")); for (const t of "script style svg math iframe object embed form base meta link audio video".split(" ")) { assert.ok(banned.includes(t)); assert.equal(await p.evaluate(t => { const x = JSON.parse(ADDON_AI_GUIDE.match(/```json\n([\s\S]*?)\n```/)[1]); x.template.main += "<" + t + ">"; return validateAddonPreset(x, false).ok; }, t), false, "refused " + t); }
    // A picture whose namespace is missing, right, or turned into a link by a chat app is drawn all the same (1.10.108).
    const drawn = await p.evaluate(async () => { const u = "http://www.w3.org/2000/svg", out = []; for (const a of ["", " xmlns='" + u + "'", " xmlns='[" + u + "](" + u + ")'", ' xmlns="' + u + '" xmlns:xlink="http://www.w3.org/1999/xlink"']) { const i = new Image(); i.src = addonSvgDataUri("<svg" + a + " viewBox='0 0 24 24'><path d='M2 2h9v9z'/></svg>"); await i.decode().catch(() => {}); out.push(i.naturalWidth > 0); } return out; });
    assert.deepEqual(drawn, [true, true, true, true]);
    const examples = [...guide.matchAll(/```json\n([\s\S]*?)\n```/g)].map(m => JSON.parse(m[1])); assert.equal(examples.length, 2);
    for (const x of examples) {
      assert.deepEqual(await p.evaluate(x => validateAddonPreset(x, false), x), { ok: true, errors: [] });
      assert.ok(Object.keys(x).every(k => facts.keys.includes(k)) && !x.app);
      for (const r of x.references) assert.equal(x.prompt.user.split("{{ref." + r.id + "}}").length, 2, "each reference is used once");
      for (const r of x.references) if (r.source === "turns.recent") assert.ok(r.maxChars >= r.count * 700);
    }
    // The rules that are easy to get wrong.
    const rule = await p.evaluate(() => {
      const base = JSON.parse(ADDON_AI_GUIDE.match(/```json\n([\s\S]*?)\n```/)[1]), bad = f => { const x = clone(base); f(x); return !validateAddonPreset(x, false).ok; };
      const T = (t, d, o) => renderAddonTemplate(t, d, o), cls = (tpl, d) => sanitizeAddonHtml(T(tpl, d), extractTemplateClasses(tpl, base));
      const schema = { mode: "json", schema: { a: { type: "text", desc: "설명", max: 5 }, k: { type: "enum", values: ["x"] }, o: { type: "text", optional: true } } }, parse = v => { try { return parseAndValidateAddonOutput(JSON.stringify(v), { output: schema }).data; } catch (_) { return "fail"; } };
      const room = { turns: Array.from({ length: 5 }, (_, i) => ({ user: "u" + i, ai: "가".repeat(200) })) };
      return {
        rejects: [bad(x => x.extra = 1), bad(x => x.id = "note"), bad(x => x.prompt.user += "{{output.title}}"), bad(x => x.prompt.user += "{{#if input.topic}}"), bad(x => x.styles.css += ".a{background:url(x)}"), bad(x => x.template.main += "<svg></svg>"), bad(x => x.references[0].maxChars = 50), bad(x => x.references[1].types.push("ooc")), bad(x => x.resources.a = { type: "svg", src: "a.svg" })],
        res: [T("{{res 'moon'}}|{{res moon}}|{{res art}}", { art: "moon", resources: { moon: "M" } })],
        ifres: ["'moon'", "moon", "art"].map(k => T("{{#ifres " + k + "}}Y{{/ifres}}", { art: "moon", resources: { moon: "M" } })),
        classes: [cls("<p class='m-{{output.mood}}'>a</p>", { output: { mood: "sad" } }), cls("<p class='n {{state.tone}}'>a</p>", { state: { tone: "dry" } }), cls("{{#eq output.mood 'sad'}}<p class='sad' id='i' style='color:red'>a</p>{{/eq}}", { output: { mood: "sad" } })],
        strips: sanitizeAddonHtml("<button>x</button><a>y</a><details><summary>s</summary>t</details>", new Set()),
        out: [parse({ a: "가나다라마바사", k: "x" }), parse({ a: "가", k: "y" })],
        cut: collectAddonReferences({ references: [{ id: "r", source: "turns.recent", count: 5, maxChars: 300 }] }, room).refs.r.includes("u4"),
        once: (() => { const f = addonRefOnce({ a: "t" }); return [f("a"), f("a")]; })()
      };
    });
    assert.ok(rule.rejects.every(Boolean), "rejected: " + rule.rejects);
    assert.deepEqual(rule.res, ["M||M"]); assert.deepEqual(rule.ifres, ["Y", "", "Y"], "a fixed picture name needs quotes");
    assert.deepEqual(rule.classes, ["<p>a</p>", '<p class="n dry">a</p>', '<p class="sad">a</p>']);
    assert.equal(rule.strips, "y<details><summary>s</summary>t</details>");
    assert.deepEqual(rule.out, [{ a: "가나다라마", k: "x" }, "fail"]); assert.equal(rule.cut, true, "1.11.29: the newest turn stays"); assert.deepEqual(rule.once, ["t", ""]);
    // Run both from the import window on, as a person would.
    const press = async t => { await p.evaluate(t => [...document.querySelectorAll(".zae-viewer .zae-vdock .zae-btn")].find(b => b.textContent === t && !b.disabled).click(), t); await p.waitForTimeout(350); };
    const frame = async s => { const f = await (await p.$(".zae-viewer .zae-iframe")).contentFrame(); await f.waitForSelector(s, { timeout: 4000 }); return f; };
    // The page fills everything between the bars; a hidden box once took half of it (1.10.108).
    const fills = async () => { const r = await p.evaluate(() => { const v = document.querySelector(".zae-viewer"), h = s => v.querySelector(s).getBoundingClientRect(); return { frame: h(".zae-iframe").height, stage: h(".zae-vstage").height, page: innerHeight }; }); assert.ok(Math.abs(r.frame - r.stage) <= 1 && r.stage > r.page * .6, "the page fills the viewer " + JSON.stringify(r)); };
    const fits = f => f.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    const shot = n => process.env.ZL_SHOTS ? p.screenshot({ path: process.env.ZL_SHOTS + "/guide-" + n + ".png" }) : null;
    const open = (x, a) => p.evaluate(async ({ x, a }) => { await installUserPreset(x, "시험"); ANSWERS[x.id] = a; H.room = { roomId: "room-A", roomName: "가상", turns: [{ user: "걷자", ai: "@가상 A: 좋아." }], cards: [{ type: "character", title: "가상 A", people: ["가상 A"], body: "조용함" }], narrative: { text: "", stale: false } }; await H.open(x.id); }, { x, a });
    await open(examples[0], { title: "우산 이야기", lines: ["첫 문단입니다.", "둘째 문단입니다."], ps: "사실은 기다렸다." });
    let f = await frame(".empty"); assert.ok(await fits(f)); await fills(); await shot("a0"); await press("쪽지 쓰기");
    await p.evaluate(() => [...document.querySelectorAll(".zae-sheet .zae-vdock .zae-btn")].find(b => b.textContent === "생성").click());
    await p.waitForTimeout(500); f = await frame(".note.soft"); assert.equal(await f.textContent("h1"), "우산 이야기"); assert.equal(await f.$$eval(".note>p", l => l.length), 3); assert.ok((await f.textContent(".to")).includes("가상 A")); await f.click("summary"); assert.ok(await f.isVisible("details p")); assert.ok(await fits(f)); await fills(); await shot("a1");
    const full = await p.evaluate(() => { const v = document.querySelector(".zae-viewer"); v.classList.add("immersive"); const r = [v.querySelector(".zae-iframe").getBoundingClientRect().height, v.clientHeight]; v.classList.remove("immersive"); return r; }); assert.ok(full[1] - full[0] <= 2, "immersive view has no bars " + full);
    await open(examples[1], { readings: ["첫 카드 풀이.", "둘째 카드 풀이."], hint: "열린 문." });
    await frame(".empty"); await press("카드 뽑기"); f = await frame(".back"); assert.equal(await f.$$eval(".back", l => l.length), 2);
    await press("한 장 공개"); f = await frame(".ico"); assert.equal(await f.$$eval(".ico", l => l.length), 1); await press("한 장 공개"); await shot("b1"); await press("풀이 보기"); await p.waitForTimeout(500);
    f = await frame(".read"); assert.equal(await f.$$eval(".read p", l => l.length), 3); assert.ok(await f.$$eval(".ico", l => l.length === 2 && l.every(i => i.naturalWidth > 0)), "pictures load"); assert.ok(await fits(f)); await shot("b2");
    // A module's own name for the draw button is shown, and stopping a generation says so above the app (1.10.109).
    const own = JSON.parse(JSON.stringify(examples[1])); own.id = "user.own-label"; own.actions.find(a => a.type === "draw").label = "두 장 꺼내기";
    await open(own, { readings: ["가.", "나."], hint: "" }); await frame(".empty"); await press("두 장 꺼내기"); await press("한 장 공개"); await press("한 장 공개");
    await p.evaluate(() => { askDelay = 5000; }); await press("풀이 보기");
    await p.evaluate(() => [...document.querySelectorAll(".zae-loading button")].find(b => b.textContent === "취소").click()); await p.waitForTimeout(100);
    const stopped = await p.evaluate(() => { const t = document.getElementById("zl-toast"), r = t?.getBoundingClientRect(); if (!t) return null; t.style.pointerEvents = "auto"; const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === t; t.style.pointerEvents = "none"; askDelay = 0; return { text: t.textContent, top }; });
    assert.deepEqual(stopped, { text: "생성을 취소했어요.", top: true });
    // An answer with a required field left out is kept, but the person is told; an optional one is not mentioned (1.10.110).
    const told = async a => { await p.evaluate(a => { ANSWERS["user.own-label"] = a; H.asked = 0; document.getElementById("zl-toast")?.remove(); }, a); await p.evaluate(() => [...document.querySelectorAll(".zae-viewer .zae-vdock .zae-btn.primary")].pop().click()); await p.waitForTimeout(500); return p.evaluate(() => document.getElementById("zl-toast")?.textContent); };
    assert.equal(await told({ hint: "열린 문." }), "AI가 빠뜨린 내용이 있어요. 다시 만들어 보세요."); f = await frame(".read"); assert.ok((await f.textContent(".read")).includes("열린 문."));
    assert.equal(await told({ readings: ["가.", "나."], hint: "열린 문." }), "생성 완료");
    // It asks once more by itself, never twice, and keeps the fuller answer (1.10.111).
    const good = { readings: ["가.", "나."], hint: "둘째." }, asked = () => p.evaluate(() => H.asked), text = async () => (await frame(".read")).textContent(".read");
    assert.equal(await asked(), 1, "a complete answer is not asked for again");
    assert.equal(await told([{ hint: "첫째." }, good, good]), "생성 완료"); assert.equal(await asked(), 2); assert.ok((await text()).includes("둘째."));
    assert.equal(await told([{ hint: "첫째." }, { hint: "둘째." }, good]), "AI가 빠뜨린 내용이 있어요. 다시 만들어 보세요."); assert.equal(await asked(), 2); assert.ok((await text()).includes("첫째."));
    const count = () => p.evaluate(() => document.querySelector(".zae-recbar select").options.length), had = await count();
    // A second try that fails keeps the first answer and says why; an unreadable answer is only "left out" plus one log line (1.10.112).
    const cards = () => p.evaluate(() => document.getElementById("zlm-notify")?.textContent || ""), formatLogs = () => p.evaluate(() => H.log.filter(l => l.startsWith("diag addon-error") && l.includes("response-format")).length);
    const logs = await formatLogs(); await told([{ hint: "첫째." }, "fail"]); assert.match(await cards(), /빠진 내용을 다시 만들지 못했어요\. API 키 또는 인증을 확인해 주세요/); assert.ok((await text()).includes("첫째.")); assert.equal(await count(), had + 1, "one record for both tries"); assert.equal(await formatLogs(), logs);
    await p.evaluate(() => document.getElementById("zlm-notify")?.remove());
    assert.equal(await told([{ hint: "첫째." }, "broken"]), "AI가 빠뜨린 내용이 있어요. 다시 만들어 보세요."); assert.equal(await cards(), ""); assert.equal(await formatLogs(), logs + 1); assert.equal(await count(), had + 2);
    await p.evaluate(() => { askDelay = 400; }); await told([{ hint: "첫째." }, good]);
    assert.equal(await p.evaluate(() => document.getElementById("zl-toast").textContent), "빠진 내용이 있어 한 번 더 만들고 있어요.");
    await p.evaluate(() => [...document.querySelectorAll(".zae-loading button")].find(b => b.textContent === "취소").click()); await p.waitForTimeout(500);
    assert.equal(await count(), had + 2, "stopping the second try saves nothing"); await p.evaluate(() => { askDelay = 0; });
    const miss = await p.evaluate(() => { const o = { output: { mode: "json", schema: { l: { type: "list", item: { type: "object", fields: { a: { type: "text" }, b: { type: "text", optional: true } } } } } } }; return [[{ a: "x" }, { a: "y", b: null }], [{ a: "x" }, {}], [{ a: null }], [{ a: "" }, { a: "z", b: "" }]].map(l => parseAndValidateAddonOutput(JSON.stringify({ l }), o).missing); });
    assert.deepEqual(miss, [0, 1, 1, 1]);
    // The copy button says it copied, above the settings window, and the words are the guide (1.10.107).
    await p.evaluate(async () => { Object.defineProperty(navigator, "clipboard", { value: { writeText: async t => { window.__copied = t; } }, configurable: true }); document.querySelector(".zae-viewer [aria-label*=뒤로]")?.click(); [...document.querySelectorAll("#zlm-zerolab-bar button")].find(b => b.getAttribute("aria-label") === "제로랩 설정").click(); });
    await p.waitForTimeout(500);
    await p.evaluate(() => [...document.querySelectorAll("button")].find(b => b.textContent === "AI 제작 가이드 복사").click()); await p.waitForTimeout(200);
    const said = await p.evaluate(() => { const t = document.getElementById("zl-toast"), r = t.getBoundingClientRect(); t.style.pointerEvents = "auto"; const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === t; t.style.pointerEvents = "none"; return { text: t.textContent, top, inside: r.height < 40 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, same: __copied === ADDON_AI_GUIDE, n: document.querySelectorAll("#zl-toast").length }; });
    assert.deepEqual(said, { text: "제로랩 AI 제작 가이드를 복사했어요.", top: true, inside: true, same: true, n: 1 }); await shot("copied");
    await p.waitForTimeout(2300); assert.equal(await p.evaluate(() => !!document.getElementById("zl-toast")), false, "and goes away");
    assert.deepEqual(errors, []); console.log("zero lab guide ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
