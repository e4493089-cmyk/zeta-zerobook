const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/../zerobook.user.js','utf8');
function extract(name){
 const start=source.search(new RegExp('^  (?:async )?function '+name+'\\(','m'));
 assert(start>=0,name);
 const line=source.slice(start,source.indexOf('\n',start));
 return line.endsWith('}')?line:source.slice(start,source.indexOf('\n  }',start)+4);
}
const c={hostRoomId:()=>'r',archiveSourceEpoch:1,diagReason:e=>e.message,setTimeout:fn=>fn(),now:()=>1,console};
vm.createContext(c);
for(const name of ['saveState','requestMayHaveBeenGenerated','apiTransportError','retryRoomMutation','readCloudEntry','splitBuildPart','stripFence','parseModelJson','sameBubbleText','putCarrier','reopenGrownTurn','invalidateArchive','sameSnapshot','restoreCloudBackup'])
 vm.runInContext(extract(name),c);
(async()=>{
 Object.assign(c,{SCHEMA:1,writeArchiveState:()=>{throw Error('storage-conflict')},runtimeDiag:()=>{},diagnosticPerf:()=>0});
 const stale={revision:15,updatedAt:100,rooms:{}};
 await assert.rejects(c.saveState(stale));assert.equal(stale.revision,15);assert.equal(stale.updatedAt,100);
 const aborted=c.apiTransportError('abort',{},'example',30000);assert.equal(aborted.zlmReason,'request-aborted');assert(c.requestMayHaveBeenGenerated(aborted)===false);
 let tries=0;
 const retry=()=>{if(!tries++)throw Error('storage-conflict');return 17};
 assert.equal(await c.retryRoomMutation('r',1,retry),17);
 tries=0;await assert.rejects(c.retryRoomMutation('r',1,()=>{tries++;throw Error('storage-conflict')}));assert.equal(tries,2);
 tries=0;await assert.rejects(c.retryRoomMutation('r',1,()=>{tries++;c.archiveSourceEpoch++;throw Error('storage-conflict')}));assert.equal(tries,1);
 tries=0;c.cloudRequest=()=>{if(!tries++)throw Error('network');return 'ok'};
 assert.equal(await c.readCloudEntry({},{}),'ok');
 tries=0;c.cloudRequest=()=>{tries++;throw Error('api-auth-or-key')};
 await assert.rejects(c.readCloudEntry({},{}));assert.equal(tries,1);
 const initial={revision:1,rooms:{r:{value:1}}},fresh={revision:2,rooms:{r:{value:1},b:{value:3}}};
 Object.assign(c,{getCloudSettings:()=>({}),cloudRequest:()=>({}),document:{getElementById:()=>({value:'0'})},cloudItems:[{slot:'slot'}],decryptCloudBackup:()=>({format:'zeta-memory-backup-v2',state:{rooms:{r:{value:2}}}}),cloudSlot:()=>'slot',zlmConfirm:()=>true,status:()=>{},mergeRoomBackup:(a,b)=>({...a,rooms:{...a.rooms,...b.rooms}})});
 let writes=0;c.getState=()=>writes?fresh:initial;c.saveState=s=>{if(!writes++)throw Error('storage-conflict');assert.equal(s.rooms.b.value,3)};
 await c.restoreCloudBackup();assert.equal(writes,2);
 writes=0;fresh.rooms.r.value=4;await assert.rejects(c.restoreCloudBackup());assert.equal(writes,1);
 const large='x'.repeat(18000),timeout={zlmRepeatedTimeout:true};
 assert.equal(JSON.stringify(c.splitBuildPart({next:1,parts:[[1],[2,3,4]]}).parts),'[[1],[2,3],[4]]');
 const fence=String.fromCharCode(96).repeat(3),block=fence+'JSON\n{"summary":"ok"}\n'+fence;
 assert.equal(c.parseModelJson('result\n'+block+'\nend').summary,'ok');
 assert.throws(()=>c.parseModelJson(block+'\n'+block));assert.throws(()=>c.parseModelJson('{"summary":'));
 assert(c.sameBubbleText('a\nb','a\r\nb'));assert(!c.sameBubbleText('a b','a\nb'));assert(c.sameBubbleText('hi','\n\nhi'));assert(c.sameBubbleText('hi','  hi'));assert(!c.sameBubbleText('hi ','hi'));assert(!c.sameBubbleText('h\ni','hi'));
 Object.assign(c,{archiveChanges:()=>({changed:[]}),archiveFreshRefs:()=>new Set(['a','b']),archiveTurns:rows=>rows,isOoc:()=>false,noteVersion:()=>3});
 const room={archiveLedger:{rows:[]},archiveDraft:{format:'narrative-manual',refs:['a','b'],baseVersion:1,memoryVersion:3,stale:true},cards:[],archiveCoverage:[],narrative:{updatedAt:1}};
 c.invalidateArchive(room,{rows:[{ref:'b'},{ref:'a'}]});assert(room.archiveDraft.stale);
 c.invalidateArchive(room,{rows:[{ref:'a'},{ref:'b'}]});assert(!room.archiveDraft.stale);
 room.archiveDraft.format='narrative-api';c.invalidateArchive(room,{rows:[{ref:'b'},{ref:'a'}]});assert(room.archiveDraft.stale);c.invalidateArchive(room,{rows:[{ref:'a'},{ref:'b'}]});assert(!room.archiveDraft.stale,'a finished summary comes back when the source is back');
 room.narrative.updatedAt=2;room.archiveDraft.stale=true;c.invalidateArchive(room,{rows:[{ref:'a'},{ref:'b'}]});assert(room.archiveDraft.stale,'but not over a newer summary');
 let reads=[],puts=0;
 Object.assign(c,{crypto:{randomUUID:()=>1},encoder:new TextEncoder(),carrierWire:(_,x)=>x,mixedWrite:()=>({}),carrierFetch:()=>{puts++;return 'ok'},candidateFromResponse:()=> 'new',sameCarrierPart:(a,j,b)=>a===b,readCarrier:()=>reads.shift(),verifyCarrierPart:(v,j,text)=>assert.equal(v,text)});
 const j={roomId:'r',original:'old',injected:'new'};
 // The first read is the check right before the write.
 reads=['old','old','old','new'];await c.putCarrier({},j,'new');assert.equal(puts,1);assert.equal(reads.length,0);
 reads=['old','edited','new'];await assert.rejects(c.putCarrier({},j,'new'));assert.equal(reads.length,1);
 // Edited before the write: nothing is sent.
 reads=['edited','new'];await assert.rejects(c.putCarrier({},j,'new'),e=>e.zlmUntouched===true);assert.equal(puts,2);assert.equal(reads.length,1);
 reads=['new','old'];await c.putCarrier({},j,'old');assert.equal(puts,3);
 console.log('diagnostic regression checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
