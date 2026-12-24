// Layout sweep: six widths x every tab with all sections expanded. Reports sideways overflow, clipped text,
// controls pushed outside the screen and touch targets that are too small. Needs Playwright + Chromium.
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

 const widths=[320,375,430,768,1280,1920];let total=0;
 for(const width of widths){
  await p.setViewportSize({width,height:width<=430?800:900});
  const result=await p.evaluate(async(width)=>{
   const root=document.querySelector('#zlm-overlay'),issues=[],tabs=[...root.querySelectorAll('[data-archive-tab]')].map(x=>x.dataset.archiveTab);
   const vis=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=='hidden'&&c.display!=='none'&&c.opacity!=='0'&&!e.closest('[hidden]')&&!(e.closest('details:not([open])')&&e.tagName!=='SUMMARY'&&!e.matches('details>summary'))};
   const page0=t=>root.querySelector('[data-archive-page="'+t+'"]');
   for(const step of tabs.flatMap(t=>t==='engine'?['engine:summary','engine:timeline','engine:history']:[t])){
    const [tab,part]=step.split(':');window.testBook.selectArchiveTab(tab);if(part)page0(tab).querySelector('[data-lore-tab="'+part+'"]').click();await new Promise(r=>requestAnimationFrame(r));
    const page=root.querySelector('[data-archive-page="'+tab+'"]');if(!page)continue;
    page.querySelectorAll('details').forEach(d=>d.open=true);await new Promise(r=>requestAnimationFrame(r));
    if(page.scrollWidth>page.clientWidth+2)issues.push(tab+' sideways +'+(page.scrollWidth-page.clientWidth));
    for(const e of page.querySelectorAll('button,input:not([type=hidden]),select,textarea,summary,label,a,h2,h3,p,span,div')){
     // A category row scrolls sideways by design: each tab must fit on the screen once scrolled to.
     if(!vis(e))continue;const row=e.closest('.zlm-pill-tabs');if(row&&e!==row)e.scrollIntoView({block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect(),name=tab+' '+e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+'['+String(e.textContent||e.value||'').trim().slice(0,12)+']';
     if(r.right>innerWidth+1||r.left<-1)issues.push(name+' outside screen '+Math.round(r.left)+'..'+Math.round(r.right));
     if(['BUTTON','SELECT'].includes(e.tagName)||e.matches('input:not([type=checkbox]):not([type=radio])')){
      if(width<=430&&r.height<32)issues.push(name+' touch height '+Math.round(r.height));
      if(width<=430&&e.tagName==='BUTTON'&&r.width<30)issues.push(name+' touch width '+Math.round(r.width));
     }
     const c=getComputedStyle(e);
     if(['BUTTON','SUMMARY','LABEL','H2','H3'].includes(e.tagName)&&c.overflowX==='hidden'&&e.scrollWidth>e.clientWidth+2&&c.textOverflow!=='ellipsis')issues.push(name+' text clipped '+(e.scrollWidth-e.clientWidth));
    }
   }
   const body=document.scrollingElement;
   return {issues:[...new Set(issues)].slice(0,12),pageOverflow:body.scrollWidth-body.clientWidth};
  },width);
  console.log(width,JSON.stringify(result));
  total+=result.issues.length+(result.pageOverflow>2?1:0);
 }
 await p.close();
 assert.equal(total,0,'layout issues found');
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
