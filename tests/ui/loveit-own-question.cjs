// Love It!: the user's own question is kept without a request, answered by the partner together with the user's reply.
// Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
(async () => {
  const b = await pw.chromium.launch();
  try {
    for (const width of [390, 1280]) {
      const p = await b.newPage({ viewport: { width, height: 844 } }), errors = []; p.on("pageerror", e => errors.push(String(e)));
      await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
      await p.evaluate(async () => { await H.boot(); await H.installAll(); await H.open("official.love-it"); }); await p.waitForTimeout(400);
      const run = (f, a) => p.evaluate(([f, a]) => { const h = document.querySelector(".loveit-shell>div").shadowRoot; return Function("h", "a", "return " + f)(h, a); }, [f, a]);
      const click = async s => { await run("h.querySelector(a).click()", s); await p.waitForTimeout(300); };
      const type = (s, v) => run("(h.querySelector(a[0]).value=a[1],h.querySelector(a[0]).dispatchEvent(new Event('input',{bubbles:true})),1)", [s, v]);
      await run("(h.querySelector('[data-tab=qna]')||h.querySelector('[data-go-tab=qna]'))?.click()"); await p.waitForTimeout(200);
      await click("#btn-ask"); await click("#ask-save"); assert.match(await run("h.querySelector('#app-toast').textContent"), /질문을 적어/, "an empty question is refused");
      await click("#ask-cancel"); assert.equal(await run("!!h.querySelector('#ask-input')"), false);
      await click("#btn-ask"); await type("#ask-input", "<b>가상</b> 바다에 가면 뭘 할래?"); await click("#ask-save");
      assert.equal(await run("h.querySelector('.qna-question').textContent"), "<b>가상</b> 바다에 가면 뭘 할래?", "shown as plain text"); assert.equal(await run("h.querySelector('.cat-badge').textContent"), "내 질문"); assert.equal(await run("!!h.querySelector('#ask-input')"), false);
      await click("#btn-ask"); await type("#ask-input", "<b>가상</b> 바다에 가면 뭘 할래?"); await click("#ask-save"); assert.match(await run("h.querySelector('#app-toast').textContent"), /같은 질문/); 
      const over = await run("(()=>{const r=h.querySelector('#ask-save').getBoundingClientRect(),v=h.host.getBoundingClientRect();return [r.left>=v.left,r.right<=v.right]})()"); assert.deepEqual(over, [true, true]);
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + width + ".png" });
      await click("#ask-cancel");
      await p.evaluate(() => { ANSWERS["official.love-it"] = { charAnswer: "조개를 주울래.", reply: "같이 가자는 말 같네." }; H.nextPreset = "official.love-it"; });
      await type("#qna-input", "파도를 볼 거야."); await click("#btn-submit-qna"); await p.waitForTimeout(500);
      assert.match(await run("h.querySelector('.answer-box').textContent"), /조개를 주울래/); assert.match(await run("h.querySelector('#view-qna').textContent"), /같이 가자는 말 같네/); 
      assert.deepEqual(errors, []); await p.close();
    }
    console.log("love it own question ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
