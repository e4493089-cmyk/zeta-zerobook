const assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(__dirname+'/../zerobook-ios-loader-beta.user.js','utf8');
const core=fs.readFileSync(__dirname+'/../zerobook-beta.user.js','utf8');
const section=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i);return src.slice(i,j)};
let confirmed=true,saves=0,reloads=0,unsaved=false;
const api=Function('sourceVersion','refreshCache','confirm','location','notice',
 'const frame=false,MIN_COMPAT_CORE="1.8.101",UPDATE_INTERVAL=21600000;'+
 section('function compareVersions','function requestCompat')+
 section('function needsCoreUpdate','function execute(code)')+
 'return {needsCoreUpdate,updateAndReload}')(x=>x,async()=>{saves++;return {version:'1.10.49',unsaved}},()=>confirmed,{reload(){reloads++}},()=>{});
const old={code:'1.10.48',checkedAt:Date.now()};
assert(api.needsCoreUpdate(old,''));
old.foregroundCheck=1;
assert(!api.needsCoreUpdate(old,'1.10.48'));
assert(api.needsCoreUpdate(old,'1.10.49'));
assert(api.needsCoreUpdate({...old,checkedAt:Date.now()-21600000},''));
assert(src.indexOf('cached=await refreshCache(cached)')<src.indexOf('if(!execute(cached.code))'));
assert(core.includes('void __zerobookUpdateV1(ZBU.latest)'));
assert(core.includes('ios?18e5:ZBU.gap'));
// 1.1.10: the chat frame runs the cache the page keeps; it downloads only when there is none it can run.
const wants=(frame,cached)=>Function('frame','cached','latest','MIN_COMPAT_CORE','sourceVersion','compareVersions','needsCoreUpdate','return '+src.match(/if\((frame&&cached&&.*needsCoreUpdate\(cached,latest\))\)\{/)[1])(frame,cached,'1.10.49','1.8.101',x=>x,(a,b)=>{a=a.split('.');b=b.split('.');for(let i=0;i<3;i++)if(+a[i]!==+b[i])return a[i]-b[i];return 0;},api.needsCoreUpdate);
assert(wants(false,old));assert(!wants(true,old));assert(wants(true,null));assert(wants(true,{...old,code:'1.8.100'}));
assert(src.includes('if(code!==old?.code)new Function(code);'));
(async()=>{
 confirmed=false;await api.updateAndReload(old.code,'1.10.49');assert.equal(saves,0);
 confirmed=true;unsaved=true;await api.updateAndReload(old.code,'1.10.49');assert.equal(reloads,0);
 unsaved=false;await api.updateAndReload(old.code,'1.10.50');assert.equal(reloads,0);
 await api.updateAndReload(old.code,'1.10.49');assert.equal(reloads,1);
})().catch(e=>{console.error(e);process.exitCode=1});
