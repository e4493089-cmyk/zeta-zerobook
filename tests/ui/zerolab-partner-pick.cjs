// Rooms with several characters: Love It! and ARCANA have a picker in the header, and each person's record stays apart.
// Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
const card = n => ({ type: "character", title: n, people: [n], text: "가상 성격" });
const room = names => ({ roomId: "room-A", roomName: "가상 테스트방", turns: names.flatMap((n, i) => Array.from({ length: names.length - i }, () => ({ user: "가자", ai: "@" + n + ": 좋아." }))), cards: [...names, "가상 나"].map(card), narrative: { text: "가상 인물들이 걷는다.", stale: false } });
(async () => {
  const b = await pw.chromium.launch();
  try {
    for (const width of [320, 360, 1280]) {
      const p = await b.newPage({ viewport: { width, height: 800 } }), errors = []; p.on("pageerror", e => errors.push(String(e)));
      await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
      await p.evaluate(async r => { H.room = r; H.messages = [{ sender: { type: "USER" }, messageTime: 1, contents: [{ speakerName: "가상 나" }] }]; await H.boot(); await H.installAll(); }, room(["가상 가", "가상 나무꾼 아저씨", "가상 다"]));
      const open = async id => { await p.evaluate(id => H.open(id), id); await p.waitForTimeout(400); };
      const run = (f, a) => p.evaluate(([f, a]) => { const h = [...document.querySelector(".zae-viewer").querySelectorAll("*")].map(x => x.shadowRoot).find(Boolean); return Function("h", "a", "return " + f)(h, a); }, [f, a]);
      const names = () => run("[...h.querySelectorAll('.partner-pick option')].map(o=>o.textContent)"), cur = () => run("h.querySelector('.partner-pick').selectedOptions[0].textContent");
      const pick = async n => { await run("(()=>{const s=h.querySelector('.partner-pick');s.value=[...s.options].find(o=>o.textContent===a).value;s.dispatchEvent(new Event('change'))})()", n); await p.waitForTimeout(500); };
      const fits = () => run("(()=>{const e=h.querySelector('.app-header'),v=e.getBoundingClientRect(),k=[...e.children[1].children].map(x=>x.getBoundingClientRect()),t=e.children[0].getBoundingClientRect();return k.every((r,i)=>r.right<=v.right+.5&&r.left>=t.right-.5&&(!i||r.left>=k[i-1].right-.5))&&e.scrollWidth<=e.clientWidth})()");
      const click = async s => { await run("h.querySelector(a).click()", s); await p.waitForTimeout(250); };
      const ask = async q => { await run("(h.querySelector('[data-tab=qna]')||h.querySelector('[data-go-tab=qna]')).click()"); await click("#btn-ask"); await run("(h.querySelector('#ask-input').value=a,1)", q); await click("#ask-save"); };
      const question = () => run("(h.querySelector('[data-tab=qna]').click(),h.querySelector('.qna-question')?.textContent||'')");

      // Love It!
      await open("official.love-it");
      assert.deepEqual(await names(), ["가상 가", "가상 나무꾼 아저씨", "가상 다"], "the player is not a partner; the most frequent speaker is first"); assert.equal(await cur(), "가상 가"); assert.equal(await fits(), true);
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + "love" + width + ".png" });
      await ask("가에게 묻는 질문"); await pick("가상 다"); assert.equal(await cur(), "가상 다"); assert.equal(await question(), "", "another person's record is separate");
      await ask("다에게 묻는 질문"); 
      await p.evaluate(() => { ANSWERS["official.love-it"] = { charAnswer: "가상 답", reply: "가상 메모" }; });
      await run("(h.querySelector('#qna-input').value='내 답',h.querySelector('#qna-input').dispatchEvent(new Event('input',{bubbles:true})),1)"); await click("#btn-submit-qna"); await p.waitForTimeout(300);
      assert.match(await p.evaluate(() => H.system), /이번 상대는 가상 다 한 명/);
      await pick("가상 가"); assert.equal(await question(), "가에게 묻는 질문");
      await pick("가상 다"); await open("official.love-it"); assert.equal(await cur(), "가상 다", "the choice is kept"); assert.equal(await question(), "다에게 묻는 질문");
      // No switching while an answer is being written.
      await ask("기다리는 질문"); await p.evaluate(() => H.setDelay(1500)); await run("(h.querySelector('#qna-input').value='내 답',h.querySelector('#qna-input').dispatchEvent(new Event('input',{bubbles:true})),h.querySelector('#btn-submit-qna').click(),1)"); await p.waitForTimeout(200);
      await pick("가상 가"); assert.equal(await cur(), "가상 다"); await p.evaluate(() => H.setDelay(0)); await p.waitForTimeout(1500); assert.equal(await cur(), "가상 다");

      // ARCANA
      await open("official.couple-tarot"); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + "tarot" + width + ".png" });
      assert.deepEqual(await names(), ["가상 가", "가상 나무꾼 아저씨", "가상 다"]); assert.equal(await fits(), true, JSON.stringify(await run("[...h.querySelectorAll('.app-header,.app-header *')].filter(e=>!e.closest('svg')&&e.tagName!=='OPTION').map(e=>{const r=e.getBoundingClientRect();return [e.className,Math.round(r.left),Math.round(r.right)]})")));
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + "tarot" + width + ".png" });
      const key = "app.room-A.official.couple-tarot.tarot", rec = () => p.evaluate(async k => JSON.parse(JSON.stringify([...H.store].find(([x]) => x.includes(k))?.[1] || null)), key);
      await pick("가상 다"); assert.equal(await cur(), "가상 다"); let r = await rec(); r = r?.value || r; assert.equal(r.settings.charName, "가상 다"); assert.ok(r.sessionsBy["가상 가"]);
      await open("official.couple-tarot"); assert.equal(await cur(), "가상 다");

      // One character: no picker.
      await p.evaluate(r => { H.room = r; }, room(["가상 가"])); await open("official.couple-tarot"); assert.equal(await run("!!h.querySelector('.partner-pick')"), false, "one character needs no picker");
      assert.deepEqual(errors, []); await p.close();

      // A record kept under an older name stays the one that opens, and is listed once.
      const q = await b.newPage({ viewport: { width, height: 800 } }); await q.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
      const list = await q.evaluate(async ([one, many]) => {
        const sr = () => [...document.querySelector(".zae-viewer").querySelectorAll("*")].map(x => x.shadowRoot).find(Boolean), w = ms => new Promise(r => setTimeout(r, ms)), out = [];
        H.room = { ...one, turns: [], cards: [], participantNames: [] }; await H.boot(); await H.installAll(); await H.open("official.love-it"); await w(300); out.push(!!sr().querySelector(".partner-pick"));
        sr().querySelector("[data-tab=qna]").click(); sr().querySelector("#btn-ask").click(); sr().querySelector("#ask-input").value = "예전 질문"; sr().querySelector("#ask-save").click(); await w(200);
        for (const [k, v] of H.store) { const d = v?.value || v; if (d?.profile && d.qa?.length) { d.profile.charName = "가상 다"; d.profile.namedChar = true; } }
        H.room = many; await H.open("official.love-it"); await w(300); const s = sr().querySelector(".partner-pick"); sr().querySelector("[data-tab=qna]").click(); out.push(s.selectedOptions[0].textContent, [...s.options].map(o => o.textContent).sort(), sr().querySelector(".qna-question").textContent); return out;
      }, [room(["가상 가"]), room(["가상 가", "가상 다"])]);
      assert.deepEqual(list, [false, "가상 다", ["가상 가", "가상 나", "가상 다"], "예전 질문"]); await q.close();
    }
    console.log("zero lab partner pick ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
