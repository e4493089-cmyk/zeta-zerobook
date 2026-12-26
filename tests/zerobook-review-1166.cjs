const assert=require('node:assert/strict'),vm=require('node:vm'),src=require('node:fs').readFileSync(__dirname+'/../zerobook.user.js','utf8').replace(/\r\n/g,'\n');
let writes=0;const events=[],ctx={CARRIER_START:'<!-- ZETA_LOCAL_MEMORY_V1\n',CARRIER_END:'\nZETA_LOCAL_MEMORY_END -->',pluginPayload:()=>false,carrierAttachment:()=>false,journalTextTarget:x=>x,carrierStep:(id,stage,d)=>events.push(d),memoryDiag:()=>{},set:async()=>{writes++},now:()=>1};
vm.createContext(ctx);
for(const n of ['manualCardRange','sameBubbleText','sameSpeaker','hasCarrierMetadata','sameMultiCarrier','sameCarrierPart','carrierDifference','carrierTextDiff','verifyCarrierPart']){
 const i=src.search(new RegExp('^  (?:async )?function '+n+'\\(','m'));assert(i>=0);
 vm.runInContext(src.slice(i,src.indexOf('\n  }',i)+4),ctx);
}
(async()=>{
 const raw=JSON.stringify({summary:'"cards":[{}]',cards:Array.from({length:11},(_,i)=>({i,refs:[1],note:'}[]'}))});
 assert.equal(JSON.parse(raw.slice(...ctx.manualCardRange(raw,11))).i,10);
 assert.equal(ctx.manualCardRange(raw,12),null);
 const part=text=>({type:'TEXT',position:'LEFT',speakerName:'private',text});
 const verify=(contents,parts,text=parts.map(p=>p.text).join('\n'))=>ctx.verifyCarrierPart({contents},{layout:6,parts,original:parts.map(p=>p.text).join('\n')},text,{},'verify-read');
 const one=part('one'),body='x'.repeat(90),orig=[one,part(body+'\n')];
 await verify([one,part(body)],orig);assert.equal(events.at(-1).endLoss,'lf');assert.equal(writes,0);
 for(const end of [' ','\t','\n\n','!'])await assert.rejects(verify([one,part(body)],[one,part(body+end)]));
 for(const change of [{speakerName:'other'},{position:'RIGHT'},{text:'edited'},{image:'private'}])await assert.rejects(verify([one,{...part(body),...change}],orig));
 const block=ctx.CARRIER_START+'secret'+ctx.CARRIER_END;
 await assert.rejects(verify([one,part(block)],[one],'one\n\n'+block));
 assert.equal(events.at(-1).extraRole,'other-text');assert.equal(events.at(-1).extraBlock,'complete');assert.equal(events.at(-1).basePartsMatch,true);
 assert(!/private|secret/.test(JSON.stringify(events)));
})().catch(e=>{console.error(e);process.exitCode=1});
