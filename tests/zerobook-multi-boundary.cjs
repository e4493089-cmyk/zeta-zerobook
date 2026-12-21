const assert=require('node:assert/strict'),vm=require('node:vm'),src=require('node:fs').readFileSync(__dirname+'/../zerobook.user.js','utf8');
const events=[],ctx={CARRIER_START:'<!-- ZETA_LOCAL_MEMORY_V1\n',CARRIER_END:'\nZETA_LOCAL_MEMORY_END -->',pluginPayload:()=>false,carrierAttachment:()=>false,hasCarrierMetadata:()=>false,journalTextTarget:x=>x,carrierStep:()=>{},memoryDiag:(id,event,data)=>events.push(data),set:async()=>{},now:()=>1};
vm.createContext(ctx);
for(const name of ['carrierEscapeComment','sameBubbleText','sameSpeaker','sameMultiCarrier','sameCarrierPart','carrierDifference','carrierTextDiff','verifyCarrierPart']){
 const i=src.search(new RegExp('^  (?:async )?function '+name+'\\(','m'));assert(i>=0);
 const line=src.slice(i,src.indexOf('\n',i));
 vm.runInContext(line.endsWith('}')?line:src.slice(i,src.indexOf('\n  }',i)+4),ctx);
}
(async()=>{
 assert(!ctx.carrierEscapeComment('a\n  @Alice: b\n\t@Bob: c').includes('@'));
 for(const count of [2,3,5]){
  const parts=Array.from({length:count},(_,i)=>({type:'TEXT',position:'LEFT',speakerName:'name'+i,text:'private'+i}));
  const original=parts.map(p=>'@'+p.speakerName+': '+p.text).join('\n'),j={original,layout:6,parts};
  const block=ctx.CARRIER_START+'x'.repeat(7388)+ctx.CARRIER_END,expected=original+'\n\n'+block;
  const value={contents:structuredClone(parts)};value.contents.at(-1).text+='\n'+block;
  assert(ctx.sameCarrierPart(value,j,expected));
  assert(ctx.sameCarrierPart({contents:[...parts,{type:'TEXT',position:'NARRATOR',text:block.replaceAll('\n','\r\n')}]},j,expected));
  value.contents[0].text+='a';
  await assert.rejects(ctx.verifyCarrierPart(value,j,expected,{},'verify-read'));
  assert.equal(events.at(-1).diffPart,1);assert.equal(events.at(-1).expectedRows,count);
  value.contents[0].text=parts[0].text;value.contents[1].speakerName='other';
  await assert.rejects(ctx.verifyCarrierPart(value,j,expected,{},'verify-read'));
  assert.equal(events.at(-1).detailCode,'speaker');assert.equal(events.at(-1).diffPart,2);
  value.contents[1].speakerName=parts[1].speakerName;value.contents.at(-1).text=value.contents.at(-1).text.slice(0,-1);
  assert(!ctx.sameCarrierPart(value,j,expected));
  assert(!JSON.stringify(events).includes('private'));
 }
})().catch(e=>{console.error(e);process.exitCode=1});
