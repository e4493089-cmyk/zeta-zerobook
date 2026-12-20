const assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(__dirname+'/../zerobook-ios-loader.user.js','utf8');
const core=fs.readFileSync(__dirname+'/../zerobook.user.js','utf8');
const section=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i);return src.slice(i,j)};
let confirmed=true,saves=0,reloads=0,unsaved=false;
const api=Function('sourceVersion','refreshCache','confirm','location','notice',
 'const frame=false,MIN_COMPAT_CORE="1.8.101",UPDATE_INTERVAL=21600000;'+
 section('function compareVersions','function requestCompat')+
 section('function needsCoreUpdate','function execute(code)')+
 'return {needsCoreUpdate,updateAndReload}')(x=>x,async()=>{saves++;return {version:'1.9.35',unsaved}},()=>confirmed,{reload(){reloads++}},()=>{});
const old={code:'1.9.34',checkedAt:Date.now()};
assert(api.needsCoreUpdate(old,''));
old.foregroundCheck=1;
assert(!api.needsCoreUpdate(old,'1.9.34'));
assert(api.needsCoreUpdate(old,'1.9.35'));
assert(api.needsCoreUpdate({...old,checkedAt:Date.now()-21600000},''));
assert(src.indexOf('cached=await refreshCache(cached)')<src.indexOf('if(!execute(cached.code))'));
assert(core.includes('void __zerobookUpdateV1(ZBU.latest)'));
assert(core.includes('ios?18e5:ZBU.gap'));
(async()=>{
 confirmed=false;await api.updateAndReload(old.code,'1.9.35');assert.equal(saves,0);
 confirmed=true;unsaved=true;await api.updateAndReload(old.code,'1.9.35');assert.equal(reloads,0);
 unsaved=false;await api.updateAndReload(old.code,'1.9.36');assert.equal(reloads,0);
 await api.updateAndReload(old.code,'1.9.35');assert.equal(reloads,1);
})().catch(e=>{console.error(e);process.exitCode=1});
