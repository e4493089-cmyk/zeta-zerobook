// Long use: open and close the panel, visit every tab, switch rooms and open the settings groups 120 times.
// Compares live event listeners, timers, MutationObservers, DOM nodes and heap before and after; anything that
// keeps growing is a leak. Needs Playwright + Chromium.
const fs=require('fs'), pw=require('playwright'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{const b=await pw.chromium.launch({args:['--js-flags=--expose-gc']});try{
for(const branch of [fs.existsSync(path.join(root,'zerobook-beta.user.js'))?'beta':'main']){
 const file=path.join(root,'zerobook'+(branch==='beta'?'-beta':'')+'.user.js'),s=fs.readFileSync(file,'utf8');
 const p=await b.newPage();await p.addInitScript(()=>{
 const reg=new WeakMap();let live=0;const add=EventTarget.prototype.addEventListener,rem=EventTarget.prototype.removeEventListener;
 EventTarget.prototype.addEventListener=function(t,f,o){const cap=typeof o==='object'?!!o?.capture:!!o,once=typeof o==='object'&&o?.once;if(f&&!once){let m=reg.get(this);if(!m)reg.set(this,m=new Set());const k=t+'|'+cap;m.add(k);(m.fs??=new Map());const set=m.fs.get(k)??new Set();if(!set.has(f)){set.add(f);m.fs.set(k,set);live++}}return add.call(this,t,f,o)};
 EventTarget.prototype.removeEventListener=function(t,f,o){const cap=typeof o==='object'?!!o?.capture:!!o,m=reg.get(this),set=m?.fs?.get(t+'|'+cap);if(set?.delete(f))live--;return rem.call(this,t,f,o)};
 const iv=new Set(),si=setInterval,ci=clearInterval;window.setInterval=(f,t,...a)=>{const id=si(f,t,...a);iv.add(id);return id};window.clearInterval=id=>{iv.delete(id);return ci(id)};
 const NativeMO=MutationObserver,obs=new Set();window.MutationObserver=class extends NativeMO{observe(...a){obs.add(this);return super.observe(...a)}disconnect(){obs.delete(this);return super.disconnect()}};
 window.__live=()=>({listeners:live,intervals:iv.size,observers:obs.size,nodes:document.getElementsByTagName('*').length});
});p.on('pageerror',e=>console.log('error',e.message.slice(0,90)));
 await p.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>'}):route.abort());
 await p.goto('https://zeta-ai.io/ko/rooms/demo');
 await p.evaluate(()=>{let m=new Map();Object.assign(window,{GM_getValue:(k,v)=>m.get(k)??v,GM_setValue:(k,v)=>m.set(k,v),GM_deleteValue:k=>m.delete(k),GM_listValues:()=>[...m.keys()],GM_xmlhttpRequest:r=>{queueMicrotask(()=>r.onerror?.({status:0}));return {abort(){}}}})});
 await p.addScriptTag({content:s.replace('  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI','  window.testBook={openPanel,selectArchiveTab,normalizeRoom,localBackupPayload,mergeRoomBackup,backupRestorePlan,mergeStates};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI')});
 await p.evaluate(async()=>{await window.testBook.openPanel();document.querySelectorAll('[role=dialog]').forEach(x=>{if(!x.closest('#zlm-overlay'))x.remove()})});
 console.log(branch,await p.evaluate(()=>[...document.querySelectorAll('[data-archive-tab]')].map(x=>x.dataset.archiveTab).join(',')));


 const snap=async()=>{await p.evaluate(()=>window.gc&&window.gc());const m=await p.evaluate(()=>({...window.__live(),heapMb:Math.round((performance.memory?.usedJSHeapSize||0)/1048576*10)/10}));return m};
 const cycle=async i=>{
  await p.evaluate(async i=>{
   await window.testBook.openPanel();const root=document.querySelector('#zlm-overlay');
   for(const tab of [...root.querySelectorAll('[data-archive-tab]')].map(x=>x.dataset.archiveTab)){window.testBook.selectArchiveTab(tab);await new Promise(r=>requestAnimationFrame(r));
    root.querySelectorAll('[data-archive-page="'+tab+'"] details').forEach((d,k)=>{d.open=(k+i)%2===0});}
   history.pushState({},'','/ko/rooms/demo'+(i%3));window.dispatchEvent(new PopStateEvent('popstate'));await new Promise(r=>setTimeout(r,5));
   history.pushState({},'','/ko/rooms/demo');window.dispatchEvent(new PopStateEvent('popstate'));
   const close=root.querySelector('[data-action="close"]');if(close)close.click();else root.hidden=true;
  },i);
 };
 // The first rounds register things once (lazy features); only growth between the two later halves is a leak.
 for(let i=0;i<20;i++)await cycle(i);
 const start=await snap();
 for(let i=0;i<60;i++)await cycle(i);
 const before=await snap();
 for(let i=0;i<60;i++)await cycle(i);
 const after=await snap();
 console.log('start ',JSON.stringify(start));console.log('after60',JSON.stringify(before));console.log('after120',JSON.stringify(after));
 const dup=await p.evaluate(()=>({overlays:document.querySelectorAll('#zlm-overlay').length,modals:document.querySelectorAll('#zerobook-diagnostic-modal').length}));
 assert.deepEqual(dup,{overlays:1,modals:0},'no duplicated panel');
 assert.equal(after.intervals-before.intervals,0,'no interval is left behind');
 assert.equal(after.observers-before.observers,0,'no MutationObserver is left behind');
 assert.ok(after.listeners-before.listeners<=0,'event listeners do not grow: +'+(after.listeners-before.listeners));
 assert.ok(after.nodes-before.nodes<=Math.max(20,before.nodes*.02),'DOM nodes do not grow: +'+(after.nodes-before.nodes));
 assert.ok(after.heapMb-before.heapMb<=Math.max(3,before.heapMb*.25),'heap does not grow: +'+(after.heapMb-before.heapMb)+'MB');
 await p.close();
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
