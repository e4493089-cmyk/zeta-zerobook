// Rooms with several characters: Love It! and ARCANA have a picker in the header, and each person's records stay apart.
// Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
const card = n => ({ type: "character", title: n, people: [n], text: "가상 성격" });
const room = names => ({ roomId: "room-A", roomName: "가상 테스트방", turns: names.flatMap((n, i) => Array.from({ length: names.length - i + 2 }, () => ({ user: "가자", ai: "@" + n + ": 좋아." }))), cards: [...names, "가상 나"].map(card), narrative: { text: "가상 인물들이 걷는다.", stale: false } });
(async () => {
  const b = await pw.chromium.launch();
  try {
    await Promise.all([320, 375, 1280].map(async width => {
      const p = await b.newPage({ viewport: { width, height: 800 } }), errors = []; p.on("pageerror", e => errors.push(String(e)));
      await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
      await p.evaluate(async r => { H.room = r; H.messages = [{ sender: { type: "USER" }, messageTime: 1, contents: [{ speakerName: "가상 나" }] }]; await H.boot(); await H.installAll(); }, room(["가상 가", "가상 나무꾼 아저씨", "가상 다"]));
      const open = async id => { await p.evaluate(id => H.open(id), id); await p.waitForTimeout(400); };
      const run = (f, a) => p.evaluate(([f, a]) => { const h = [...document.querySelector(".zae-viewer").querySelectorAll("*")].map(x => x.shadowRoot).find(Boolean); return Function("h", "a", "return " + f)(h, a); }, [f, a]);
      const click = async s => { await run("h.querySelector(a).click()", s); await p.waitForTimeout(250); };
      const cur = () => run("h.querySelector('.char-name').textContent"), openMenu = async () => { if (!await run("!!h.querySelector('.char-menu')")) await click(".char-pill"); };
      const items = async () => { await openMenu(); return run("[...h.querySelectorAll('.char-item')].map(b=>[b.querySelector('.char-item-name').textContent,b.querySelector('.char-meta').textContent,!!b.querySelector('.char-check')])"); };
      const pick = async n => { await openMenu(); await run("[...h.querySelectorAll('.char-item')].find(b=>b.querySelector('.char-item-name').textContent===a).click()", n); await p.waitForTimeout(500); };
      const add = async (n, how) => { await openMenu(); await click(".char-add"); await run("(h.querySelector('.char-input').value=a,1)", n); if (how === "Enter") await p.keyboard.press("Enter"); else await click(".char-ok"); await p.waitForTimeout(500); };
      const fits = () => run("(()=>{const e=h.querySelector('.app-header'),v=e.getBoundingClientRect(),flat=n=>[...n.children].flatMap(x=>x.matches('.brand-wrap,.brand-group,.header-right,.header-acts')?flat(x):[x]),k=flat(e).map(x=>x.getBoundingClientRect()).filter(r=>r.width);return k.every((r,i)=>r.right<=v.right+.5&&r.top>=v.top&&r.bottom<=v.bottom&&(!i||r.left>=k[i-1].right-.5))&&e.scrollWidth<=e.clientWidth})()");
      // The open menu is inside the app and nothing covers it.
      const menuSeen = async () => { await openMenu(); return run("(()=>{const m=h.querySelector('.char-menu'),r=m.getBoundingClientRect(),v=h.querySelector('.app-header').getBoundingClientRect();return [Math.round(r.width),r.left>=v.left&&r.right<=v.right,[[8,8],[r.width-8,r.height-8],[r.width/2,r.height/2]].every(([x,y])=>m.contains(h.elementFromPoint(r.left+x,r.top+y)))]})()"); };
      const ask = async q => { await run("h.querySelector('[data-tab=qna]').click()"); await click("#btn-ask"); await run("(h.querySelector('#ask-input').value=a,1)", q); await click("#ask-save"); };
      const question = () => run("(h.querySelector('[data-tab=qna]').click(),h.querySelector('.qna-question')?.textContent||'')"), shot = async n => { if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + n + width + ".png" }); };
      const dday = () => run("h.querySelector('#header-dday').textContent"), save = async f => { await click("#open-settings"); await run("(" + f + ",1)"); await click("#save-settings"); await p.waitForTimeout(300); };
      const A = "가상 가", B = "가상 나무꾼 아저씨", C = "가상 다";

      // Love It!
      await open("official.love-it"); assert.equal(await fits(), true); assert.equal(await cur(), A);
      assert.deepEqual(await items(), [[A, "D+1 · 기록 0건", true], [B, "기록 0건", false], [C, "기록 0건", false]], "the player is not a partner; the most frequent speaker is first");
      assert.deepEqual(await menuSeen(), [204, true, true]); await shot("love"); assert.match(await run("h.querySelector('.char-top').textContent"), /대화방 인물3명/);
      const font = await run("[getComputedStyle(h.querySelector('.char-pill')).fontFamily,getComputedStyle(h.querySelector('.char-item-name')).fontFamily,getComputedStyle(h.querySelector('.char-pill')).height]"); assert.match(font[0], /^"?ZLM Pretendard/); assert.match(font[1], /^"?ZLM Pretendard/); assert.equal(font[2], "29px");
      await p.keyboard.press("Escape"); assert.equal(await run("!!h.querySelector('.char-menu')"), false); assert.equal(await p.evaluate(() => document.querySelector(".zae-viewer").hidden), false, "Escape closes only the menu");
      await openMenu(); const spot = await run("(()=>{const r=h.querySelector('.app-body').getBoundingClientRect();return [r.right-6,r.bottom-6]})()"); await p.mouse.click(...spot); assert.equal(await run("!!h.querySelector('.char-menu')"), false, "a click outside closes it");

      await ask("가에게 묻는 질문"); await save("h.querySelector('#input-start-date').value='2020-01-01',h.querySelector('#input-user-name').value='가상 별명'"); const dA = await dday(); assert.match(dA, /^D\+\d{4}$/); assert.equal(await fits(), true);
      await pick(C); assert.equal(await cur(), C); assert.equal(await dday(), "D+1"); assert.equal(await run("h.querySelector('.nav-btn.active').dataset.tab"), "qna", "the open tab stays"); assert.equal(await question(), "", "another person's record is separate");
      await run("h.querySelector('[data-tab=home]').click()"); assert.match(await run("h.querySelector('.couple-names').textContent"), /가상 다 · 가상 별명/, "the player's own name comes along");
      await ask("다에게 묻는 질문"); await p.evaluate(() => { ANSWERS["official.love-it"] = { charAnswer: "가상 답", reply: "가상 메모" }; });
      const reply = "(h.querySelector('#qna-input').value='내 답',h.querySelector('#qna-input').dispatchEvent(new Event('input',{bubbles:true})),h.querySelector('#btn-submit-qna').click(),1)";
      await run(reply); await p.waitForTimeout(400); assert.match(await p.evaluate(() => H.system), /이번 상대는 가상 다 한 명/);
      await pick(A); assert.equal(await question(), "가에게 묻는 질문"); assert.equal(await dday(), dA);
      assert.deepEqual((await items()).map(x => [x[0], x[1].replace(/D\+\d{4}/, "D+N"), x[2]]).sort((a, b) => a[0] < b[0] ? -1 : 1), [[A, "D+N · 기록 1건", true], [B, "기록 0건", false], [C, "D+1 · 기록 1건", false]]);
      await pick(C); await open("official.love-it"); assert.equal(await cur(), C, "the choice is kept"); assert.equal(await question(), "다에게 묻는 질문");
      await ask("기다리는 질문"); await p.evaluate(() => H.setDelay(1200)); await run(reply); await p.waitForTimeout(150); await pick(A); assert.equal(await cur(), C, "no switching while an answer is being written"); await p.evaluate(() => H.setDelay(0)); await p.waitForTimeout(1300);
      await p.keyboard.press("Escape"); await add("  가상  라 ", "Enter"); assert.equal(await cur(), "가상 라"); assert.equal(await question(), ""); assert.ok((await items()).some(x => x[0] === "가상 라" && x[2])); await open("official.love-it"); assert.equal(await cur(), "가상 라");
      await add(A); assert.equal(await cur(), A); assert.equal(await question(), "가에게 묻는 질문", "an existing name opens its record"); assert.equal((await items()).filter(x => x[0] === A).length, 1);
      await openMenu(); await click(".char-add"); await click(".char-ok"); assert.equal(await cur(), A, "an empty name is refused"); await p.keyboard.press("Escape");
      await save("h.querySelector('#input-char-name').value='<b>가상</b> 새이름'"); assert.equal(await cur(), "<b>가상</b> 새이름"); assert.equal((await items()).filter(x => x[2]).length, 1); assert.equal(await run("!!h.querySelector('.char-menu b')"), false, "a name is plain text"); await p.keyboard.press("Escape");

      // ARCANA
      await open("official.couple-tarot"); assert.equal(await fits(), true); assert.deepEqual((await items()).map(x => x[0]), [A, B, C]); assert.match((await items())[0][1], /^썸 · 탐색 중 · 리딩 0건$/); assert.deepEqual(await menuSeen(), [204, true, true]); await shot("tarot"); assert.match(await run("h.querySelector('.char-top').textContent"), /리딩 대상 인물/);
      await p.keyboard.press("Escape"); assert.equal(await run("!!h.querySelector('.char-menu')"), false); assert.equal(await p.evaluate(() => document.querySelector(".zae-viewer").hidden), false, "Escape closes only the menu");
      const key = "app.room-A.official.couple-tarot.tarot", rec = async () => { const r = await p.evaluate(k => JSON.parse(JSON.stringify([...H.store].find(([x]) => x.includes(k))?.[1] || null)), key); return r?.value || r; };
      const setIn = (id, v) => run("(h.querySelector(a[0]).value=a[1],h.querySelector(a[0]).dispatchEvent(new Event('input',{bubbles:true})),1)", [id, v]);
      await click("#settings-open-btn"); await setIn("#set-relation", "가상 부부"); await click("#settings-close-btn"); await p.waitForTimeout(350);
      await pick(C); assert.equal(await cur(), C); let r = await rec(); assert.equal(r.settings.charName, C); assert.equal(r.settings.namedChar, true); assert.equal(r.settings.relation, "썸 · 탐색 중"); assert.match((await items())[0][1], /^가상 부부 · 리딩 0건$/, "the relation belongs to one person"); await p.keyboard.press("Escape");
      // Records of two people, plus one from before names were kept.
      await p.evaluate(([k, C]) => { for (const [x, v] of H.store) if (x.includes(k)) { const d = v.value || v; d.archive = [["r1", C, "다의 질문"], ["r2", "가상 가", "가의 질문"], ["r3", undefined, "예전 질문"]].map(([id, charName, question]) => ({ id, charName, question, summary: "가상 요약", date: "2026-01-01", spreadLabel: "1장 스프레드", cardBadge: "가상" })); } }, [key, C]);
      await open("official.couple-tarot"); assert.equal(await cur(), C); await click("[data-tab=archive]"); const kept = () => run("[...h.querySelectorAll('.archive-q')].map(x=>x.textContent)");
      assert.deepEqual(await kept(), ["다의 질문", "가의 질문", "예전 질문"]); await click("[data-arch-mine='1']"); assert.deepEqual(await kept(), ["다의 질문"]); assert.match(await run("h.querySelector('.archive-count').textContent"), /1건/); await shot("archive");
      await pick(A); assert.deepEqual(await kept(), ["가의 질문"]); assert.equal(await run("h.querySelector('#view-archive').textContent.includes('가상 가')"), true); await click("[data-arch-mine='']"); assert.equal((await kept()).length, 3);
      r = await rec(); assert.equal(r.settings.relation, "가상 부부"); assert.ok(r.sessionsBy[C]);
      // A new reading keeps who it was about, and the request names that person.
      await p.evaluate(() => { const c = { answer: "가상 답", mind: "가상 마음", dynamic: "가상 기류", advice: "가상 조언" }; ANSWERS["official.couple-tarot"] = { cards: [c] }; H.nextPreset = "official.couple-tarot"; H.connected = true; });
      await click("[data-tab=reading]"); await run("h.querySelector('.question-submit-btn').click()"); for (let n = 0; n < 40 && (await rec()).archive.length < 4; n++) await p.waitForTimeout(200);
      r = await rec(); assert.equal(r.archive.length, 4); assert.equal(r.archive[0].charName, A); assert.match(await p.evaluate(() => H.system), /이번 상대는 가상 가 한 명/);
      await add("가상 라"); assert.equal(await cur(), "가상 라"); r = await rec(); assert.deepEqual(r.people, ["가상 라"]); await open("official.couple-tarot"); assert.equal(await cur(), "가상 라"); assert.ok((await items()).some(x => x[0] === "가상 라" && x[2])); await p.keyboard.press("Escape");
      await click("#settings-open-btn"); await setIn("#set-char-name", "가상 별칭"); assert.equal(await cur(), "가상 별칭", "the label follows the settings"); await click("#settings-close-btn"); await pick(A); r = await rec(); assert.ok(r.sessionsBy["가상 별칭"], "kept under the name in use, not the one it opened with"); assert.ok((await items()).some(x => x[0] === "가상 별칭"), "a person who was picked once stays in the list"); await p.keyboard.press("Escape"); 

      assert.deepEqual(errors, []); await p.close();

      // One character: still there, so another can be added.
      const o = await b.newPage({ viewport: { width, height: 800 } }); await o.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
      const one = await o.evaluate(async r => { const w = ms => new Promise(r => setTimeout(r, ms)), out = []; H.room = r; await H.boot(); await H.installAll();
        for (const id of ["official.love-it", "official.couple-tarot"]) { await H.open(id); await w(400); const h = [...document.querySelector(".zae-viewer").querySelectorAll("*")].map(x => x.shadowRoot).find(Boolean); h.querySelector(".char-pill").click(); await w(200); out.push(h.querySelector(".char-name").textContent, h.querySelectorAll(".char-item").length, !!h.querySelector(".char-add")); }
        return out; }, { ...room([A]), cards: [card(A)] }); assert.deepEqual(one, [A, 1, true, A, 1, true]); await o.close();

      // A record kept under an older name stays the one that opens, and is listed once.
      const q = await b.newPage({ viewport: { width, height: 800 } }); await q.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
      const list = await q.evaluate(async ([one, many]) => {
        const sr = () => [...document.querySelector(".zae-viewer").querySelectorAll("*")].map(x => x.shadowRoot).find(Boolean), w = ms => new Promise(r => setTimeout(r, ms)), out = [];
        H.room = { ...one, turns: [], cards: [], participantNames: [] }; await H.boot(); await H.installAll(); await H.open("official.love-it"); await w(300); out.push(sr().querySelector(".char-name").textContent);
        sr().querySelector("[data-tab=qna]").click(); sr().querySelector("#btn-ask").click(); sr().querySelector("#ask-input").value = "예전 질문"; sr().querySelector("#ask-save").click(); await w(200);
        for (const [k, v] of H.store) { const d = v?.value || v; if (d?.profile && d.qa?.length) { d.profile.charName = "가상 다"; d.profile.namedChar = true; } }
        H.room = many; await H.open("official.love-it"); await w(300); out.push(sr().querySelector(".char-name").textContent); sr().querySelector(".char-pill").click(); await w(200);
        out.push([...sr().querySelectorAll(".char-item-name")].map(o => o.textContent).sort()); sr().querySelector("[data-tab=qna]").click(); out.push(sr().querySelector(".qna-question").textContent); return out;
      }, [room([A]), room([A, C])]);
      assert.deepEqual(list, ["가상 테스트방", C, [A, C], "예전 질문"]);
      // Bracketed lines inside an answer (text messages) and passers-by are not people (seen in a real room).
      const shown = await q.evaluate(async () => {
        const row = (i, who, body, lines = []) => { const text = [body, ...lines.map(x => "[" + x + "]")].join("\n"); return { id: "a" + i, role: "assistant", text, spoken: "[서술]\n바람이 분다.\n\n[" + who + "]\n" + text, hash: "h" + i }; };
        const people = (n, k) => Array.from({ length: k }, (_, i) => ({ type: "event", title: n + i, people: [n], text: "가상" }));
        H.room = { roomId: "room-A", roomName: "가상 문자방", participantNames: ["가상 가"], turns: [], cards: [...people("가상 조연", 3), ...people("가상 단역", 2), ...people("편의점 점원", 5), ...people("행인 1", 4)], narrative: { text: "", stale: false },
          archiveLedger: { rows: [...Array.from({ length: 4 }, (_, i) => row(i, "가상 가", "메시지를 보냈다.", ["사랑해", "너 어디야?"])), ...Array.from({ length: 3 }, (_, i) => row(10 + i, "가상 나무", "답했다.", ["사랑해"])), row(20, "지나가던 사람", "비켜요."), row(21, "가상 신입", "처음 뵙겠습니다.")] } };
        const look = async () => { await H.open("official.couple-tarot"); await new Promise(r => setTimeout(r, 300)); const h = [...document.querySelector(".zae-viewer").querySelectorAll("*")].map(x => x.shadowRoot).find(Boolean); h.querySelector(".char-pill").click(); await new Promise(r => setTimeout(r, 200));
        return [...h.querySelectorAll(".char-item-name")].map(x => x.textContent); };
        const short = await look(), rows = H.room.archiveLedger.rows; for (let i = 0; i < 40; i++) rows.push(row(30 + i, "가상 가", "걸었다.")); return [short, await look()];
      });
      assert.deepEqual(shown, [["가상 가", "가상 나무", "가상 신입", "가상 조연"], ["가상 가", "가상 나무", "가상 조연"]], "a short room lists whoever speaks, a long one leaves one-time speakers out"); await q.close();
    }));
    console.log("zero lab partner pick ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
