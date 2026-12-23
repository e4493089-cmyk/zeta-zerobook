// The first-summary size setting in the engine form: choices, custom input limits, saving, reloading and the
// estimate line. Needs Playwright + Chromium. Fictional settings only.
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
 console.log(branch,await p.evaluate(()=>[...document.querySelectorAll('[data-archive-tab]')].map(x=>x.dataset.archiveTab).join(',')));
 await p.evaluate(()=>{window.testBook.selectArchiveTab('settings');document.querySelectorAll('#zlm-overlay details').forEach(d=>d.open=true)});
 await p.evaluate(()=>{const d=document.getElementById('zlm-release-notes');if(d){d.close?.();d.remove()}});
 const sel='#zlm-initial-chunk',cus='#zlm-initial-chunk-custom';
 assert.equal(await p.$eval(sel,e=>e.value),'auto','default is automatic');
 assert.deepEqual(await p.$$eval(sel+' option',o=>o.map(x=>x.value)),['auto','30','50','100','200','custom']);
 assert.equal(await p.$eval(cus,e=>e.disabled),true,'custom input is locked until chosen');
 const saved=async()=>p.evaluate(()=>{for(const k of GM_listValues()){const v=GM_getValue(k);if(v&&typeof v==='object'&&'summaryInterval' in v)return v.initialChunk}return 'none'});
 const save=async()=>{await p.click('[data-action="save-engine"]');await p.waitForTimeout(300)};
 await p.selectOption(sel,'100');await save();assert.equal(await saved(),100,'100 turns saved');
 await p.selectOption(sel,'custom');assert.equal(await p.$eval(cus,e=>e.disabled),false);
 await p.fill(cus,'7');await save();assert.equal(await saved(),7,'custom 7 saved');
 await p.fill(cus,'3');await save();assert.equal(await saved(),5,'below the minimum becomes 5');
 await p.fill(cus,'99999');await save();assert.equal(await saved(),1000,'above the maximum becomes 1000');
 await p.selectOption(sel,'auto');await save();assert.equal(await saved(),0,'automatic saved as 0');
 // closing and reopening keeps the choice
 await p.selectOption(sel,'200');await save();
 await p.evaluate(async()=>{document.querySelector('#zlm-overlay').hidden=true;await window.testBook.openPanel();window.testBook.selectArchiveTab('settings')});
 assert.equal(await p.$eval(sel,e=>e.value),'200','the choice survives closing and reopening');
 // the regular interval is a separate field and keeps its own value
 assert.equal(await p.$eval('#zlm-summary-interval',e=>e.value),'20');
 assert.ok((await p.$eval('#zlm-initial-plan',e=>e.textContent)).length>5,'the estimate line is shown');
 console.log('initial chunk form ok');
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
