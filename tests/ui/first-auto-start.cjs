// Screens of the opt-in first auto start and the lorebook undo row: setting switch saves, the one-time question, the undo
// row appears only when there is something to undo. Needs Playwright + Chromium. Fictional data.
const fs=require('fs'),pw=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{const b=await pw.chromium.launch();try{
 const s=fs.readFileSync(path.join(root,'zerobook-beta.user.js'),'utf8'),p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,160)));
 const shot=async n=>{if(process.env.ZLM_SHOT)await p.screenshot({path:process.env.ZLM_SHOT+'-'+n+'.png'});};
 await p.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>'}):route.abort());
 await p.goto('https://zeta-ai.io/ko/rooms/demo');await p.setViewportSize({width:1280,height:900});
 await p.evaluate(()=>{let m=new Map();Object.assign(window,{GM_getValue:(k,v)=>m.get(k)??v,GM_setValue:(k,v)=>m.set(k,v),GM_deleteValue:k=>m.delete(k),GM_listValues:()=>[...m.keys()],GM_xmlhttpRequest:r=>{queueMicrotask(()=>r.onerror?.({status:0}));return {abort(){}}}})});
 await p.addScriptTag({content:s.replace('  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI','  window.testBook={openPanel,refreshPanel,selectArchiveTab,getState,saveState,getSettings,set,get,loreUndoKey,applyLoreUpdates,askAutoFirstBuild,hostRoomId};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI')});
 await p.evaluate(async()=>{await window.testBook.openPanel();const d=document.getElementById('zlm-release-notes');if(d){d.close?.();d.remove();}});
 // setting: off by default, saved when switched on
 const sw=await p.evaluate(()=>{const el=document.getElementById('zlm-auto-first'),page=el.closest('[data-archive-page]')?.dataset.archivePage;window.testBook.selectArchiveTab(page);for(let d=el.closest('details');d;d=d.parentElement.closest('details'))d.open=true;el.scrollIntoView({block:'center'});return {checked:el.checked,page};});
 console.log('setting is on tab',sw.page);
 assert.equal(sw.checked,false);await p.waitForTimeout(250);await shot('setting');
 const on=()=>p.evaluate(async()=>(await window.testBook.getSettings()).autoFirstBuild);
 assert.equal(await on(),false);await p.click('label:has(#zlm-auto-first)');await p.waitForTimeout(250);assert.equal(await on(),true);
 await p.evaluate(()=>window.testBook.askAutoFirstBuild());assert.equal(await p.$('#zlm-first-start-ask'),null,'already on: no question');
 await p.click('label:has(#zlm-auto-first)');await p.waitForTimeout(250);assert.equal(await on(),false);
 // the lorebook pass has its own switch: on by default (as before), and turning it off leaves the summaries on (1.10.112)
 const lore=()=>p.evaluate(async()=>{const s=await window.testBook.getSettings();return [s.autoLore,s.autoCards,document.getElementById('zlm-auto-lore').checked];});
 assert.deepEqual(await lore(),[true,true,true]);await p.click('label:has(#zlm-auto-lore)');await p.waitForTimeout(250);assert.deepEqual(await lore(),[false,true,false]);
 await p.evaluate(()=>window.testBook.refreshPanel());await p.waitForTimeout(200);assert.deepEqual(await lore(),[false,true,false],'stays off');
 for(const width of [375,1280]){await p.setViewportSize({width,height:900});await p.waitForTimeout(150);await p.evaluate(()=>document.getElementById('zlm-auto-lore').scrollIntoView({block:'center'}));assert.ok(await p.evaluate(()=>{const l=document.querySelector('label:has(#zlm-auto-lore)').getBoundingClientRect(),h=document.getElementById('zlm-auto-lore-hint').getBoundingClientRect();return l.left>=0&&l.right<=innerWidth&&h.right<=innerWidth&&h.bottom<=l.bottom&&h.right<=document.getElementById('zlm-auto-lore').getBoundingClientRect().left&&h.top>l.top+10;}));await shot('lore-'+width);}
 await p.click('label:has(#zlm-auto-lore)');await p.waitForTimeout(250);
 // question: once; "yes" turns the setting on and the switch follows
 await p.evaluate(()=>window.testBook.askAutoFirstBuild());await p.waitForSelector('#zlm-first-start-ask[open]');await shot('ask');
 await p.click('#zlm-first-start-ask button:has-text("자동으로 하기")');await p.waitForTimeout(250);
 assert.equal(await on(),true);assert.equal(await p.isChecked('#zlm-auto-first'),true);
 await p.click('label:has(#zlm-auto-first)');await p.waitForTimeout(250);
 await p.evaluate(()=>window.testBook.askAutoFirstBuild());assert.equal(await p.$('#zlm-first-start-ask'),null,'asked only once');
 // undo row
 await p.evaluate(async()=>{const T=window.testBook,st=await T.getState(),id=T.hostRoomId(),card={id:'a',type:'lore',title:'새벽 시장',body:'새벽 시장은 해 뜨기 전 한 시간만 열린다.',collection:'lore',mode:'auto',keywords:'새벽 시장',rules:{},updatedAt:100,createdAt:1,importance:3,sourceRefs:[],people:[],source:'lore-ai'};
  st.rooms[id]={...(st.rooms[id]||{}),cards:[card]};await T.saveState(st,'test');T.selectArchiveTab('library');await T.refreshPanel();});
 await p.waitForTimeout(250);assert.equal(await p.isVisible('#zlm-lore-undo'),false,'nothing to undo: no row');
 await p.evaluate(async()=>{const T=window.testBook,st=await T.getState(),id=T.hostRoomId();const r=T.applyLoreUpdates(st.rooms[id],[{op:'update',id:'a',type:'lore',title:'새벽 시장',body:'새벽 시장은 낮에도 열린다.',keywords:'새벽 시장',sourceRefs:[1]},{op:'add',type:'lore',title:'은빛 다리',body:'은빛 다리는 항구와 시장을 잇는다.',keywords:'은빛 다리',sourceRefs:[1]}],['t1'],7000);await T.saveState(st,'test');await T.set(T.loreUndoKey(id),{at:7000,snapshot:r.snapshot});await T.refreshPanel();});
 await p.waitForSelector('#zlm-lore-undo:visible');assert.match(await p.innerText('#zlm-lore-undo'),/카드 2장이 자동으로 바뀌었어요/);await p.evaluate(()=>document.getElementById('zlm-lore-undo').scrollIntoView({block:'center'}));await shot('undo');
 await p.evaluate(()=>window.testBook.selectArchiveTab('classified'));await p.waitForTimeout(200);assert.equal(await p.isVisible('#zlm-lore-undo'),false,'other tabs do not show it');
 await p.evaluate(()=>window.testBook.selectArchiveTab('library'));await p.waitForSelector('#zlm-lore-undo:visible');
 for(const width of [320,375]){await p.setViewportSize({width,height:800});await p.waitForTimeout(150);const over=await p.evaluate(()=>{const r=document.getElementById('zlm-lore-undo'),b=r.querySelector('button').getBoundingClientRect();return {clip:b.right>innerWidth||b.left<0,h:b.height};});assert.equal(over.clip,false,width+'px');}
 await shot('undo-mobile');
 await p.click('#zlm-lore-undo button');await p.waitForFunction(()=>document.getElementById('zlm-lore-undo').hidden);
 const cards=await p.evaluate(async()=>(await window.testBook.getState()).rooms[window.testBook.hostRoomId()].cards.map(c=>[c.title,c.body]));
 assert.deepEqual(cards,[['새벽 시장','새벽 시장은 해 뜨기 전 한 시간만 열린다.']],'undo restores the old card and removes the new one');
 assert.deepEqual(errors,[]);console.log('first auto start and lorebook undo screens ok');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
