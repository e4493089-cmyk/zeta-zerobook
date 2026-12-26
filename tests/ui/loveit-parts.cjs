// Love It!: questions and diary are made together or apart, a missing half is asked for once more and never throws the other half
// away, and the user can reply under the partner's memo. Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
(async () => {
  const b = await pw.chromium.launch();
  try {
    for (const width of [390, 1280]) {
      const p = await b.newPage({ viewport: { width, height: 844 } }), errors = []; p.on("pageerror", e => errors.push(String(e)));
      await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
      const key = "app.room-A.official.love-it." + encodeURIComponent("가상 A"), q = (question, x) => ({ category: "일상", question, charAnswer: question + " 답", ...x });
      const old = [{ id: "q1", num: 1, date: "2026-12-24", category: "일상", question: "옛 질문", mode: "direct", userAnswer: "내 답", guessAnswer: "", charAnswer: "상대 답", marginReply: "첫 메모", revealed: true, comments: [], createdAt: 1 }];
      const oldDiary = [{ id: "d1", type: "char", title: "옛 일기", body: "등대에 간 날", date: "2026-12-24", comments: [], createdAt: 1 }];
      await p.evaluate(async () => { await H.boot(); await H.installAll(); });
      const open = async (diary = oldDiary) => { await p.evaluate(async ([key, qa, diary]) => { await addonRawWrite(key, { v: 1, profile: { userName: "가상 나", charName: "가상 A" }, qa, diary }); await H.open("official.love-it"); }, [key, old, diary]); await p.waitForTimeout(350); };
      const press = async (sel, replies, val) => { await p.evaluate(([sel, replies, val]) => { const h = document.querySelector(".loveit-shell>div").shadowRoot; if (replies) { ANSWERS["official.love-it"] = replies; H.nextPreset = "official.love-it"; H.asked = 0; } if (val != null) { const i = h.querySelector("#reply-input"); i.value = val; i.dispatchEvent(new Event("input", { bubbles: true })); } h.querySelector("#app-toast").classList.remove("show"); h.querySelector(sel).click(); }, [sel, replies, val]); await p.waitForTimeout(500); };
      const st = () => p.evaluate(async key => { const h = document.querySelector(".loveit-shell>div").shadowRoot, r = await addonRawRead(key), t = h.querySelector("#app-toast"); return { qa: r.qa.map(x => x.question), diary: r.diary.map(x => x.body), thread: r.qa.at(-1).thread, asked: H.asked, toast: t.classList.contains("show") ? t.textContent : "", notes: [...h.querySelectorAll("#view-qna .margin-note")].map(x => x.innerText.replace(/\s+/g, " ").trim()), system: H.system + H.user, wide: h.host.scrollWidth <= innerWidth }; }, key);
      const diary = { title: "새 일기", body: "언덕에 간 날" };
      // apart
      await open(); await press('[data-only="qna"]', [{ qa: [q("새 질문 하나")], charDiary: diary }]); let s = await st();
      assert.deepEqual([s.qa, s.diary, s.asked], [["새 질문 하나", "옛 질문"], ["등대에 간 날"], 1], "questions only: the diary is left alone"); assert.match(s.system, /옛 질문 \(이미 나온 질문이다/);
      // 1.11.49: the bare list of questions, or the whole answer inside a list
      for (const shape of [[q("새 질문 하나")], [{ qa: [q("새 질문 하나")] }]]) { await open(); await press('[data-only="qna"]', [shape]); s = await st(); assert.deepEqual([s.qa, s.asked], [["새 질문 하나", "옛 질문"], 1]); }
      await open(); await press('[data-only="diary"]', [{ qa: [q("새 질문 하나")], charDiary: diary }]); s = await st();
      assert.deepEqual([s.qa, s.diary, s.asked], [["옛 질문"], ["언덕에 간 날", "등대에 간 날"], 1], "diary only: no question is added");
      assert.ok(s.system.includes("등대에 간 날"), "earlier diaries are sent so that they are not repeated"); assert.match(s.system, /아직 쓰지 않은 순간/);
      // what has just happened is sent, also for a book that never touched the setting; a chosen range is kept
      const sends = async gen => { await p.evaluate(async ([key, qa, diary, gen]) => { H.room = { ...(await getState()).rooms["room-A"] }; H.room.turns = Array.from({ length: 30 }, (_, i) => ({ user: "가상 말 " + i + "번", ai: "@가상 A: " + "나".repeat(300) })); await addonRawWrite(key, { v: 1, profile: { userName: "가상 나", charName: "가상 A" }, gen, qa, diary }); await H.open("official.love-it"); }, [key, old, oldDiary, gen]); await p.waitForTimeout(350); await press('[data-only="diary"]', [{ qa: [], charDiary: diary }]); return (await st()).system; };
      s = await sends({ refScope: "narrative" }); assert.ok(s.includes("가상 말 29번") && !s.includes("가상 말 5번"), "the newest turns reach the AI"); assert.match(s, /지금 장면이 목록에 없으면 지금 장면을 쓰고/);
      s = await sends({ refScope: "narrative", scopeSet: true }); assert.ok(!s.includes("가상 말 29번"), "story and notes only, when chosen"); assert.ok(!s.includes("지금 장면이다"));
      // 1.11.32: what the partner does not know stays out, whatever range is chosen; what they know or hide is told as such
      const hidden = { id: "k1", type: "knowledge", title: "숨긴 반지", body: "서랍 밑에 있다", sourceRefs: ["t20"], updatedAt: 1 }, own = { id: "k2", type: "knowledge", title: "깨진 컵", body: "몰래 치웠다", sourceRefs: [], updatedAt: 1 };
      for (const refScope of ["all", "narrative", "recent"]) {
        await p.evaluate(async ([key, qa, diary, refScope, hidden, own]) => { H.known = [{ card: hidden, state: "unknown" }, { card: own, state: "hiding" }]; H.room = { ...(await getState()).rooms["room-A"], cards: [hidden, own, { id: "c", type: "event", title: "소풍", body: "언덕에 갔다. 반지는 서랍 밑에 있었다.", updatedAt: 1 }], narrative: { text: "둘은 걸었다. 반지는 서랍 밑에 있었다. 비가 왔다.", stale: false } };
          H.room.turns = Array.from({ length: 30 }, (_, i) => ({ turnId: "t" + i, ref: "t" + i, user: "가상 말 " + i + "번", ai: "@가상 A: 응." })); H.room.turns[28].ai = "@가상 B: 반지를 서랍 밑에 숨겼다. 바람이 분다.";
          await addonRawWrite(key, { v: 1, profile: { userName: "가상 나", charName: "가상 A" }, gen: { refScope, scopeSet: true }, qa, diary }); await H.open("official.love-it"); }, [key, old, oldDiary, refScope, hidden, own]); await p.waitForTimeout(350);
        await press('[data-only="diary"]', [{ qa: [], charDiary: diary }]); const sent = (await st()).system;
        assert.ok(!/반지|서랍|가상 말 20번/.test(sent), refScope + ": the secret is not sent"); assert.equal(sent.includes("알고 있으나 숨기는 중] 깨진 컵"), refScope !== "recent", "recent talk only means only that");
        assert.equal(sent.includes("바람이 분다"), refScope !== "narrative"); assert.equal(sent.includes("비가 왔다"), refScope !== "recent"); assert.equal(sent.includes("소풍"), refScope !== "recent");
      }
      await p.evaluate(() => { H.known = null; });
      // a missing half
      await open(); await press("#btn-generate-all", [{ qa: [q("가"), q("나")] }, { qa: [], charDiary: diary }]); s = await st();
      assert.deepEqual([s.qa.length, s.diary.length, s.asked], [3, 2, 2], "the diary is asked for once more, the questions stay");
      await open(); await press("#btn-generate-all", [{ qa: [q("가")] }, { qa: [] }]); s = await st();
      assert.deepEqual([s.qa.length, s.diary.length, s.asked], [2, 1, 2], "no diary at all: the questions are still saved"); assert.match(s.toast, /비밀 일기는 나오지 않아/);
      await open(); await press("#btn-generate-all", [{ qa: [q("옛 질문")], charDiary: "글만 온 일기" }, "fail"]); s = await st();
      assert.deepEqual([s.qa, s.diary[0], s.asked], [["옛 질문"], "글만 온 일기", 2], "a diary sent as plain text counts, and a failed second request loses nothing"); assert.match(s.toast, /새 문답은 나오지 않아/);
      await open(); await press('[data-only="qna"]', [{ qa: [q("옛 질문")] }, { qa: [q("옛 질문")] }]); s = await st();
      assert.deepEqual([s.qa.length, s.asked], [1, 2], "asked twice at most"); assert.ok(!s.system.includes("옛 질문") && s.system.includes("전에 없던 소재"), "1.11.33: nothing to copy the second time"); assert.match(s.toast, /이미 있던 질문만/);
      // 1.11.35: a diary about a scene that already has one is asked for once more, without the last turns; two different days stay
      const pier = { id: "d2", type: "char", title: "등대와 편지", body: "등대 계단 끝에서 낡은 편지를 주웠다. 봉투에는 젖은 우표가 붙어 있었고, 갈매기가 난간 위로 내려앉았다. 편지를 접어 외투 안쪽에 넣었다.", date: "2026-12-24", comments: [], createdAt: 1 };
      const pierAgain = { title: "편지 한 장", body: "낡은 편지를 주운 건 등대 계단이었다. 우표는 젖어 있었고 난간에는 갈매기가 앉아 있었다. 봉투를 외투 안쪽에 넣고 천천히 내려왔다." }, market = { title: "시장 구경", body: "좁은 골목 시장에서 귤을 한 봉지 샀다. 상인이 덤으로 군밤을 얹어 주었다. 종이봉투가 따뜻해서 손을 녹이며 걸었다." };
      const room30 = () => p.evaluate(async () => { H.room = { ...(await getState()).rooms["room-A"] }; H.room.turns = Array.from({ length: 30 }, (_, i) => ({ user: "가상 말 " + i + "번", ai: "@가상 A: 응." })); });
      await room30(); await open([pier]); await press('[data-only="diary"]', [{ qa: [], charDiary: market }]); s = await st(); assert.deepEqual([s.diary[0], s.asked], [market.body, 1]); assert.ok(s.system.includes("가상 말 29번") && !s.system.includes("지금 장면을 중심으로"), "nothing pulls it back to the written scene");
      await room30(); await open([pier]); await press('[data-only="diary"]', [{ qa: [], charDiary: pierAgain }, { qa: [], charDiary: market }]); s = await st(); assert.deepEqual([s.diary, s.asked], [[market.body, pier.body], 2]); assert.ok(s.system.includes("가상 말 23번") && !s.system.includes("가상 말 24번"), "the written scene is not sent again"); assert.match(s.system, /이미 쓴 장면이라 버렸다/);
      await room30(); await open([pier]); await press("#btn-generate-all", [{ qa: [q("새 질문 하나")], charDiary: pierAgain }, { qa: [], charDiary: pierAgain }]); s = await st(); assert.deepEqual([s.qa.length, s.diary.length, s.asked], [2, 2, 2], "no other scene: the answer is kept"); assert.match(s.toast, /비슷한 일기/);
      await room30(); await open([pier]); await press('[data-only="diary"]', [{ qa: [], charDiary: pierAgain }, "fail"]); s = await st(); assert.equal(s.diary.length, 2, "a failed second request loses nothing");
      await p.evaluate(() => { H.room = null; });
      // 1.11.34: the same question with other endings is a copy too; a question that only sounds alike is not
      await open(); await press('[data-only="qna"]', [{ qa: [q("옛 질문!"), q("우리가 같이 살면 가장 먼저 하고 싶은 일은?"), q("우리가 같이 살면 가장 먼저 하고 싶은 일은 뭐야?"), q("우리가 같이 여행 가면 가장 먼저 하고 싶은 일은?")] }]); s = await st();
      assert.deepEqual(s.qa, ["우리가 같이 살면 가장 먼저 하고 싶은 일은?", "우리가 같이 여행 가면 가장 먼저 하고 싶은 일은?", "옛 질문"]);
      // 1.11.34: small slips in the JSON (a comma too many, a real line break) no longer lose the answer
      await open(); await press('[data-only="diary"]', ['{"qa":[],"charDiary":{"title":"줄바꿈","body":"첫 줄\n둘째 줄",},}']); s = await st(); assert.deepEqual([s.diary[0], s.asked], ["첫 줄\n둘째 줄", 1]);
      // 1.11.52: with both answers written by the AI, each is told whose it is, and one text under both names is not taken
      const both = async replies => { await p.evaluate(async ([key, qa, diary]) => { await addonRawWrite(key, { v: 1, profile: { userName: "가상 나", charName: "가상 A" }, gen: { answerMode: "ai" }, qa, diary }); await H.open("official.love-it"); }, [key, old, oldDiary]); await p.waitForTimeout(350); await press('[data-only="qna"]', replies); return st(); };
      const same = q("서로의 첫인상은?", { charAnswer: "네가 먼저 웃어 줘서 마음이 놓였어.", userAnswer: "네가 먼저 웃어 줘서 마음이 놓였어!" }), apart = q("서로에게 고마웠던 날은?", { charAnswer: "네가 우산을 들고 온 날.", userAnswer: "네가 말없이 기다려 준 날." });
      s = await both([{ qa: [same, apart] }]); assert.deepEqual([s.qa, s.asked], [["서로에게 고마웠던 날은?", "옛 질문"], 1]);
      assert.match(s.system, /charAnswer는 가상 A가 쓴 답이다\. '나'는 가상 A, '너'는 가상 나/); assert.match(s.system, /userAnswer는 가상 나가 쓴 답이라 '나'는 가상 나, '너'는 가상 A/); assert.match(s.system, /한 사람이 상대에게 묻는 말/); assert.match(s.system, /짧고 편한 반말/);
      s = await both([{ qa: [same] }, { qa: [apart] }]); assert.deepEqual([s.qa, s.asked], [["서로에게 고마웠던 날은?", "옛 질문"], 2], "asked once more when nothing is left");
      // reply under the memo
      await open(); await p.evaluate(() => document.querySelector(".loveit-shell>div").shadowRoot.querySelector('[data-go-tab="qna"]').click()); await p.waitForTimeout(200);
      s = await st(); assert.deepEqual(s.notes, ["가상 A의 메모 첫 메모"]);
      await press("#btn-reply"); await press("#reply-save", null, " "); assert.match((await st()).toast, /댓글을 적어/);
      await press("#reply-save", [{ writer: "가상 A", reply: "그럼 내일은 같이 가자." }], "<b>나도</b> 갈래!"); s = await st();
      assert.deepEqual(s.notes, ["가상 A의 메모 첫 메모", "가상 나 <b>나도</b> 갈래!", "가상 A 그럼 내일은 같이 가자."]); assert.deepEqual(s.thread.map(x => [!!x.me, x.text]), [[true, "<b>나도</b> 갈래!"], [false, "그럼 내일은 같이 가자."]]);
      await press("#btn-reply"); await press("#reply-save", [{ writer: "가상 A", reply: "좋아, 여덟 시에 보자." }], "몇 시에?"); s = await st(); assert.equal(s.thread.length, 4); assert.ok(s.system.includes("그럼 내일은 같이 가자."), "earlier replies are sent along"); assert.ok(s.wide);
      await press("#btn-reply"); await press("#reply-save", [{ reply: "" }, { reply: "" }], "남아 있을 글"); s = await st(); assert.equal(s.thread.length, 4); assert.match(s.toast, /다시 눌러/);
      assert.equal(await p.evaluate(() => document.querySelector(".loveit-shell>div").shadowRoot.querySelector("#reply-input").value), "남아 있을 글", "what was typed stays");
      if (process.env.ZL_SHOTS) { await p.screenshot({ path: process.env.ZL_SHOTS + "/loveit-reply-" + width + ".png" }); await open(); await p.evaluate(() => { const x = document.querySelector(".loveit-shell>div").shadowRoot.querySelector('[data-only="qna"]'); x.scrollIntoView({ block: "center" }); }); await p.screenshot({ path: process.env.ZL_SHOTS + "/loveit-home-" + width + ".png" }); }
      // 1.11.34: no other partner while a question about this one is still open
      const pick = async () => p.evaluate(async () => { const h = document.querySelector(".loveit-shell>div").shadowRoot, w = ms => new Promise(r => setTimeout(r, ms)); h.querySelector(".char-pill").click(); await w(250); h.querySelector(".char-add").click(); h.querySelector(".char-input").value = "가상 C"; h.querySelector(".char-ok").click(); await w(500); return document.querySelector(".loveit-shell>div").shadowRoot.querySelector(".char-pill .char-name").textContent; });
      await open(); await press("#reset-generated"); await p.waitForTimeout(150); assert.equal(await pick(), "가상 A", "the question is still open");
      await open(); assert.equal(await pick(), "가상 C", "otherwise it changes");
      assert.deepEqual(errors, []); await p.close();
    }
    console.log("love it parts ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
