// Zero Lab design tokens: one light/dark choice for the settings window and the three apps, one type scale, fixed bar
// heights, readable contrast, no sideways overflow.
// Contrast floor 2.5: the user's Love it file uses #A1A1AA on white (2.56); the "·" between meta items is decoration.
// Needs Playwright + Chromium. ZL_SHOTS=<folder> also saves pictures. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
const APPS = { "official.love-it": ".loveit-shell", "official.couple-tarot": ".arcana-frame", "official.community-reaction": ".zcb-app" }, shots = process.env.ZL_SHOTS || "";
(async () => {
  const b = await pw.chromium.launch(), problems = [], ok = (c, w) => { if (!c) problems.push(w); };
  try {
    const seen = {}, errors = [];
    const run = async (label, mode) => {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    p.on("pageerror", e => errors.push(e.message.slice(0, 160)));
    await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
    await p.evaluate(async () => { await H.boot(); await H.installAll(); });
    await p.evaluate(async () => {
      window.__w = ms => new Promise(r => setTimeout(r, ms));
      window.__root = sel => { const e = document.querySelector(sel); return e?.shadowRoot || [...(e?.querySelectorAll("*") || [])].find(x => x.shadowRoot)?.shadowRoot || e; };
      const cm = n => ({ id: "c" + n, anonNum: n, text: "가상 댓글 " + n, likes: 0 });
      await addonRawWrite("app.room-A.official.community-reaction.board", { workTitle: "가상 작품", posts: [{ id: "p1", title: "가상 글 하나", body: "가상 본문입니다.", category: "떡밥", likes: 3, views: 9, comments: [cm(1), cm(2)] }, { id: "p2", title: "스포가 있는 가상 글", body: "본문", category: "스포", likes: 1, views: 3, comments: [] }] });
      await H.open("official.community-reaction"); await __w(300);
      // Every visible text: size, and contrast against the first painted background behind it (disabled controls excepted).
      window.__audit = sel => {
        const lum = c => { const f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
        const rgb = s => { const m = s.match(/[\d.]+/g).map(Number); return m.length > 3 ? m : [...m, 1]; };
        const up = e => e.parentElement || e.getRootNode().host || null, out = { small: [], sizes: {}, low: [], wide: [] }, r = __root(sel);
        const back = e => { const st = []; for (let x = e; x; x = up(x)) { const c = rgb(getComputedStyle(x).backgroundColor); if (c[3] > 0) st.push(c); if (c[3] >= 1) break; } let o = [255, 255, 255]; for (const c of st.reverse()) o = o.map((v, i) => v * (1 - c[3]) + c[i] * c[3]); return o; };
        for (const e of r.querySelectorAll("*")) {
          if (!e.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) || /^(STYLE|SCRIPT)$/.test(e.tagName)) continue;
          const cs = getComputedStyle(e), tag = (e.className?.baseVal ?? e.className) + ""; if (![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue;
          const fs = parseFloat(cs.fontSize); if (!([11, 12.5].includes(fs) && e.closest(".char-pick"))) out.sizes[fs] = (out.sizes[fs] || 0) + 1; /* 11 and 12.5px: the user's own spec for the name button and its menu */ if (fs < 11) out.small.push(tag + ":" + fs);
          if (e.disabled || e.closest(".off,:disabled")) continue; const a = lum(back(e)), z = lum(rgb(cs.color)), k = (Math.max(a, z) + .05) / (Math.min(a, z) + .05); if (k < 2.5 && e.textContent.trim() !== "·") out.low.push(tag + "|" + e.textContent.trim().slice(0, 14) + " " + k.toFixed(2));
        }
        for (const f of r.querySelectorAll(".scroll-view,.app-main,.zcb-app-body,.zae-mgr-body,.settings-body,.sheet-body")) if (f.checkVisibility() && f.scrollWidth > f.clientWidth + 1) out.wide.push(f.className + " " + f.scrollWidth + ">" + f.clientWidth);
        out.low = [...new Set(out.low)]; return out;
      };
    });
    const theme = t => p.evaluate(async t => { const b = document.querySelector(".zae-mgr-acts button"); for (let i = 0; i < 3 && !b.title.includes(t); i++) { b.click(); await __w(120); } return document.getElementById("zlm-zerolab-host").dataset.theme; }, t);
    const check = async (name, sel, sizes) => { const a = await p.evaluate(s => __audit(s), sel); ok(!a.small.length, name + ": small text " + a.small.slice(0, 4)); ok(!a.low.length, name + ": low contrast " + a.low.slice(0, 6)); ok(!a.wide.length, name + ": wider than its frame " + a.wide); const odd = Object.keys(a.sizes).filter(x => !sizes.includes(+x)); ok(!odd.length, name + ": off-scale sizes " + odd); if (shots) await p.screenshot({ path: path.join(shots, name.replace(/ /g, "-") + ".png") }); };
    const STEPS = [11.5, 12, 13.5, 14, 16];
    {
      ok(await theme(label) === mode, "theme button gives " + mode);
      for (const [w, h] of [[1280, 800], [480, 900], [390, 844]]) {
        await p.setViewportSize({ width: w, height: h });
        for (const [i, tab] of ["installed", "catalog", "mine", "data"].entries()) { await p.evaluate(async i => { await H.close?.(); await addonEngineInst.openModal(); document.querySelectorAll(".zae-mgr-tabs button")[i].click(); await __w(200); }, i); await check(`shell-${tab} ${w} ${mode}`, ".zae-mgr", STEPS); }
        await p.evaluate(() => document.querySelector(".zae-mgr-acts button:last-child").click());
        for (const [id, sel] of Object.entries(APPS)) {
          const name = id.slice(9); await p.evaluate(async id => { await H.open(id); await __w(350); }, id);
          const m = await p.evaluate(sel => { const r = __root(sel), hd = r.querySelector(".app-header,.zcb-app-header"), nv = r.querySelector(".app-nav,.zcb-app-nav"), fr = r.querySelector(".app-frame") || document.querySelector(sel), n = nv.getBoundingClientRect(); return { hd: hd.offsetHeight, nv: nv.offsetHeight, bottom: n.bottom <= innerHeight + .5, bg: getComputedStyle(hd).backgroundColor, frame: getComputedStyle(fr).backgroundColor, accent: getComputedStyle(nv.querySelector(".active,.zcb-active")).color, x: !!r.querySelector('[aria-label="닫기"]'), acts: hd.querySelectorAll("button:not(.char-pill):not(.theme-toggle-btn):not(.brand-name):not(.zcb-brand-btn)").length }; }, sel);
          ok(m.hd === 52 && m.nv === 56 && m.bottom, `${name} ${w}: bars ${m.hd}/${m.nv} ${m.bottom}`); ok(m.x && m.acts <= 2, `${name}: header buttons ${m.acts}, close ${m.x}`); (seen[name] ||= {})[mode] = [m.bg, m.frame, m.accent].join();
          const n = await p.evaluate(s => __root(s).querySelectorAll(".nav-btn,.zcb-nav-btn").length, sel);
          for (let i = 0; i < n; i++) { await p.evaluate(async ({ sel, i }) => { __root(sel).querySelectorAll(".nav-btn,.zcb-nav-btn")[i].click(); await __w(250); }, { sel, i }); await check(`${name}-${i} ${w} ${mode}`, sel, STEPS); }
          const gear = await p.evaluate(async s => { const g = __root(s).querySelector("#settings-open-btn,#open-settings"); g?.click(); await __w(450); return !!g; }, sel); if (gear) await check(`${name}-settings ${w} ${mode}`, sel, STEPS);
          await p.evaluate(async () => { document.querySelector(".zae-viewer").click(); await __w(60); if (!document.querySelector(".zae-viewer").hidden) addonEngineInst.onRoomChange(); await __w(60); });
        }
      }
    }
    // screens that only exist once there is content: a post, the write sheet, a diary, a tarot reading and a consultation
    const step = async (name, sel, f) => { await p.evaluate(f, sel); await p.waitForTimeout(900); await check(`${name} 390 ${mode}`, sel, STEPS); };
    await p.evaluate(async () => {
      const day = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), key = [...H.store.keys()].find(k => k.includes("app.room-A.official.love-it."));
      const v = { qa: [{ id: "q1", num: 1, date: day, question: "가상 질문이에요?", category: "일상", userAnswer: "가상 답", charAnswer: "가상 상대 답", revealed: true, comments: [{ who: "char", text: "가상 여백" }] }], diary: [{ id: "d1", type: "char", date: day, title: "가상 일기", body: "가상 본문", weather: "맑음", mood: "평온", comments: [] }] };
      await addonRawWrite("app.room-A.official.love-it." + encodeURIComponent("가상 A"), v); H.nextPreset = "official.community-reaction"; await H.open("official.community-reaction"); await __w(300);
    });
    await step("post", ".zcb-app", s => __root(s).querySelector(".zcb-post-row").click());
    await step("write", ".zcb-app", s => { __root(s).querySelector(".zcb-back-btn").click(); __root(s).querySelector(".zcb-fab-write").click(); });
    await p.evaluate(async () => { await H.open("official.love-it"); await __w(300); });
    for (const i of [0, 1, 2, 3]) { await p.evaluate(async i => { __root(".loveit-shell").querySelectorAll(".nav-btn")[i].click(); }, i); await step("love-data-" + i, ".loveit-shell", () => {}); }
    await p.evaluate(async () => { await H.open("official.couple-tarot"); await __w(300); });
    await step("tarot-reading", ".arcana-frame", s => __root(s).querySelector(".question-submit-btn").click());
    await step("tarot-room", ".arcana-frame", async s => { const r = __root(s); r.querySelectorAll(".nav-btn")[1].click(); await __w(200); r.querySelector(".reader-card-actions button").click(); });
    return { p, theme };
    };
    const [, { p, theme }] = await Promise.all([run("라이트", "light"), run("다크", "dark")]);
    for (const [n, x] of Object.entries(seen)) ok(x.light !== x.dark, n + " looks the same in both themes"); ok(new Set(Object.values(seen).map(x => x.light.split("rgb").pop())).size === 3, "each app has its own accent");
    // the tarot button changes the shared choice, and it is remembered
    const shared = await p.evaluate(async () => { await H.open("official.couple-tarot"); await __w(300); const h = document.getElementById("zlm-zerolab-host"), a = h.dataset.theme; __root(".arcana-frame").querySelector("#theme-toggle").click(); await __w(200); return [a, h.dataset.theme, (await readAddonManifest()).zerolab.theme]; });
    assert.deepEqual(shared, ["dark", "light", "light"], "tarot switch");
    await theme("자동"); await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(80); const auto = await p.evaluate(() => document.getElementById("zlm-zerolab-host").dataset.theme); ok(auto === "dark", "auto follows the device: " + auto); await p.emulateMedia({ colorScheme: "light" }); await theme("라이트");

    // love it: a large picture is reduced to 512px and kept as webp
    const pic = await p.evaluate(async () => {
      await H.open("official.love-it"); await __w(300); const r = __root(".loveit-shell"); r.querySelector("#open-settings").click(); await __w(200);
      const cv = document.createElement("canvas"); cv.width = 1600; cv.height = 1000; cv.getContext("2d").fillRect(0, 0, 900, 700); const blob = await new Promise(f => cv.toBlob(f, "image/png")), oc = HTMLInputElement.prototype.click; let inp; HTMLInputElement.prototype.click = function () { if (this.type === "file") inp = this; else oc.call(this); };
      r.querySelector("#input-char-img").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); HTMLInputElement.prototype.click = oc; const dt = new DataTransfer(); dt.items.add(new File([blob], "a.png", { type: "image/png" })); inp.files = dt.files; inp.onchange(); await __w(500);
      const src = r.innerHTML.match(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/)?.[0]; if (!src) return "no picture"; const im = new Image(); im.src = src; await im.decode(); return [src.slice(5, 15), im.width, im.height];
    });
    assert.deepEqual(pic, ["image/webp", 512, 320]);
    ok(!errors.length, "page errors " + errors);
    assert.deepEqual(problems, [], problems.length + " problems\n" + problems.join("\n"));
  } finally { await b.close(); }
  console.log("zero lab theme ok");
})().catch(e => { console.error(e); process.exit(1); });
