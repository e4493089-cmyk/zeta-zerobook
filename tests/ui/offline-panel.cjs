// Optional offline smoke test. Run with Playwright and Chromium installed.
const fs=require('fs'), pw=require('playwright'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{const b=await pw.chromium.launch();try{
for(const branch of [fs.existsSync(path.join(root,'zerobook-beta.user.js'))?'beta':'main']){
 const file=path.join(root,'zerobook'+(branch==='beta'?'-beta':'')+'.user.js'),s=fs.readFileSync(file,'utf8');
 const p=await b.newPage();p.on('pageerror',e=>console.log('error',e.message.slice(0,90)));
 await p.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>'}):route.abort());
 await p.goto('https://zeta-ai.io/ko/rooms/demo');
 await p.evaluate(()=>{let m=new Map();Object.assign(window,{GM_getValue:(k,v)=>m.get(k)??v,GM_setValue:(k,v)=>m.set(k,v),GM_deleteValue:k=>m.delete(k),GM_listValues:()=>[...m.keys()],GM_xmlhttpRequest:r=>{queueMicrotask(()=>r.onerror?.({status:0}));return {abort(){}}}})});
 await p.addScriptTag({content:s.replace('  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI','  window.testBook={openPanel,selectArchiveTab,normalizeRoom,localBackupPayload,mergeRoomBackup,backupRestorePlan,mergeStates};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI')});
 await p.evaluate(async()=>{await window.testBook.openPanel();document.querySelectorAll('[role=dialog]').forEach(x=>{if(!x.closest('#zlm-overlay'))x.remove()})});
 console.log('backup',await p.evaluate(async()=>{
 const {normalizeRoom,localBackupPayload,mergeRoomBackup,backupRestorePlan,mergeStates}=window.testBook;
 const local={rooms:{A:normalizeRoom({roomName:'A'},'A'),B:normalizeRoom({roomName:'B'},'B')},updatedAt:1,tombstones:[],consumedQueue:[]};
 const saved=JSON.stringify(local.rooms.B);
 const payload=localBackupPayload(local,{geminiKey:"FAKE_TOKEN"},'A');
 if(JSON.stringify(payload).includes('FAKE_TOKEN'))throw Error("token");
 const {incoming,id}=await backupRestorePlan(payload);
 const x=mergeRoomBackup(local,incoming,id),y=mergeRoomBackup(x,incoming,id);
 if(JSON.stringify(y.rooms.B)!==saved||JSON.stringify(y.rooms.A.cards)!==JSON.stringify(x.rooms.A.cards))throw Error('merge');
 let rejected=0;
 for(const bad of [{...payload,roomId:"B"},{...payload,state:{rooms:[]}}])try{await backupRestorePlan(bad)}catch{rejected++}
 if(rejected!==2)throw Error("wrong scope");
 const all=localBackupPayload(local,{}),plan=await backupRestorePlan(all);
 if(plan.id!==null||Object.keys(mergeStates(local,plan.incoming).rooms).length!==2)throw Error("full backup");
 for(let i=0;i<15;i++)await window.testBook.openPanel();
 if(document.querySelectorAll('#zlm-overlay').length!==1||document.querySelectorAll('#zlm-resume-summary').length!==1)throw Error('duplicate panel');
 document.querySelectorAll('dialog[open]').forEach(d=>d.close());const first=document.querySelector('[data-archive-tab=overview]');first.focus();first.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));
 if(document.activeElement.dataset.archiveTab!=='engine')throw Error('keyboard');
 return "OK"
 }));
 console.log(branch,await p.evaluate(()=>[...document.querySelectorAll('[data-archive-tab]')].map(x=>x.dataset.archiveTab).join(',')));
 for(const width of [320,375,768,1280]){
 await p.setViewportSize({width,height:850});
 const result=await p.evaluate(async()=>{
 const el=q=>document.querySelector(q),root=el('#zlm-overlay'),issues=[];
 for(let tab of [...root.querySelectorAll('[data-archive-tab]')].map(x=>x.dataset.archiveTab)){
 window.testBook.selectArchiveTab(tab);await new Promise(r=>requestAnimationFrame(r));
 const page=root.querySelector('[data-archive-page="'+tab+'"]');if(page?.clientWidth&&page.scrollWidth>page.clientWidth+2)issues.push(tab+':'+(page.scrollWidth-page.clientWidth))}
 window.testBook.selectArchiveTab('library');el('#zlm-card-editor').open=true;
 const a=el('#zlm-card-type').closest('label').getBoundingClientRect(),d=el('#zlm-lore-switch-field').getBoundingClientRect();
 return {issues,widths:[a.width,d.width],offset:d.y-a.y,gap:d.left-a.right,overflow:root.scrollWidth-root.clientWidth}});
 assert.deepEqual(result.issues,[]);
 assert(result.widths.every(n=>n>0)&&Math.abs(result.offset)<1&&result.gap>=0&&result.overflow<=2,JSON.stringify(result));
 console.log(width,result);
 }
 await p.close()
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
