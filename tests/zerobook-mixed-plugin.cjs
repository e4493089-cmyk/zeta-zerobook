const assert=require('node:assert/strict'),src=require('fs').readFileSync(__dirname+'/../zerobook.user.js','utf8');
const names='pluginData pluginResult plainPluginRegistry pluginPayload carrierAttachment keptAsset keptInfoBox keptExtra trailingAssets assetTextTarget mixedPluginContents pluginTextTarget mixedWrite unchangedResults sameSnapshot journalTextTarget sameBubbleText sameSpeaker sameMultiCarrier sameCarrierPart plainNarrator multiCarrier hasCarrierMetadata'.split(' ');
const code=names.map(name=>{const i=src.indexOf('function '+name+'(');assert(i>0,name);const line=src.slice(i,src.indexOf('\n',i));return line.endsWith('}')?line:src.slice(i,src.indexOf('\n  }',i)+4)}).join('\n');
const api=Function('const CARRIER_START="START",CARRIER_END="END";'+code+';return {'+names.join(',')+'}')();
const text={type:'TEXT',position:'NARRATOR',text:'대화'},plugin={type:'PLUGIN',pluginId:'test',data:{value:7}};
for(const contents of [[text,plugin],[plugin,text],[text,plugin,{...text,position:'LEFT',speakerName:'A'}]]){
 const reply={contents},target=api.pluginTextTarget(reply);
 assert(!api.carrierAttachment(target));
 const multi=target.contents.length>1,part=multi?api.multiCarrier(target):api.plainNarrator(target);
 const j={...part,original:multi?part.original:part.text,layout:multi?6:5,mixedParts:contents};
 const injected=j.original+' memory',written=api.mixedWrite(j,injected);
 assert.deepEqual(written.contents[contents.indexOf(plugin)],plugin);
 assert(api.sameCarrierPart(written,j,injected));
 assert(api.sameCarrierPart(api.mixedWrite(j,j.original),j,j.original));
 assert(!api.sameCarrierPart(target,j,injected));
 const changed=structuredClone(written);changed.contents[contents.indexOf(plugin)].data.value++;
 assert(!api.sameCarrierPart(changed,j,injected));
}
assert.equal(api.mixedPluginContents({contents:[plugin]}),null);
assert.deepEqual(api.mixedWrite({},'text'),{});
