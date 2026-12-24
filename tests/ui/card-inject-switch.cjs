// The injection switch on each card and the lorebook category tabs, at phone and desktop width. Fictional data only.
// Needs Playwright + Chromium.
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
 const card=(id,type,title,extra={})=>({id,type,title,body:title+' 설명',collection:'lore',mode:'auto',keywords:title,rules:{},updatedAt:1e12,createdAt:1e12,importance:3,sourceRefs:[],people:[],source:'lore-ai',...extra});
 const lore=[card('a','place','항구 거리',{updatedAt:1e12+9}),card('b','character','가람',{updatedAt:1e12+8}),card('c','item','은빛 열쇠',{updatedAt:1e12+7}),card('d','event','등불 축제',{updatedAt:1e12+6}),card('e','lore','마법 규칙',{keywords:'',mode:'off',updatedAt:1e12+5}),card('f','keyword','옛 노래',{stale:true,updatedAt:1e12+4})];
 const filler=Array.from({length:14},(_,i)=>card('z'+i,'world','먼 마을 '+i,{updatedAt:1e12-i}));
 const notes=[card('n1','relation','가람과 나루',{collection:'memory',source:'memory-manual',mode:'always',keywords:''}),card('n2','event','축제 약속',{collection:'memory',source:'memory-manual',mode:'auto',keywords:''})];
 await p.evaluate(async cards=>{const T=window.testBook,st=await T.getState(),id=T.hostRoomId();st.rooms[id]={...(st.rooms[id]||{}),cards};await T.saveState(st,'test');await T.refreshPanel();T.selectArchiveTab('library');},[...lore,...filler,...notes]);
 const at=id=>'#zlm-card-list [data-card-view-id="'+id+'"]';
 const sw=id=>at(id)+' .zlm-card-switch input';
 const badge=id=>p.textContent(at(id)+' .zlm-card-mode');
 const stored=id=>p.evaluate(async id=>{const T=window.testBook;return (await T.getState()).rooms[T.hostRoomId()].cards.find(c=>c.id===id);},id);
 const order=()=>p.evaluate(()=>[...document.querySelectorAll('#zlm-card-list [data-card-view-id]')].map(e=>e.dataset.cardViewId).join());
 const flip=async(id,want)=>{await p.click(at(id)+' .zlm-card-switch');await p.waitForFunction(([s,w])=>document.querySelector(s).textContent===w,[at(id)+' .zlm-card-mode',want],{timeout:5000});};
 for(const size of [{width:375,height:800},{width:1280,height:800}]){
  await p.setViewportSize(size);await p.evaluate(()=>window.testBook.selectArchiveTab('library'));
  await p.waitForSelector(sw('a'));
  // Lorebook: one click off, one click on, nothing moves.
  const before=await order(),old=await stored('a');
  await p.evaluate(s=>document.querySelector(s).scrollIntoView({block:'center'}),at('c'));
  const top=()=>p.evaluate(()=>document.querySelector('#zlm-overlay .zlm-tab-content').scrollTop);const y=await top();
  await flip('c','주입 안 함');
  assert.equal((await stored('c')).mode,'off');assert.equal(await p.getAttribute(at('c'),'data-inject-off'),'true');
  assert.equal(await order(),before,'the list keeps its order');assert.ok(Math.abs(await top()-y)<=2,'the list keeps its place');
  assert.equal(await p.getAttribute(sw('c'),'aria-label'),'은빛 열쇠 주입 켜기/끄기');
  await p.evaluate(async()=>{await window.testBook.refreshPanel();});assert.equal(await badge('c'),'주입 안 함','kept after a refresh');assert.equal(await p.isChecked(sw('c')),false);
  await flip('c','키워드 발동');assert.equal(await p.getAttribute(at('c'),'data-inject-off'),'false');
  // No keyword: stays off with an explanation. Changed source: locked.
  await p.click(at('e')+' .zlm-card-switch');await p.waitForFunction(()=>/발동 키워드를 먼저 입력해야/.test(document.getElementById('zlm-overlay').innerText),null,{timeout:5000});
  assert.equal(await p.isChecked(sw('e')),false);assert.equal((await stored('e')).mode,'off');
  assert.equal(await p.isDisabled(sw('f')),true);
  // The touch area.
  const box=await p.locator(at('a')+' .zlm-card-switch').boundingBox();assert.ok(box.width>=32&&box.height>=32,JSON.stringify(box));
  const inside=await p.evaluate(s=>{const c=document.querySelector(s),r=c.getBoundingClientRect(),q=c.querySelector('.zlm-card-switch').getBoundingClientRect();return q.right<=r.right+1&&q.top>=r.top-1&&c.scrollWidth<=c.clientWidth+1;},at('a'));assert.ok(inside,'the switch stays inside the card');
  // The open editor follows the switch; saving it afterwards keeps the change.
  await p.click(at('a')+' [data-action="edit-card"]');await p.waitForFunction(()=>document.getElementById('zlm-card-title').value==='항구 거리');
  await flip('a','주입 안 함');assert.equal(await p.inputValue('#zlm-card-mode'),'off');assert.equal(await p.isChecked('#zlm-lore-enabled'),false);
  assert.equal(await p.isDisabled('[data-action="save-card"]'),true,'the switch is not an unsaved edit');
  await flip('a','키워드 발동');assert.equal(await p.inputValue('#zlm-card-mode'),'auto');
  const now=await stored('a');assert.deepEqual([now.source,now.updatedAt,now.stale],[old.source,old.updatedAt,old.stale]);
  await p.evaluate(()=>{document.getElementById('zlm-card-editor').open=false;});
  // Category tabs.
  const tabs=()=>p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#zlm-lore-tabs [role=tab]')].map(b=>[b.dataset.loreTab,[Number(b.lastChild.textContent),b.getAttribute('aria-selected')]])));
  let t=await tabs();assert.deepEqual(Object.values(t).map(v=>v[0]),[20,1,16,2,1]);assert.equal(t.all[1],'true');
  assert.equal(t.people[0]+t.world[0]+t.item[0]+t.other[0],t.all[0],'every card is in one tab');
  assert.equal(await p.isVisible('#zlm-card-filter'),false,'the drop-down is replaced');
  for(const [key,ids] of [['people','b'],['item','c,f'],['other','d']]){
   await p.click('#zlm-lore-tabs [data-lore-tab="'+key+'"]');assert.equal(await order(),ids,key);
   assert.equal(await p.textContent('#zlm-card-count'),'총 '+ids.split(',').length+'개');assert.equal((await tabs())[key][1],'true');
  }
  if(process.env.ZLM_SHOT)await p.screenshot({path:process.env.ZLM_SHOT+'-item-'+size.width+'.png'});
  await p.focus('#zlm-lore-tabs [aria-selected=true]');await p.keyboard.press('Home');assert.equal((await tabs()).all[1],'true','arrow keys move between tabs');
  assert.equal(await p.evaluate(()=>document.querySelector('#zlm-overlay .zlm-shell').scrollWidth<=document.querySelector('#zlm-overlay .zlm-shell').clientWidth+1),true,'no sideways scroll');
  if(process.env.ZLM_SHOT){await flip('c','주입 안 함');await p.evaluate(()=>document.getElementById('zlm-lore-tabs').scrollIntoView({block:'start'}));await p.screenshot({path:process.env.ZLM_SHOT+'-lore-'+size.width+'.png'});await flip('c','키워드 발동');}
  // Memory tab: the drop-down is back, and an always-on note returns to always-on.
  await p.evaluate(()=>window.testBook.selectArchiveTab('classified'));await p.waitForSelector(sw('n1'));
  assert.equal(await p.isVisible('#zlm-lore-tabs'),false);assert.equal(await p.evaluate(()=>document.getElementById('zlm-card-filter').closest('label').hidden),false);
  assert.equal(await badge('n1'),'상시 주입');await flip('n1','주입 안 함');assert.equal((await stored('n1')).resumeMode,'always');
  await p.evaluate(async()=>{await window.testBook.refreshPanel();});await flip('n1','상시 주입');
  const n=await stored('n1');assert.equal(n.mode,'always');assert.equal(n.resumeMode,undefined);
  await flip('n2','주입 안 함');await flip('n2','관련 장면에서 주입');
  // Two quick clicks on different cards are both kept.
  await p.evaluate(([a,b])=>{document.querySelector(a).click();document.querySelector(b).click();},[sw('n1'),sw('n2')]);
  await p.waitForFunction(([a,b])=>[a,b].every(s=>document.querySelector(s).textContent==='주입 안 함'),[at('n1')+' .zlm-card-mode',at('n2')+' .zlm-card-mode'],{timeout:5000});
  assert.deepEqual([(await stored('n1')).mode,(await stored('n2')).mode],['off','off']);
  await flip('n1','상시 주입');await flip('n2','관련 장면에서 주입');
 }
 assert.deepEqual(errors,[]);
 console.log('card switches and lorebook tabs work at 375px and 1280px');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
