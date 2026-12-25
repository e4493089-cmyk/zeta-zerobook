// A result being made is kept when the player walks into another room, a full record list is noticed before the AI is asked,
// a module can be copied with its pictures, and a pasted code block installs. Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
(async () => {
  const b = await pw.chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 900, height: 840 } }), errors = []; p.on("pageerror", e => errors.push(String(e)));
    await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
    const out = await p.evaluate(async () => {
      const w = ms => new Promise(r => setTimeout(r, ms)), all = s => [...document.querySelectorAll(s)], keys = () => [...H.store.keys()].filter(k => /record\.room-/.test(k)).map(k => k.match(/record\.(room-.)/)[1]);
      const text = s => all(s).filter(e => e.offsetParent), press = t => { const e = text("button").findLast(x => x.textContent.trim().startsWith(t)); if (!e) throw Error("no button " + t); e.click(); };
      await H.boot(); await H.installAll();
      const base = { ...JSON.parse(ADDON_AI_GUIDE.match(/```json\n([\s\S]*?)\n```/)[1]), id: "user.note", name: "가상 쪽지", state: {}, references: [], targets: { modes: ["none"], default: "none" }, resources: { dot: { type: "svg", inline: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><circle cx='5' cy='5' r='4'/></svg>" } }, prompt: { system: "user.note", user: "쪽지", language: "ko" }, output: { mode: "json", schema: { line: { type: "text", max: 40 } } }, template: { main: "<p>{{output.line}}</p>", empty: "<p>없음</p>" }, styles: { css: "" }, actions: [{ id: "make", type: "generate", label: "만들기" }] };
      // Pasted as an AI hands it over: words, a code fence, words.
      await addonEngineInst.openModal(); await w(400);
      press("+ 가져오기"); await w(200);
      document.querySelector(".zae-sheet textarea").value = "모듈이에요.\n```json\n" + JSON.stringify(base) + "\n```\n설치해 보세요."; press("검증 후 설치"); await w(500);
      const r = { installed: H.store.has([...H.store.keys()].find(k => k.endsWith("preset.user.note"))) };
      ANSWERS["user.note"] = { line: "가상 결과" };
      const start = async () => { await H.open("user.note"); await w(200); all(".zae-viewer .zae-vdock .zae-btn").find(x => x.classList.contains("primary")).click(); await w(60); const go = text(".zae-sheet .zae-btn").find(x => x.textContent === "생성"); if (go) { go.click(); await w(40); } };
      H.setDelay(500); await start(); H.setRoom("room-B"); await w(900);
      r.moved = keys(); r.log = document.body.innerText.includes("앞 대화방에서 만들던 '가상 쪽지' 결과를 그 방에 저장했어요."); r.viewerB = document.querySelector(".zae-viewer").hidden;
      H.setRoom("room-A"); await H.open("user.note"); await w(200); r.shown = (document.querySelector(".zae-viewer .zae-iframe")?.srcdoc || "").includes("가상 결과");
      // Back before it is done: shown at once, and not called "the other room". Records or the room wiped on the way: nothing comes back.
      const wait = ms => { document.getElementById("zl-toast")?.remove(); H.setDelay(ms); };
      wait(700); await start(); H.setRoom("room-B"); await w(100); H.setRoom("room-A"); await H.open("user.note"); await w(1000);
      r.back = [keys().length, document.querySelectorAll(".zae-recbar option").length, document.getElementById("zl-toast")?.textContent];
      await deleteRoomAddonData("room-A"); await H.open("user.note"); wait(600); await start(); H.setRoom("room-B"); await deleteRoomAddonData("room-A"); await w(1000); r.wiped = [keys().length, [...H.store.keys()].filter(k => /room\.room-A/.test(k)).length];
      H.setRoom("room-A"); await start(); H.setRoom("room-B"); await w(50); await mutateAddon(null, async tx => { delete tx.manifest.presets["user.note"]; }); await w(900); r.gone = keys().length;
      await mutateAddon(null, async tx => { tx.manifest.presets["user.note"] = { bytes: 100 }; }); H.setRoom("room-A"); H.setDelay(0); await start(); await w(300);
      H.setDelay(500); r.again = keys().length;
      // Cancelling still throws the answer away.
      await start(); press("취소"); await w(800); r.cancelled = keys().length;
      // Full: told before anything is asked.
      const cfg = await addonRawRead("room.room-A"); cfg.records = Array.from({ length: ADDON_LIMITS.recordsPerPreset }, (_, i) => ({ ...cfg.records[0], createdAt: i })); await addonRawWrite("room.room-A", cfg);
      H.setDelay(0); const asked = H.asked; await start(); await w(300); r.askedWhenFull = H.asked - asked; r.told = document.body.innerText.includes("기록 한도");
      // Copy: with its picture; the built-in apps do not offer it.
      const manage = async id => { await addonEngineInst.openModal(); await w(400); const name = (await addonRawRead("preset." + id)).name; all("article.zae-item").find(a => a.querySelector("h4").textContent === name).querySelector(".zae-manage").click(); await w(300); return all(".zl-mrow-t").map(x => x.textContent); };
      r.official = await manage("official.love-it"); all(".zl-sub-x").at(-1).click(); await w(100);
      r.own = await manage("user.note"); press("사본 만들어 편집"); await w(500);
      const k = [...H.store.keys()].find(k => /preset\.user\.note-copy-\d+$/.test(k)); r.copy = k && await addonRawRead(k.slice(k.indexOf("preset."))); r.pic = r.copy && !!(await addonRawRead("resource." + r.copy.resources.dot.sha256))?.value;
      return r;
    });
    assert.equal(out.installed, true, "a fenced module installs");
    assert.deepEqual(out.moved, ["room-A"], "saved once, in the room it was made in"); assert.ok(out.log, "and says so"); assert.equal(out.viewerB, true); assert.ok(out.shown);
    assert.deepEqual(out.back, [2, 2, "생성 완료"], "shown on return"); assert.deepEqual(out.wiped, [0, 0], "deleted records stay deleted"); assert.equal(out.gone, 0, "nor for a module that was removed"); assert.equal(out.again, 1);
    assert.equal(out.cancelled, 1, "a cancelled answer is not kept");
    assert.equal(out.askedWhenFull, 0, "no paid request when it could not be saved"); assert.ok(out.told);
    assert.ok(!out.official.some(x => x.includes("fork")), out.official.join()); assert.ok(out.own.some(x => x.includes("fork")));
    assert.ok(out.copy && out.copy.forkedFrom.startsWith("user.note@"), "copied"); assert.equal(out.pic, true);
    // Arcana: a reading with only its answer is kept, and the parts that did not come are not drawn as empty boxes.
    const arc = await p.evaluate(async () => {
      const w = ms => new Promise(r => setTimeout(r, ms)), out = []; H.connected = true;
      for (const card of [{ answer: "가상 답변", mind: "가상 속마음", dynamic: "가상 기류", advice: "가상 조언" }, { answer: "가상 답변" }, { mind: "가상 속마음" }]) {
        ANSWERS["official.couple-tarot"] = { toJSON: () => ({ cards: Array(H.user.split("\"position\"").length - 1).fill(card) }) }; await H.open("official.couple-tarot"); await w(500);
        const root = document.querySelector(".arcana-frame").shadowRoot;
        root.querySelector("#question-form").requestSubmit(); await w(900);
        out.push([...root.querySelectorAll(".breakdown-label")].map(x => x.textContent));
      }
      return out;
    });
    assert.deepEqual(arc[0], ["질문 핵심 답변", "상대의 속마음", "현재 두 사람의 기류", "다가올 흐름 & 조언"]);
    assert.deepEqual(arc[1], ["질문 핵심 답변"]); assert.deepEqual(arc[2], [], "no answer at all is still refused");
    assert.deepEqual(errors, []); console.log("zero lab room move ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
