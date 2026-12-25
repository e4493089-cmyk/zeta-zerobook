// Love It!: the partner's memo under an answer reacts to it. A memo that repeats what was said, or is signed by the user, is
// asked for once more and then left out. Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
(async () => {
  const b = await pw.chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }), errors = []; p.on("pageerror", e => errors.push(String(e)));
    await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
    const key = "app.room-A.official.love-it." + encodeURIComponent("가상 A");
    const answer = async (said, own, replies) => {
      const before = await p.evaluate(async ({ key, own, first }) => {
        if (first) { await H.boot(); await H.installAll(); }
        await addonRawWrite(key, { v: 1, profile: { userName: "가상 나", charName: "가상 A" }, qa: [{ id: "q1", num: 1, date: "2026-12-24", category: "일상", question: "가상 질문", mode: "direct", userAnswer: "", guessAnswer: "", charAnswer: own, revealed: false, comments: [], createdAt: 1 }], diary: [] });
        await H.open("official.love-it"); await new Promise(r => setTimeout(r, 400)); return H.asked || 0;
      }, { key, own, first: !answer.ran }); answer.ran = true;
      return p.evaluate(async ({ key, said, replies, before }) => {
        ANSWERS["official.love-it"] = replies; H.nextPreset = "official.love-it";
        const h = document.querySelector(".loveit-shell>div").shadowRoot, i = h.querySelector("#qna-input"); i.value = said; i.dispatchEvent(new Event("input", { bubbles: true }));
        h.querySelector("#btn-submit-qna").click(); await new Promise(r => setTimeout(r, 700));
        const q = (await addonRawRead(key)).qa[0], n = h.querySelector(".margin-note"), t = h.querySelector("#app-toast");
        return { memo: q.marginReply, said: q.userAnswer, asked: H.asked - before, shown: !!n && n.style.display !== "none", toast: t.classList.contains("show") ? t.textContent : "" };
      }, { key, said, replies, before });
    };
    const good = { writer: "가상 A", reply: "그렇게 좋아할 줄은 몰랐네. 다음엔 미리 말해." };
    let r = await answer("응!!! 이라고 해.", "우연히 겹친 거지.", [good]);
    assert.deepEqual([r.memo, r.asked, r.shown], [good.reply, 1, true], "a proper memo costs one request");
    r = await answer("응!!! 이라고 해.", "우연히 겹친 거지.", [{ writer: "가상 A", reply: "응!!! 이라고 해.." }, good]);
    assert.deepEqual([r.memo, r.asked], [good.reply, 2], "the user's words repeated");
    r = await answer("응, 조금 했어.", "바다 보느라 정신없었어.", [{ writer: "가상 A", reply: "바다 보느라 정신없었어.. 응, 조금 했어." }, good]);
    assert.deepEqual([r.memo, r.asked], [good.reply, 2], "both answers glued together");
    r = await answer("확인할 거야!", "그냥 두기로 했어.", [{ writer: "가상 나", reply: "내가 주말에 직접 볼 테니까 각오해." }, good]);
    assert.deepEqual([r.memo, r.asked], [good.reply, 2], "signed by the user");
    r = await answer("확인할 거야!", "그냥 두기로 했어.", [{ reply: "확인할 거야" }, { reply: "확인할 거야!!" }]);
    assert.deepEqual([r.memo, r.asked, r.shown, r.said], ["", 2, false, "확인할 거야!"], "asked twice at most, and the answer is kept"); assert.match(r.toast, /답변은 저장했어요/);
    assert.deepEqual(errors, []); console.log("love it memo ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
