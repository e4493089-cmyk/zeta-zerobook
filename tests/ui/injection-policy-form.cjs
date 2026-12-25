// The injection policy form in the settings panel: choose a preset, change one switch, reopen the panel and
// check the choice came back, then check that nothing but the policy changed. Needs Playwright + Chromium.
const fs=require('fs'),pw=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{const b=await pw.chromium.launch();try{
 const file=path.join(root,fs.existsSync(path.join(root,'zerobook-beta.user.js'))?'zerobook-beta.user.js':'zerobook.user.js'),s=fs.readFileSync(file,'utf8');
 const p=await b.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,120)));
 await p.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>'}):route.abort());
 await p.goto('https://zeta-ai.io/ko/rooms/demo');
 await p.evaluate(()=>{let m=new Map();Object.assign(window,{GM_getValue:(k,v)=>m.get(k)??v,GM_setValue:(k,v)=>m.set(k,v),GM_deleteValue:k=>m.delete(k),GM_listValues:()=>[...m.keys()],GM_xmlhttpRequest:r=>{queueMicrotask(()=>r.onerror?.({status:0}));return {abort(){}}}})});
 await p.addScriptTag({content:s.replace('  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI','  window.testBook={openPanel,selectArchiveTab};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI')});
 // The update notice is shown a moment after start; wait until that is decided so it is closed here and not over a later click.
 await p.waitForFunction(()=>GM_listValues().some(k=>/installedRelease/.test(k)),null,{timeout:20000});
 await p.evaluate(async()=>{await window.testBook.openPanel();document.querySelectorAll('[role=dialog]').forEach(x=>{if(!x.closest('#zlm-overlay'))x.remove()});const d=document.getElementById('zlm-release-notes');if(d){d.close?.();d.remove()}});
 const read=()=>p.evaluate(()=>({preset:document.getElementById('zlm-injection-preset')?.value,note:document.getElementById('zlm-injection-preset-note')?.textContent,items:Object.fromEntries([...document.querySelectorAll('[data-inject-item]')].filter(e=>e.type!=='radio'||e.checked).map(e=>[e.dataset.injectItem,e.type==='radio'?e.value:e.checked?'on':'off'])),chain:document.getElementById('zlm-injection-chain')?.value,share:document.getElementById('zlm-injection-always-share')?.value,mode:document.getElementById('zlm-injection-budget-mode')?.value}));
 const settle=async()=>{await p.waitForTimeout(500);await p.evaluate(()=>{const d=document.getElementById('zlm-injection-budget');if(d)d.open=true;});};
 await p.evaluate(()=>window.testBook.selectArchiveTab('settings'));await settle();
 const first=await read();
 assert.equal(first.preset,'legacy','a room with no saved policy shows the legacy preset');
 assert.equal(Object.keys(first.items).length,8);
 assert.ok(Object.values(first.items).every(v=>v==='on'));
 // Choose the lorebook-only preset.
 await p.selectOption('#zlm-injection-preset','lore');await settle();
 let now=await read();
 assert.equal(now.preset,'lore');assert.equal(now.items.narrative,'off');assert.equal(now.items.characters,'related');assert.ok(/요약은 넣지 않습니다/.test(now.note),'note text for the preset');
 // Change one switch: the preset becomes custom and the other switches keep the lore values.
 await p.click('[data-inject-item="timeline"][value=off]');await settle();
 now=await read();
 assert.equal(now.preset,'custom');assert.equal(now.items.timeline,'off');assert.equal(now.items.narrative,'off');assert.equal(now.items.characters,'related');
 await p.click('[data-inject-item="lore"]');await settle();assert.equal((await read()).items.lore,'off');await p.click('[data-inject-item="lore"]');await settle();assert.equal((await read()).items.lore,'on');
 assert.deepEqual(await p.evaluate(()=>[document.querySelectorAll('#zlm-injection-items [role=switch]').length,document.querySelectorAll('#zlm-injection-items .zlm-seg').length]),[3,5]);
 await p.selectOption('#zlm-injection-chain','2');await settle();
 await p.fill('#zlm-injection-always-share','40');await p.dispatchEvent('#zlm-injection-always-share','change');await settle();
 // Reopen the panel: everything must come back from storage.
 await p.evaluate(async()=>{document.querySelector('#zlm-overlay').hidden=true;await window.testBook.openPanel();const d=document.getElementById('zlm-release-notes');if(d){d.close?.();d.remove()}window.testBook.selectArchiveTab('settings');});await settle();
 const back=await read();
 assert.equal(back.preset,'custom');assert.equal(back.items.timeline,'off');assert.equal(back.items.narrative,'off');assert.equal(back.chain,'2');assert.equal(back.share,'40');
 // Back to the legacy preset; the allocation mode was never touched.
 await p.selectOption('#zlm-injection-preset','legacy');await settle();
 const legacy=await read();
 assert.equal(legacy.preset,'legacy');assert.ok(Object.values(legacy.items).every(v=>v==='on'));assert.equal(legacy.mode,'auto');
 assert.deepEqual(errors,[],'no page errors');
 console.log('injection policy form ok');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
