// Every settings form that has a save button: change each field, save, close and reopen the panel, and check the value
// is still there. A field that does not come back is a setting that looks real but does nothing. Needs Playwright + Chromium.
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

 await p.evaluate(()=>{const d=document.getElementById('zlm-release-notes');if(d){d.close?.();d.remove()}});
 const forms=await p.evaluate(()=>{const out={};for(const a of ['save-engine','save-status','save-user-note','semantic-save','guide-save','save-memory']){const btn=document.querySelector('[data-action="'+a+'"]');out[a]=!!btn}return out});
 console.log('forms with a save button:',JSON.stringify(forms));
 const FIELDS={'save-engine':['summary-interval','narrative-max','summary-guide','initial-chunk','initial-chunk-custom'],'save-status':['display-mode','status-template'],'save-user-note':['user-note'],'semantic-save':['semantic-enabled']};
 const problems=[];
 for(const [action,ids] of Object.entries(FIELDS)){
  if(!forms[action]){problems.push(action+': no save button found');continue}
  const set=await p.evaluate(async(args)=>{const [action,ids]=args;const tab=document.querySelector('[data-action="'+action+'"]').closest('[data-archive-page]')?.dataset.archivePage||'settings';window.testBook.selectArchiveTab(tab);document.querySelectorAll('#zlm-overlay details').forEach(d=>d.open=true);
   const chosen={};
   for(const id of ids){const el=document.getElementById('zlm-'+id);if(!el){chosen[id]=null;continue}
    if(el.type==='checkbox'){el.checked=!el.checked;chosen[id]=el.checked}
    else if(el.tagName==='SELECT'){const o=[...el.options].filter(x=>x.value!==el.value);if(o.length){el.value=o.at(-1).value}chosen[id]=el.value}
    else if(el.type==='number'){if(el.disabled){chosen[id]=undefined;continue}const mn=Number(el.min||1),mx=Number(el.max||100);el.value=String(Math.min(mx,Math.max(mn,Number(el.value||mn)+3)));chosen[id]=el.value}
    else{el.value='시험 값 '+id;chosen[id]=el.value}
    el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}
   return chosen},[action,ids]);
  await p.click('[data-action="'+action+'"]');await p.waitForTimeout(300);
  const after=await p.evaluate(async([ids,arguments_action])=>{document.querySelector('#zlm-overlay').hidden=true;await window.testBook.openPanel();window.testBook.selectArchiveTab(document.querySelector('[data-action="'+arguments_action+'"]').closest('[data-archive-page]')?.dataset.archivePage||'settings');const out={};for(const id of ids){const el=document.getElementById('zlm-'+id);out[id]=!el?null:el.type==='checkbox'?el.checked:el.value}return out},[ids,action]);
  for(const id of ids){if(set[id]===undefined)continue;if(set[id]===null||after[id]===null){problems.push(action+'/'+id+': field missing');continue}if(String(set[id])!==String(after[id]))problems.push(action+'/'+id+': set '+set[id]+' but after reopening '+after[id])}
 }
 console.log(problems.length?problems.join('\n'):'every field came back after saving and reopening');
 assert.deepEqual(problems,[]);
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
