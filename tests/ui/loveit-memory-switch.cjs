// Love It!: the "본편에 기억시키기" switch turns on for an unanswered question, is saved once it is answered, and notices show
// inside the app. Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
(async () => {
  const b = await pw.chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }), errors = []; p.on("pageerror", e => errors.push(String(e)));
    await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
    const q = (n, x) => ({ id: "q" + n, num: n, date: "2026-12-24", category: "일상", question: "가상 질문 " + n, mode: "direct", userAnswer: "", guessAnswer: "", charAnswer: "상대 답 " + n, revealed: false, comments: [], createdAt: n, ...x });
    await p.evaluate(async qa => {
      await H.boot(); await H.installAll();
      await addonRawWrite("app.room-A.official.love-it." + encodeURIComponent("가상 A"), { v: 1, qa, diary: [{ id: "d1", type: "char", title: "가상 일기", body: "본문", date: "2026-12-24", comments: [], createdAt: 1 }] });
      await H.open("official.love-it");
    }, [q(1, { mode: "guess" }), q(2, { userAnswer: "내 답", revealed: true }), q(3)]);
    await p.waitForTimeout(400);
    const click = async s => { await p.evaluate(s => document.querySelector(".loveit-shell>div").shadowRoot.querySelector(s).click(), s); await p.waitForTimeout(300); };
    const st = () => p.evaluate(async () => {
      const h = document.querySelector(".loveit-shell>div").shadowRoot, t = h.querySelector("#app-toast"), m = await addonRawRead("memory.room-A");
      return { q: h.querySelector("#qna-mem-toggle").getAttribute("aria-checked"), d: h.querySelector("#diary-mem-toggle").getAttribute("aria-checked"), toast: t.classList.contains("show") ? t.textContent : "", hidden: H.log.filter(l => /답변|기억/.test(l)), mem: (m?.items || []).map(i => i.loveId + ":" + i.text), wait: (await addonRawRead("app.room-A.official.love-it." + encodeURIComponent("가상 A"))).qa.map(x => !!x.memWait) };
    });
    await click("#qna-mem-toggle"); let s = await st();
    assert.equal(s.q, "true", "turns on before answering"); assert.match(s.toast, /답변을 남기면/, "said inside the app"); assert.deepEqual([s.mem, s.hidden, s.wait], [[], [], [true, false, false]], "nothing is saved yet, and the choice is kept");
    await click("#qna-mem-toggle"); s = await st(); assert.deepEqual([s.q, s.wait[0]], ["false", false], "and off again");
    await click("#qna-mem-toggle");
    await p.evaluate(() => { const h = document.querySelector(".loveit-shell>div").shadowRoot, i = h.querySelector("#qna-input"); i.value = "나의 추측"; i.dispatchEvent(new Event("input", { bubbles: true })); });
    await click("#btn-submit-qna"); s = await st();
    assert.equal(s.q, "true"); assert.equal(s.mem.length, 1); assert.match(s.mem[0], /^q1:가상 질문 1\n.*나의 추측\n.*상대 답 1/); assert.deepEqual(s.wait, [false, false, false]);
    await click("#qna-next"); s = await st(); assert.equal(s.q, "false"); await click("#qna-mem-toggle"); s = await st(); assert.equal(s.q, "true"); assert.equal(s.mem.length, 2);
    await click("#qna-mem-toggle"); s = await st(); assert.equal(s.q, "false"); assert.equal(s.mem.length, 1);
    await click("#diary-mem-toggle"); s = await st(); assert.equal(s.d, "true"); assert.equal(s.mem.length, 2);
    // The answer that needs the AI's reply takes the same path.
    await click("#qna-next"); await click("#qna-mem-toggle"); assert.equal((await st()).wait[2], true);
    await p.evaluate(() => { ANSWERS["official.love-it"] = { reply: "가상 메모" }; H.nextPreset = "official.love-it"; const i = document.querySelector(".loveit-shell>div").shadowRoot.querySelector("#qna-input"); i.value = "셋째 답"; i.dispatchEvent(new Event("input", { bubbles: true })); });
    await click("#btn-submit-qna"); await p.waitForTimeout(500); s = await st(); assert.equal(s.mem.length, 3); assert.ok(s.mem.some(m => /^q3:/.test(m) && m.includes("셋째 답"))); assert.equal(s.wait[2], false);
    // Saving the memory fails after the answer was kept: the answer shows, the switch is off and says so, and it can be tried again (1.10.107).
    await p.evaluate(async () => {
      const k = "app.room-A.official.love-it." + encodeURIComponent("가상 A"), d = await addonRawRead(k); d.qa.push({ ...d.qa[2], id: "q4", num: 4, question: "가상 질문 4", userAnswer: "", marginReply: "", revealed: false, memWait: true }); await addonRawWrite(k, d);
      await H.open("official.love-it");
    }); await p.waitForTimeout(400);
    for (let i = 0; i < 3; i++) await click("#qna-next");
    await p.evaluate(() => { const real = store.set.bind(store); store.set = (k, v) => { if (String(k).includes("memory.room-A")) throw Error("가상 저장 실패"); return real(k, v); }; window.__fix = () => { delete store.set; }; const i = document.querySelector(".loveit-shell>div").shadowRoot.querySelector("#qna-input"); i.value = "넷째 답"; i.dispatchEvent(new Event("input", { bubbles: true })); });
    await click("#btn-submit-qna"); await p.waitForTimeout(500); s = await st();
    assert.deepEqual([s.q, s.wait[3], s.mem.length], ["false", false, 3]); assert.match(s.toast, /다시 켜 주세요/); assert.equal(await p.evaluate(() => !!document.querySelector(".loveit-shell>div").shadowRoot.querySelector("#btn-submit-qna")), false, "the answer itself is kept");
    await p.evaluate(() => __fix()); await click("#qna-mem-toggle"); s = await st(); assert.deepEqual([s.q, s.mem.length], ["true", 4]); await click("#qna-mem-toggle"); assert.equal((await st()).q, "false", "and nothing keeps it on");
    assert.equal(await p.evaluate(async () => (await getApprovedAddonMemories("room-A")).length), 0, "nothing reaches the main story while that is off");
    assert.deepEqual(errors, []); console.log("love it memory switch ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
