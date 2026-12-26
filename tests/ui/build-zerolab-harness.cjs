#!/usr/bin/env node
// Builds tests/ui/out/zerolab.html: the real Zero Lab engine block and shared error toast
// from zerobook-beta.user.js, the repo's catalog/presets/resources served through a mock
// `request` (so install runs the real SHA-256 checks), and fictional AI answers.
// Open the page in a browser to render the engine at any width. No network, no Zeta.
"use strict";
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..", "..");
const src = fs.readFileSync(path.join(root, "zerobook-beta.user.js"), "utf8").replace(/\r\n/g, "\n");
const pick = (re, what) => { const m = src.match(re); if (!m) throw Error("missing " + what); return m[0]; };
function extract(start) {
  const i = src.indexOf(start);
  if (i < 0) throw Error("missing " + start);
  let depth = 0, j = src.indexOf("{", src.indexOf(")", i));
  for (; j < src.length; j++) { if (src[j] === "{") depth++; else if (src[j] === "}" && --depth === 0) break; }
  return src.slice(i, j + 1);
}
const engine = pick(/\/\/ ZEROBOOK_ADDON_ENGINE_BEGIN[\s\S]*?\/\/ ZEROBOOK_ADDON_ENGINE_END/, "engine block");
const notifyCss = src.split("\n").filter(l => (/#zlm-notify|@keyframes zbn-in/.test(l) || /^\s*\.zlm-(field|check)\b/.test(l)) && !/selector|excluded/i.test(l) && !l.includes("STUDIO_UI_SELECTOR")).join("\n");
// The engine block reads this core constant (it sits outside the block in the real script).
const sharedGuide = require("../addon-dependencies.cjs")(src);
const notifyJs = ["function diagReason(", "function zbNoticeFeature(", "function zbRedact(", "function zbNotify(", "function zlToast("].map(extract).join("\n");

// Serve every file the catalog points at, keyed by repo-relative path.
const files = {};
const cat = JSON.parse(fs.readFileSync(path.join(root, "addons/catalog.json"), "utf8"));
const add = rel => { const p = path.join(root, rel); if (fs.existsSync(p)) files[rel] = fs.readFileSync(p, "utf8"); };
add("addons/catalog.json");
for (const e of cat.presets) { add(e.file); for (const r of Object.values(e.resources || {})) add(r.file); }
for (const ic of Object.values(cat.icons || {})) add(ic.file || ic);

// Fictional AI answers per preset (shape of each output schema).
const answers = {
  "official.community-reaction": { board: "밤독자 익명판", posts: [
    { cat: "화제", title: "오늘 화 바닷가 씬 미친 거 아니냐 진짜 숨 멎을 뻔", preview: "물병 건네다 손 스쳤을 때 분위기 확 바뀌는 거 나만 소리 질렀냐", nick: "익명", time: "2분 전", views: 1842, likes: "1.4k", body: "아니 작가님 진짜 사람 심장 가지고 장난하시나 오늘 최신화 보다가 이불 발로 차서 벽 뚫을 뻔했잖아. 바닷가에서 둘이 말없이 걷다가 물병 건네는데 그 손끝 스치는 묘사가 왜 이렇게 야하고 텐션 미쳤냐고. 평소에 무뚝뚝하던 애가 자기 집업 벗어주면서 시선 피하는 거 진짜 유죄 아니냐. 이 정도면 다음 화에 당장 키스신 안 나오면 폭동 일어난다.", comments: [
      { text: "나도 그 장면에서 폰 집어던지고 베개에 얼굴 파묻음 진짜 텐션 미쳤어", best: true },
      { text: "집업 벗어줄 때 목덜미 묘사 읽고 정신 혼미해짐 작가님 배운 분", best: true },
      { text: "댓글2에 격공ㅋㅋㅋ 평소엔 철벽 치면서 몸이 먼저 반응하는 거 개맛도리" },
      { text: "다음 화 예고도 없이 여기서 끊는 건 진짜 살인미수야" }
    ] },
    { cat: "주접", title: "가상 A 오늘 대사 톤 왜 이렇게 사람 미치게 만드냐", preview: "짧게 툭 던지는 말투인데 거기에 걱정 다 묻어나는 거 진짜 반칙임", nick: "익명", time: "6분 전", views: "940", likes: 218, body: "솔직히 오늘 화에서 제일 치인 건 '물 마셔' 딱 세 글자였다. 길게 말하지도 않고 툭 건네는데 눈빛은 이미 다 녹아내린 상태잖아. 평소엔 그렇게 선 긋는 척하더니 막상 상대방 숨 차니까 제일 먼저 알아채고 챙기는 거 봐. 이런 츤데레 과보호 남주에 약한 나 같은 독자는 오늘도 밤새 정주행한다.", comments: [
      { text: "세 글자에 서사 백 줄이 들어있음 진짜 미친 캐해석", best: true },
      { text: "그 말투로 밤에 단둘이 있으면 어떤 분위기일지 상상하다 기절함" },
      { text: "작가님 제발 이 텐션 그대로 외전까지 뽑아주세요" },
      { text: "오늘 화만 벌써 다섯 번째 재탕 중인데 매번 심장 터질 것 같음" }
    ] },
    { cat: "추리", title: "집업 떡밥 1화부터 다시 정리해 봤는데 이거 빼박임", preview: "집업 나올 때마다 둘 거리감이 한 단계씩 줄어드는 연출 눈치챈 사람?", nick: "익명", time: "11분 전", views: "765", likes: 164, body: "방금 1화부터 최신화까지 싹 훑어봤는데 집업이 지금까지 딱 세 번 등장했거든? 첫 번째는 비 오는 날 그냥 던져줬고, 두 번째는 어깨에 걸쳐만 줬고, 오늘 세 번째는 직접 지퍼까지 올려주려고 손 뻗다가 멈췄음. 이거 완전히 경계선 무너지는 단계별 장치잖아. 다음 번엔 진짜로 안아줄 차례임에 내 통장을 건다.", comments: [
      { text: "헐 미쳤다 소름 돋았어 진짜 세 번 다 연출이 다르네", best: true },
      { text: "지퍼에서 손 멈춘 거 나만 본 게 아니었구나 떡밥 회수 미쳤음" },
      { text: "분석력 뭐야 당장 1화 다시 보러 간다" },
      { text: "통장 걸 만하다 다음 화 무조건 대형 사고 난다" }
    ] },
    { cat: "후기", title: "솔직히 초반엔 좀 답답했는데 오늘 화로 싹 용서됨", preview: "감정선 쌓아 올린 보람이 오늘 밤 바닷가에서 한 번에 터졌네", nick: "익명", time: "18분 전", views: "612", likes: 97, body: "사실 지난주까지만 해도 둘이 너무 빙빙 도는 것 같아서 속 터졌거든. 근데 오늘 화 읽고 나니까 왜 그렇게 천천히 쌓았는지 단번에 납득됨. 억지로 이벤트 넣은 게 아니라 말투랑 시선 변화만으로 이렇게 아슬아슬한 공기 만드는 게 진짜 필력이다. 이제 슬슬 본격적으로 터질 때 된 듯.", comments: [
      { text: "맞아 빌드업이 탄탄하니까 스치기만 해도 도파민이 폭발함", best: true },
      { text: "지난주에 하차할 뻔했는데 버틴 나 자신 칭찬한다" },
      { text: "이제 둘이 솔직해지기만 하면 진짜 레전드 찍을 듯" },
      { text: "느린 호흡 좋아하는 사람한테는 오늘 화가 완전 명작이었음" }
    ] },
    { cat: "화제", title: "다음 화 노을 보러 가자던 약속 이거 무조건 고백각이지?", preview: "분위기 다 잡아놓고 노을 핑계로 또 단둘이 만나자는 거 봐라", nick: "익명", time: "24분 전", views: "1105", likes: 189, body: "마지막 줄에 '다음엔 노을 보러 오자'고 던진 거 그냥 넘어갈 대사가 아니잖아. 낮도 아니고 굳이 노을 질 때 다시 오자고 한 건 시선 피하지 않고 제대로 말하겠다는 선전포고임. 오늘 화에서 이미 반쯤 넘어왔는데 다음 화에 노을 아래서 무슨 말 하려고 저러냐 진짜 일주일 어떻게 기다려.", comments: [
      { text: "노을 아래서 키스 안 하면 작가님 집 앞에 돗자리 깔고 시위함", best: true },
      { text: "약속 잡을 때 목소리 살짝 낮아졌을 거 생각하니까 미치겠다" },
      { text: "일주일이 1년 같음 연재 주기 하루로 줄여줘요" },
      { text: "이미 마음 다 들켰는데 둘만 모르는 척하는 게 제일 웃김ㅋㅋㅋ" }
    ] }
  ] },
  "official.love-it": { qa: [
    { category: "일상", question: "아무 계획 없는 하루가 생기면 가장 먼저 하고 싶은 일은 무엇인가요?", charAnswer: "늦잠 자고 일어나서 창문을 열어 두고 느긋하게 따뜻한 국물부터 먹고 싶어." },
    { category: "연애·감정", question: "요즘 잠들기 전에 가장 먼저 떠오르는 장면은 어떤 모습인가요?", charAnswer: "현관 불빛 아래서 신발 끈을 풀다가 잠깐 멈춰 서 있는 모습." },
    { category: "추억·과거", question: "무심코 들은 말 중 오래 남아 있는 한마디가 있나요?", charAnswer: "천천히 해도 돼, 라는 말. 별뜻 없었는데도 숨이 트였어." }
  ], charDiary: { title: "겨울 공기가 차가웠던 저녁", body: "오늘따라 말수가 줄어든 것 같아서 괜히 신경이 쓰였다. 무슨 일 있냐고 묻는 대신 따뜻한 차를 한 잔 더 내밀었다." } },
  "official.couple-tarot": { headline: "서로를 비추는 거울 같은 흐름", readings: [
    { position: "과거", card: "컵 2", orientation: "정방향", meaning: "가볍게 시작한 대화가 서로의 마음을 열었어요." },
    { position: "현재", card: "달", orientation: "역방향", meaning: "숨겨 둔 불안이 조금씩 풀리는 시기예요." },
    { position: "미래", card: "별", orientation: "정방향", meaning: "솔직함이 관계를 더 밝게 만들어요." }], advice: "작은 말 한마디를 미루지 마세요." },
};

const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Zero Lab harness</title><style>html,body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif;background:#E9EEF2;min-height:100vh}
#zlm-addon-engine{max-width:560px;margin:16px auto;padding:14px;background:#fff;border-radius:12px}</style></head><body>
<div id="zlm-overlay" hidden></div><div id="zlm-addon-engine"></div>
<script>
"use strict";
// Preview pages are not a secure context, so crypto.subtle may be missing. A plain
// SHA-256 keeps the real install-time hash checks running in the harness.
if(!globalThis.crypto?.subtle){
  const K=[1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298];
  const sha=bytes=>{let h=[1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225];const l=bytes.length,n=((l+9+63)>>6)<<6,m=new Uint8Array(n);m.set(bytes);m[l]=128;const dv=new DataView(m.buffer);dv.setUint32(n-4,l*8);dv.setUint32(n-8,Math.floor(l/536870912));const w=new Uint32Array(64);
    for(let o=0;o<n;o+=64){for(let i=0;i<16;i++)w[i]=dv.getUint32(o+i*4);for(let i=16;i<64;i++){const a=w[i-15],b=w[i-2];w[i]=(((a>>>7|a<<25)^(a>>>18|a<<14)^(a>>>3))+w[i-7]+((b>>>17|b<<15)^(b>>>19|b<<13)^(b>>>10))+w[i-16])>>>0;}
      let [A,B,C,D,E,F,G,Hh]=h;for(let i=0;i<64;i++){const t1=(Hh+((E>>>6|E<<26)^(E>>>11|E<<21)^(E>>>25|E<<7))+((E&F)^(~E&G))+K[i]+w[i])>>>0,t2=((((A>>>2|A<<30)^(A>>>13|A<<19)^(A>>>22|A<<10))+((A&B)^(A&C)^(B&C)))>>>0);Hh=G;G=F;F=E;E=(D+t1)>>>0;D=C;C=B;B=A;A=(t1+t2)>>>0;}
      h=h.map((x,i)=>(x+[A,B,C,D,E,F,G,Hh][i])>>>0);}
    const out=new Uint8Array(32);const ov=new DataView(out.buffer);h.forEach((x,i)=>ov.setUint32(i*4,x));return out.buffer;};
  const base=globalThis.crypto||{};
  Object.defineProperty(globalThis,"crypto",{value:{getRandomValues:base.getRandomValues?.bind(base),randomUUID:base.randomUUID?.bind(base),subtle:{digest:async(_alg,data)=>sha(new Uint8Array(data.buffer?data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength):data))}},configurable:true});
}
const FILES=${JSON.stringify(files)};
const ANSWERS=${JSON.stringify(answers)};
const store=new Map();
const panelSheets=[];
let currentRoom="room-A",askDelay=0;
const H={log:[],reads:0,writes:0,requests:0};
const EDITION={id:"beta",catalogBranch:"beta"},ADDON_ENGINE_VERSION=1,ZEROBOOK_VERSION="1.9.17-beta.11 harness";
const CARD_TYPES={fixed:"고정 설정",milestone:"이정표",spine:"핵심 서사",episode:"날짜별 에피소드",knowledge:"인지·비밀",place:"장소·조직",world:"세계관",event:"사건 로그",character:"인물 카드",relation:"인물 관계",item:"중요 물품",lore:"세계관 자료",keyword:"키워드북",thread:"미해결 떡밥",quote:"중요 대사",speech:"호칭·말투",state:"현재 상태",ooc:"OOC 보관함"};
const DIAG_ENUMS={reason:["response-format","storage-unavailable","api-auth-or-key","timeout","network","other"]};
const inChatFrame=false,encoder=new TextEncoder();
const now=()=>Date.now(),clone=v=>JSON.parse(JSON.stringify(v)),equalData=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const stripFence=t=>String(t).replace(/^\`\`\`(?:markdown|json)?\\s*|\\s*\`\`\`$/g,"").trim(),clean=s=>String(s||"").trim(),isOoc=s=>String(s||"").startsWith("[OOC]");
const archiveTurns=r=>r||[],emptyRoom=id=>({roomId:id,turns:[],cards:[],narrative:{text:"",stale:false}}),normalizeNarrative=n=>n||{text:"",stale:false};
const visibleCards=r=>r?.cards||[],memoryAvailability=v=>v||"active",knowledgeRows=()=>H.known||[];
const knowledgePeople=r=>[...new Set((r?.cards||[]).flatMap(c=>c.people||[]))];
const hostRoomId=()=>currentRoom,roomPlotTitle=async()=>H.plotTitle||"";let archiveTab="addons";
const ensurePanel=()=>{},clearLauncherAlert=()=>{},refreshPanel=async()=>{},refreshInjectionWidget=async()=>{};
const requestRoomApi=async()=>({messages:H.messages||[]});
const getState=async()=>({rooms:{"room-A":H.room||{roomId:"room-A",roomName:"가상 테스트방",turns:[{user:"바닷가를 걷자",ai:"@가상 A: 좋아."}],cards:[{type:"character",title:"가상 A",people:["가상 A"],text:"조용한 성격"},{type:"character",title:"가상 B",people:["가상 B"],text:"밝은 성격"}],narrative:{text:"가상 인물들이 바닷가를 걷는다.",stale:false}}}});
const showToast=(m,e)=>{H.log.push((e?"ERR ":"")+m);};
const storageBackend=async()=>"gm";
const get=async(k,fb)=>{H.reads++;return store.has(k)?clone(store.get(k)):fb;};
const set=async(k,v)=>{H.writes++;store.set(k,clone(v));};
const getSettings=async()=>H.connected?{apiProvider:"test",apiModels:{test:"test-model"}}:{apiProvider:"none"};const getSecrets=async()=>({}),selectedApiKey=()=>"test";
const deleteValue=async k=>{store.delete(k);};
const vaultRead=async()=>null,vaultWrite=async()=>{},vaultDelete=async()=>{};
const serializedMutation=async(_d,fn)=>fn();
const runtimeDiag=(ev,d)=>H.log.push("diag "+ev+" "+JSON.stringify(d||{}));
const request=async o=>{H.requests++;if(H.net&&o.url.includes("workers.dev"))return H.net({url:o.url,method:o.method,data:o.data});const rel=Object.keys(FILES).find(f=>o.url.endsWith("/"+f));await new Promise(r=>setTimeout(r,30));return rel?{status:200,responseText:FILES[rel]}:{status:404,responseText:""};};
${extract("function parseModelJson(")}
${extract("function parseLoreJson(")}
${extract("function spokenNames(")}
const askAI=async(user,json,model,opts)=>{
  const p=Object.keys(ANSWERS).find(id=>(opts.systemPrompt||"").includes(id))||H.nextPreset;
  await new Promise((res,rej)=>{const t=setTimeout(res,askDelay);opts.signal?.addEventListener("abort",()=>{clearTimeout(t);rej(Object.assign(Error("cancelled"),{name:"AbortError"}));});});
  H.asked=(H.asked||0)+1;H.system=opts.systemPrompt;H.user=user;const a=ANSWERS[H.nextPreset||p]||{},next=Array.isArray(a)?a.shift():a;if(next==="fail")throw Error("API 키가 올바르지 않아요.");if(next==="broken")return "not json";return typeof next==="string"?next:JSON.stringify(next);
};
${notifyJs}
${sharedGuide}
const ensurePanelStyle=()=>{};
const zbNoticeState={items:new Map(),recent:[]};
${engine}
window.H=H;
window.H.store=store;
window.H.setRoom=r=>{currentRoom=r;addonEngineInst?.onRoomChange();};
window.H.setDelay=ms=>{askDelay=ms;};
window.H.boot=async()=>{
  for(const css of panelSheets){const st=document.createElement("style");st.textContent=css;document.head.append(st);}
  const ns=document.createElement("style");ns.textContent=${JSON.stringify(notifyCss)};document.head.append(ns);
  await initAddonEngine(document.getElementById("zlm-addon-engine"));
};
window.H.installAll=async()=>{
  const cat=await fetchAddonCatalog(true);
  for(const e of cat.presets)await installOfficialPreset(cat,e);
  await mutateAddon(null,async tx=>{const zl=ensureZeroLabState(tx.manifest);zl.enabled=true;zl.enabledIds=cat.presets.map(p=>p.id);});
  await addonEngineInst.refresh();
};
window.H.open=async id=>{H.nextPreset=id;const p=await addonRawRead("preset."+id);await addonEngineInst.openViewer(p);};
window.H.inst=()=>addonEngineInst;
window.H.gen=async id=>{
  const w=ms=>new Promise(r=>setTimeout(r,ms));await H.open(id);await w(300);
  const v=document.querySelector(".zae-viewer");[...v.querySelectorAll(".zae-vdock .zae-btn")].find(b=>b.classList.contains("primary")).click();await w(300);
  const run=[...document.querySelectorAll(".zae-sheet .zae-vdock .zae-btn")].find(b=>b.textContent==="생성"||b.textContent==="다시 생성");
  if(run&&!document.querySelector(".zae-sheet-bg").hidden)run.click();await w(500);
  return document.querySelectorAll(".zae-viewer .zae-recbar option").length;
};
window.H.notify=zbNotify;
</script></body></html>`;

const outDir = path.join(__dirname, "out");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "zerolab.html"), html);
console.log("wrote", path.join(outDir, "zerolab.html"), Math.round(html.length / 1024) + " KiB,", Object.keys(files).length, "files");
