// Love it and Arcana name the character the player really talks to and the player's own persona, and records kept under an
// older partner name are still opened. Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
(async () => {
  const b = await pw.chromium.launch();
  try {
    const run = async ({ room, saved = {}, tarot = null, messages, keys }) => {
      const p = await b.newPage({ viewport: { width: 390, height: 844 } });
      await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
      const out = await p.evaluate(async ({ room, saved, tarot, messages, keys }) => {
        const w = ms => new Promise(r => setTimeout(r, ms)), pre = "app.room-A.official.love-it.", root = s => { const e = document.querySelector(s); return e.shadowRoot || [...e.querySelectorAll("*")].find(x => x.shadowRoot).shadowRoot; };
        await H.boot(); await H.installAll();
        H.room = { roomId: "room-A", turns: [], cards: [{ type: "character", title: "가람", people: ["가람", "나래", "다온"], text: "가상 인물" }], narrative: { text: "", stale: false }, ...room }; H.messages = messages;
        const profile = o => ({ userName: "나", charName: "가람", relation: "연인", startDate: "2026-12-01", dateMode: "real", ...o });
        for (const [n, v] of Object.entries(saved)) await addonRawWrite(pre + encodeURIComponent(n), { v: 1, qa: [], diary: [], ...v, profile: profile(v.profile) });
        if (keys) await addonRawWrite("room.room-A", { genre: "common", favorites: [], hidden: [], records: [], memoryApproved: false, appKeys: keys.map(n => pre + encodeURIComponent(n)) });
        if (tarot) await addonRawWrite("app.room-A.official.couple-tarot.tarot", { settings: tarot });
        const names = async () => { await H.open("official.love-it"); await w(400); return root(".loveit-shell").querySelector(".couple-names").textContent; };
        const first = await names(), r = root(".loveit-shell");
        r.querySelector("#settings-open-btn,#open-settings").click(); await w(300);
        const saveAs = async (c, u) => { r.getElementById("input-char-name").value = c; r.getElementById("input-user-name").value = u; r.getElementById("save-settings").click(); await w(300); };
        await saveAs("다온", "나"); const typed = await names();
        const stored = [...H.store.keys()].filter(k => k.includes(pre)).map(k => decodeURIComponent(k.slice(k.indexOf(pre) + pre.length))).sort();
        await H.open("official.couple-tarot"); await w(400);
        const t = root(".arcana-frame"); t.querySelector("#settings-open-btn,#open-settings").click(); await w(400);
        return { first, typed, stored, tarot: [t.querySelector("#set-char-name").value, t.querySelector("#set-user-name").value] };
      }, { room, saved, tarot, messages, keys });
      await p.close(); return out;
    };
    const rows = [{ role: "user", text: "안녕", spoken: "안녕" }, ...["나래", "다온", "나래"].map(n => ({ role: "assistant", text: "가상", spoken: "[서술]\n가상 장면\n\n[" + n + "]\n가상 대사" }))];
    const messages = [{ sender: { type: "USER" }, messageTime: "2026-12-01T00:00:00Z", contents: [{ position: "RIGHT", speakerName: "옛이름" }] }, { sender: { type: "USER" }, messageTime: "2026-12-02T00:00:00Z", contents: [{ position: "RIGHT", speakerName: "라온" }] }, { sender: { type: "BOT" }, messageTime: "2026-12-03T00:00:00Z", contents: [{ position: "LEFT", speakerName: "나래" }] }];
    const qa = [{ id: "q1", num: 1, question: "가상 질문", comments: [] }];
    const [talk, plot, old, kept, lost, none, other, mine] = await Promise.all([
      run({ room: { archiveLedger: { rows } }, messages }),
      run({ room: { archiveLedger: { rows }, participantNames: ["다온"] }, messages }),
      run({ room: { archiveLedger: { rows } }, messages, saved: { 가람: {} } }),
      run({ room: { archiveLedger: { rows } }, messages, saved: { 가람: { qa } } }),
      run({ room: { archiveLedger: { rows } }, messages, saved: { 사라짐: { qa, profile: { charName: "사라짐" } } }, keys: ["사라짐"] }),
      run({ room: {}, messages: [] }),
      run({ room: { archiveLedger: { rows } }, messages, tarot: { charName: "상대", userName: "나", namedChar: false } }),
      run({ room: { archiveLedger: { rows } }, messages, tarot: { charName: "상대", userName: "나", namedChar: true, namedUser: true } })]);
    assert.equal(talk.first, "나래 · 라온", "most lines, and the newest persona name"); assert.deepEqual(talk.tarot, ["나래", "라온"]);
    assert.equal(talk.typed, "다온 · 나", "typed names stay, even the word 나");
    assert.equal(plot.first, "다온 · 라온", "a registered character comes first");
    assert.equal(old.first, "나래 · 라온", "an empty record with the old default name is corrected"); assert.deepEqual(old.stored, ["가람"], "and stays where it is");
    assert.equal(kept.first, "가람 · 라온", "a record that has something in it keeps its partner");
    assert.equal(lost.first, "사라짐 · 라온", "records under a name no longer listed are found"); assert.deepEqual(lost.stored, ["사라짐"]);
    assert.equal(none.first, "가람 · 나", "nothing known: as before");
    assert.deepEqual(other.tarot, ["나래", "라온"], "Arcana opened before there was anyone: the placeholder is replaced"); assert.deepEqual(mine.tarot, ["상대", "나"], "unless it was typed");
    console.log("zero lab names ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
