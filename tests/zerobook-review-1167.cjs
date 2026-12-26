const assert=require('node:assert/strict'),vm=require('node:vm'),src=require('node:fs').readFileSync(__dirname+'/../zerobook.user.js','utf8').replace(/\r\n/g,'\n');
let puts,removed,server,events;
const ctx={CARRIER_START:'<!-- ZETA_LOCAL_MEMORY_V1\n',CARRIER_END:'\nZETA_LOCAL_MEMORY_END -->',hostRoomId:()=>1,crypto:{randomUUID:()=> 'request'},encoder:new TextEncoder(),carrierStep:(id,stage,d)=>events.push({stage,...d}),memoryDiag:()=>{},set:async()=>{},now:()=>1,carrierKey:()=> 'active',parkedCarrierKey:()=> 'parked',deleteValue:k=>removed.push(k),readCarrier:async()=>server,candidateFromResponse:v=>v,carrierFetch:async(t,u,m,b)=>{assert.equal(m,'PUT');puts++;server=t;return {...server,plugins:undefined}}};
vm.createContext(ctx);
for(const n of ['manualCardRange','sameSnapshot','pluginData','plainPluginRegistry','pluginPayload','carrierAttachment','keptAsset','journalTextTarget','mixedWrite','sameBubbleText','sameSpeaker','hasCarrierMetadata','sameMultiCarrier','sameCarrierPart','carrierDifference','carrierTextDiff','verifyCarrierPart','putCarrier','restoreCarrier']){
 const i=src.search(new RegExp('^  (?:async )?function '+n+'\\(','m'));assert(i>=0,n);
 vm.runInContext(src.slice(i,src.indexOf('\n  }',i)+4),ctx);
}
ctx.carrierWire=(j,text)=>text;
const start=src.indexOf('          const restored=await restoreCarrier(transport,j);'),end=src.indexOf('        if(desired!==j.original)',start);
assert(start>0&&end>start);
const chain=vm.runInContext('(async(transport,j,capture)=>{const assertCurrent=()=>{},reference=false,roomId=1,kind="send";if(true){'+src.slice(start,end)+'return true;})',ctx);
(async()=>{
 const raw='{"cards":[{"wrong":true}],"cards":[null,"a,b",42,false,[1,2],{"ok":"}"}]}';
 for(const [i,want] of ['null','"a,b"','42','false','[1,2]','{"ok":"}"}'].entries())assert.equal(raw.slice(...ctx.manualCardRange(raw,i+1)),want);
 const part=text=>({type:'TEXT',position:'LEFT',speakerName:'private',text});
 const registry=[{pluginId:'sample',data:{a:1}}],original='one\ntwo\n',tail='\n\n'+ctx.CARRIER_START+'secret'+ctx.CARRIER_END;
 const j={layout:6,roomId:1,messageId:'m',candidateId:'c',parts:[part('one'),part('two\n')],original,injected:original+tail,registry};
 for(const [plugins,body,ok] of [[registry,'two',true],[registry,'two\n',true],[undefined,'two',false],[[], 'two',false],[[{pluginId:'sample',data:{a:2}}],'two',false],[registry,'edit',false]]){
  events=[];removed=[];puts=0;server={plugins:registry,contents:[part('one'),part('two\n'+tail)]};
  const capture={},promise=chain({plugins,contents:[part('one'),part(body)]},j,capture);
  if(ok){assert.equal(await promise,body==='two\n');assert(removed.includes('active'));if(body==='two'){assert.match(capture.shapeDetail,/복원 완료/);assert(events.some(x=>x.detailCode==='metadata'));}}
  else{await assert.rejects(promise);assert.deepEqual(removed,[]);}
  assert.equal(puts,1);
 }
 for(const [text,state] of [['two\n','same'],['two','edge-space'],['different','different']]){
  await assert.rejects(ctx.verifyCarrierPart({plugins:registry,contents:[part('one'),part(text),part('secret')]},j,j.injected,{},'verify-read'));
  assert.equal(events.at(-1).basePartsState,state);
 }
 assert(!/private|secret/.test(JSON.stringify(events)));
})().catch(e=>{console.error(e);process.exitCode=1});
