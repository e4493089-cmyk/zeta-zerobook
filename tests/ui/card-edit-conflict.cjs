// A memory changed behind an open editor: the player decides whether their own text is saved. OOC entries still draw.
// Needs Playwright + Chromium. Fictional data only.
const fs=require('fs'),pw=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{const b=await pw.chromium.launch();try{
 const s=fs.readFileSync(path.join(root,'zerobook-beta.user.js'),'utf8'),p=await b.newPage({viewport:{width:1280,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,160)));
 await p.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>'}):route.abort());
 await p.goto('https://zeta-ai.io/ko/rooms/demo');
 await p.evaluate(()=>{let m=new Map();Object.assign(window,{GM_getValue:(k,v)=>m.get(k)??v,GM_setValue:(k,v)=>m.set(k,v),GM_deleteValue:k=>m.delete(k),GM_listValues:()=>[...m.keys()],GM_xmlhttpRequest:r=>{queueMicrotask(()=>r.onerror?.({status:0}));return {abort(){}}}})});
 await p.addScriptTag({content:s.replace('  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI','  window.testBook={openPanel,refreshPanel,selectArchiveTab,getState,saveState,hostRoomId};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI')});
 await p.evaluate(async()=>{const T=window.testBook;await T.openPanel();document.querySelectorAll('[role=dialog]').forEach(x=>{if(!x.closest('#zlm-overlay'))x.remove()});const d=document.getElementById('zlm-release-notes');if(d){d.close?.();d.remove()}
  const card=(id,type,title,extra)=>({id,type,title,body:title+' 설명',keywords:title,mode:'auto',rules:{},updatedAt:1e12,createdAt:1e12,importance:3,sourceRefs:[],people:[],...extra});
  const st=await T.getState(),id=T.hostRoomId();st.rooms[id]={...(st.rooms[id]||{}),cards:[card('a','place','항구 거리',{collection:'lore',source:'manual'}),card('o','ooc','가상 문답',{collection:'ooc',source:'manual',mode:'off',oocChat:{user:'가상 질문',reply:'가상 대답',legacy:''}})]};await T.saveState(st,'test');await T.refreshPanel();T.selectArchiveTab('library');});
 const edit=async text=>{await p.evaluate(()=>window.testBook.selectArchiveTab('library'));await p.click('[data-card-view-id=a] [data-action=edit-card]');await p.waitForSelector('#zlm-card-body',{state:'visible'});await p.fill('#zlm-card-body',text);};
 const behind=()=>p.evaluate(async()=>{const T=window.testBook,st=await T.getState(),c=st.rooms[T.hostRoomId()].cards.find(x=>x.id==='a');c.body='자동으로 바뀐 설명';c.updatedAt+=1000;await T.saveState(st,'test');});
 const body=()=>p.evaluate(async()=>{const T=window.testBook;return (await T.getState()).rooms[T.hostRoomId()].cards.find(x=>x.id==='a').body;});
 const answer=async ok=>{await p.waitForFunction(()=>[...document.querySelectorAll('dialog,[role=dialog],[role=alertdialog]')].some(d=>/편집하는 동안 이 기억이 바뀌었어요/.test(d.innerText)&&d.id!=='zlm-overlay'),null,{timeout:5000});await p.evaluate(ok=>{const d=[...document.querySelectorAll('dialog,[role=dialog],[role=alertdialog]')].findLast(d=>/편집하는 동안/.test(d.innerText)),x=[...d.querySelectorAll('button')].filter(e=>e.offsetParent);x.find(e=>ok?/확인|저장/.test(e.textContent):/취소/.test(e.textContent)).click();},ok);await p.waitForTimeout(400);};
 await edit('내가 쓴 설명');await behind();await p.click('[data-action=save-card]');await answer(false);
 assert.equal(await body(),'자동으로 바뀐 설명','no: nothing is saved');assert.equal(await p.inputValue('#zlm-card-body'),'내가 쓴 설명','and what was typed is still there');
 await p.click('[data-action=save-card]');await answer(true);assert.equal(await body(),'내가 쓴 설명','yes: my text');
 await edit('두 번째 글');await p.click('[data-action=save-card]');await p.waitForTimeout(500);assert.equal(await body(),'두 번째 글','nothing changed behind it: no question');
 // A card stamped by a clock that runs ahead (a restored backup): what the player does now still wins.
 await p.evaluate(async()=>{const T=window.testBook,st=await T.getState(),c=st.rooms[T.hostRoomId()].cards.find(x=>x.id==='a');c.updatedAt=Date.now()+9e7;await T.saveState(st,'test');await T.refreshPanel();});
 await edit('빠른 시계 뒤의 글');await p.click('[data-action=save-card]');await p.waitForTimeout(500);assert.equal(await body(),'빠른 시계 뒤의 글');
 await p.evaluate(()=>{window.testBook.selectArchiveTab('library');});await p.click('[data-card-view-id=a] [data-action=delete-card]');await p.click('#zlm-confirm-foot .ok');await p.waitForTimeout(500);
 assert.equal(await p.evaluate(async()=>{const T=window.testBook;return (await T.getState()).rooms[T.hostRoomId()].cards.find(x=>x.id==='a').deleted;}),true,'and a deletion holds');
 await p.evaluate(()=>window.testBook.selectArchiveTab('ooc'));await p.waitForSelector('.zlm-ooc-entry');await p.click('.zlm-ooc-entry summary');
 const ooc=await p.evaluate(()=>{const e=document.querySelector('.zlm-ooc-entry');return {text:e.innerText,buttons:[...e.querySelectorAll('[data-action]')].map(x=>x.dataset.action)};});
 assert.ok(ooc.text.includes('가상 질문')&&ooc.text.includes('가상 대답'));assert.deepEqual(ooc.buttons,['edit-card','delete-card']);
 assert.deepEqual(errors,[]);console.log('card edit conflict ok');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
