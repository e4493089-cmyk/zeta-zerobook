// The per-card injection summary and the trigger test on the injection tab: counts, filter chips, the test with an empty
// history, opening a card from the list, and the 375px layout. Needs Playwright + Chromium.
const fs=require('fs'),pw=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{const b=await pw.chromium.launch();try{
 const file=path.join(root,fs.existsSync(path.join(root,'zerobook-beta.user.js'))?'zerobook-beta.user.js':'zerobook.user.js'),s=fs.readFileSync(file,'utf8');
 const p=await b.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,120)));
 await p.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>'}):route.abort());
 await p.goto('https://zeta-ai.io/ko/rooms/demo');
 await p.evaluate(()=>{let m=new Map();Object.assign(window,{GM_getValue:(k,v)=>m.get(k)??v,GM_setValue:(k,v)=>m.set(k,v),GM_deleteValue:k=>m.delete(k),GM_listValues:()=>[...m.keys()],GM_xmlhttpRequest:r=>{queueMicrotask(()=>r.onerror?.({status:0}));return {abort(){}}}})});
 await p.addScriptTag({content:s.replace('  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI','  window.testBook={openPanel,refreshPanel,selectArchiveTab,getState,saveState,set,injectionHistoryKey,hostRoomId};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI')});
 await p.evaluate(async()=>{await window.testBook.openPanel();document.querySelectorAll('[role=dialog]').forEach(x=>{if(!x.closest('#zlm-overlay'))x.remove()});const d=document.getElementById('zlm-release-notes');if(d){d.close?.();d.remove()}});
 await p.setViewportSize({width:375,height:800});
 const card=(id,title,keywords,extra={})=>({id,type:'lore',title,body:title+' 설명',collection:'lore',mode:keywords?'auto':'off',keywords,rules:{},updatedAt:100,importance:3,sourceRefs:[],people:[],source:'manual',createdAt:1,...extra});
 const rec=(n,outcome,picked,skipped,method='')=>({key:'k'+n,at:1000+n,outcome,report:{text:'본문',method,picked,skipped},carrier:{added:10}});
 await p.evaluate(async({cards,records})=>{
  const T=window.testBook,st=await T.getState(),id=T.hostRoomId();
  st.rooms[id]={...(st.rooms[id]||{}),cards};await T.saveState(st,'test');await T.set(T.injectionHistoryKey(id),records);
 },{cards:[card('a','항구 거리','항구,등불'),card('b','마법 규칙','마법'),card('c','열쇠','')],records:[
  rec(1,'verified',[{id:'a',title:'항구 거리',reason:'발동 키워드 · 항구'}],[{id:'b',title:'마법 규칙',reason:'사이 턴 상한 초과'}]),
  rec(2,'verified',[{id:'a',title:'항구 거리',reason:'발동 키워드 · 등불'}],[]),
  rec(3,'recent',[{id:'a',title:'항구 거리',reason:'발동 키워드 · 항구'}],[]),
  rec(4,'verified',[],[{id:'b',title:'마법 규칙',reason:'사이 턴 상한 초과'}])]});
 await p.evaluate(()=>window.testBook.selectArchiveTab('injection'));
 await p.waitForSelector('[data-card-summary]');
 const text=()=>p.evaluate(()=>document.querySelector('[data-card-summary]').innerText);
 await p.evaluate(()=>{document.querySelector('[data-card-summary]').open=true;});
 let t=await text();
 assert.ok(/실제 주입 3턴 기준/.test(t),'valid turns: '+t.slice(0,80));
 assert.ok(/동일 기억 재사용 1턴/.test(t),'reused turns are reported');
 assert.ok(/주입됨 1장 · 제외만 됨 1장 · 대기 중 1장/.test(t),'chips and the summary line agree: '+t.slice(0,160));
 assert.ok(/항구 거리/.test(t)&&/키워드 일치 2회/.test(t),'reasons per card');
 assert.ok(/키워드 없음 · 자동으로 켜지지 않아요/.test(t),'a card without keywords says so');
 if(process.env.ZLM_SHOT)await p.screenshot({path:process.env.ZLM_SHOT+'-summary.png'});
 assert.ok(!/켜짐 · 키워드 범위 확인/.test(t),'3 turns: no "often" hint');
 // Filter chip.
 await p.click('[data-card-summary] .zlm-cs-chip:has-text("제외만 됨")');
 t=await text();assert.ok(/마법 규칙/.test(t)&&!/항구 거리/.test(t),'the filter narrows the list');
 assert.equal(await p.getAttribute('[data-card-summary] .zlm-cs-chip:has-text("제외만 됨")','aria-pressed'),'true');
 assert.equal(await p.evaluate(()=>document.querySelector('[data-card-summary]').open),true,'the list stays open after filtering');
 // The edit button opens the card in the library editor.
 await p.click('[data-card-summary] .zlm-cs-row button[aria-label="마법 규칙 편집"]');
 await p.waitForFunction(()=>document.getElementById('zlm-card-title')?.value==='마법 규칙');
 assert.equal(await p.evaluate(()=>document.getElementById('zlm-card-editor').open),true,'the editor is open');
 // The library row shows how often the card was injected recently.
 await p.evaluate(async()=>{await window.testBook.refreshPanel();window.testBook.selectArchiveTab('library');});
 await p.waitForFunction(()=>[...document.querySelectorAll('[data-inject-count]')].some(e=>/최근 주입 3턴 중 2회/.test(e.textContent)),null,{timeout:5000});
 // Five real turns with one card on four of them: the neutral hint appears.
 await p.evaluate(async()=>{const T=window.testBook,id=T.hostRoomId();const r=(n,pk)=>({key:'o'+n,at:2000+n,outcome:'verified',report:{text:'본문',method:'',picked:pk,skipped:[]},carrier:{added:10}});
  await T.set(T.injectionHistoryKey(id),[0,1,2,3,4].map(n=>r(n,n<4?[{id:'a',title:'항구 거리',reason:'발동 키워드 · 항구'}]:[])));T.selectArchiveTab('injection');});
 await p.waitForSelector('[data-card-summary] .zlm-cs-chip');await p.click('[data-card-summary] .zlm-cs-chip:has-text("전체")');
 await p.waitForFunction(()=>/최근 80% 턴에서 켜짐 · 키워드 범위 확인/.test(document.querySelector('[data-card-summary]')?.textContent||''),null,{timeout:5000});
 // The trigger test: also available with no history at all.
 await p.evaluate(async()=>{const T=window.testBook;await T.set(T.injectionHistoryKey(T.hostRoomId()),[]);T.selectArchiveTab('overview');T.selectArchiveTab('injection');});
 await p.waitForSelector('[data-lore-sim]');
 assert.ok(/아직 주입 내역 없음/.test(await p.evaluate(()=>document.getElementById('zlm-injection-report').innerText)),'empty history says so');
 await p.evaluate(()=>{document.querySelector('[data-lore-sim]').open=true;});
 assert.ok(await p.isVisible('[data-lore-sim] input[type="text"]'));
 assert.ok(/저장·전송되지 않아요/.test(await p.evaluate(()=>document.querySelector('[data-lore-sim]').innerText)),'says the sentence is not kept');
 assert.ok(/카드 연쇄가 실행되지 않아요/.test(await p.evaluate(()=>document.querySelector('[data-lore-sim]').innerText)),'between-turn mode says chaining is off');
 await p.fill('[data-lore-sim] input[type="text"]','항구에서 등불을 보자');
 await p.click('[data-lore-sim] button:has-text("시험")');
 await p.waitForFunction(()=>/켜짐 1장/.test(document.querySelector('[data-lore-sim] .zlm-cs-sim-out').innerText));
 const out=await p.evaluate(()=>document.querySelector('[data-lore-sim] .zlm-cs-sim-out').innerText);
 assert.ok(/항구 거리/.test(out)&&/키워드가 안 맞음/.test(out),'result groups: '+out.slice(0,120));
 await p.click('[data-lore-sim] input[value="full"]');
 assert.ok(!/카드 연쇄가 실행되지 않아요/.test(await p.evaluate(()=>document.querySelector('[data-lore-sim]').innerText.split('\n').filter(l=>/연쇄/.test(l)).join('\n'))),'full-block mode hides the note');
 await p.click('[data-lore-sim] button:has-text("지우기")');
 assert.equal(await p.inputValue('[data-lore-sim] input[type="text"]'),'');
 if(process.env.ZLM_SHOT)await p.screenshot({path:process.env.ZLM_SHOT+'-sim.png'});
 // 375px: nothing wider than the screen.
 const wide=await p.evaluate(()=>{const o=document.getElementById('zlm-injection-report');return o.scrollWidth-o.clientWidth;});
 assert.ok(wide<=1,'no horizontal overflow at 375px ('+wide+')');
 assert.deepEqual(errors,[],'no page errors');
 console.log('card injection summary and trigger test ok');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
