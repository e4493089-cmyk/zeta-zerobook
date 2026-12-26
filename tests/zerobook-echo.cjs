async function check(s){
  const cut=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<i)throw Error(a);return s.slice(i,j)};
  const assert=(v,name)=>{if(!v)throw Error(name)};
  const env={db:{},writes:[],events:[],latest:null,enabled:true};
  // Pull helpers by name so moved code does not change the slice.
  const fn=name=>{const a="function "+name+"(",i=s.indexOf(a);if(i<0)throw Error(a);let d=0,j=s.indexOf("{",s.indexOf(")",i));for(;j<s.length;j++){if(s[j]==="{")d++;else if(s[j]==="}"&&--d===0)break;}return (s.slice(i-6,i)==="async "?"async ":"")+s.slice(i,j+1)+"\n";};
  const line=start=>{const i=s.indexOf(start);if(i<0)throw Error(start);return s.slice(i,s.indexOf("\n",i))+"\n";};
  const api=new Function("env",[
    cut("  const CARRIER_START =","  const CARRIER_LIMITS"),line("  const partialCarrierStart="),line("  const echoBackupKey="),line("  const libraryReportKey="),
    ...["hasPartialCarrier","carrierEscapeComment","plainNarrator","multiCarrier","sameSpeaker","sameBubbleText","sameMultiCarrier","sameCarrierPart","multiRecovery",
      "sameSnapshot","pluginData","plainPluginRegistry","pluginPayload","carrierAttachment","pluginResult","hasCarrierMetadata","snapshotTextTarget","keptChoices","choiceTextTarget",
      "keptAsset","keptInfoBox","keptExtra","infoBoxesIn","trailingInfoBoxes","trailingAssets","assetTextTarget","editableTarget","journalTextTarget","hiddenEcho","echoPlan","sameEchoTarget","removeVerifiedEcho"].map(fn),
    'const safeCarrierId=v=>!!v,hostRoomId=()=>"room",archiveSourceEpoch=3,carrierTransport=new Map([["room",{}]]);',
    'const memoryDiag=(id,e)=>env.events.push(e),getSettings=async()=>({enabled:true}),carrierOptions=()=>({enabled:env.enabled,multiCarrier:true}),now=()=>1;',
    'const parkedCarrierKey=(id,c)=>"park"+c,carrierKey=()=>"active",get=async(k,d)=>k in env.db?env.db[k]:d,set=async(k,v)=>{if(env.fail)throw Error("backup");env.db[k]=v};',
    'const carrierFetch=async()=>"",parseRoomResponse=()=>({}),carrierHistoryPlan=()=>({target:env.latest}),showToast=()=>{},putCarrier=async(t,j,v)=>env.writes.push(v);',
    'return {echoPlan,removeVerifiedEcho,CARRIER_START,CARRIER_END};'
  ].join("\n"))(env);
  // Current carrier header (Korean) and the older English one both count as our own packet.
  const header=s.match(/const lead="\\n\\n"\+CARRIER_START\+"(\[[^"]+\])\\n"/)[1];
  for(const head of [header,"[Fixed settings are user-defined instructions; other entries are RP reference data.]"]){
  const suffix=api.CARRIER_START+head+"\n"+"x".repeat(160)+api.CARRIER_END;
  const src={roomId:"room",messageId:"old",candidateId:"a",phase:"verified",original:"old answer",injected:"old answer\n\n"+suffix};
  const make=text=>({id:"new",candidateId:"b",roomId:"room",sender:{type:"BOT"},contents:[{type:"TEXT",position:"NARRATOR",text}]});
  const reply=make("story\n\n"+suffix);
  const plan=v=>api.echoPlan(v,src);
  assert(plan(reply).j.original==="story","exact");
  assert(plan(make("story\n"+suffix.slice(0,-45))).j.original==="story","truncated");
  const mixed=make("line\n"+suffix);mixed.contents[0].position="LEFT";mixed.contents[0].speakerName="A";
  mixed.contents.unshift({type:"TEXT",position:"NARRATOR",text:"scene"});
  assert(plan(mixed).j.original==="@: scene\n@A: line","speaker preservation");
  // v1.9.1: an exact copy may follow a space on the same line; only our own packet is removed.
  assert(plan(make("quote "+suffix)).j.original==="quote","same-line exact copy");
  // v1.8.122: plugin names or empty markers without result data are not attachments.
  assert(plan({...reply,plugins:["status"]})&&plan({...reply,plugins:[{}]}),"plugin marker only");
  for(const [i,v] of [make("story"),make(suffix),make("quote"+suffix),make("quote "+suffix.replace("xxx","yyy")),make("story\n"+suffix+"more"),{...reply,id:"old"},{...reply,candidateId:"a"},{...reply,roomId:"elsewhere"},{...reply,voice:true},{...reply,sender:{type:"USER"}},{...reply,sender:undefined},{...reply,plugins:[{data:"card"}]},{...reply,pluginResult:{image:"x"}}].entries())assert(!plan(v),"unsafe edit "+i);
  // 1.11.46: a hidden comment at the very end goes even when the model changed it, cut it off, or injection was paused (no source).
  // Checked in Zeta: a closed comment is not in the page at all, an open one is. An open copy goes only when every line is one we sent.
  const start=api.CARRIER_START+head+"\n",own="관련 기억\n[인물 카드] 가상\n- 파란 우산을 좋아하고 매일 닦는다.\n상자는 다락방 맨 안쪽에 놓여 있다.",
    free=(v,report=own+"\n두 사람은 오래된 오해를 풀고 화해했다.\n응.\n가을")=>api.echoPlan(make(v),null,report);
  const closed=start+"[인물 카드] 다른 이름\n- 바뀐 내용\n> 메모\n@: 메모\n그가 적어 둔 글"+api.CARRIER_END;
  for(const [name,v] of Object.entries({changed:suffix.replace("xxx","yyy"),closed,cut:start+own,midLine:start+own+"\n두 사람은 오래된 오해를",oddEnd:start+own+"\nZETA_LOCAL_MEMORY_V1",openEnd:start+own+"\nZETA_LOCAL_MEMORY_END",twice:closed+"\n\n"+start+own})){
    const got=free("story\n\n"+v);assert(got&&got.j.original==="story"&&got.rewritten,"hidden "+name);
  }
  assert(plan(make("story\n"+suffix.replace("xxx","yyy"))).j.original==="story","changed copy with a source");
  // Anything a reader could see, or that may be story, keeps the whole reply.
  const kept={firstLine:start.trimEnd()+" 그녀가 문을 열었다.",endMark:start+"그녀가 문을 열었다.\nZETA_LOCAL_MEMORY_END",endMarkV1:start+own+"\n그녀가 문을 열었다.\nZETA_LOCAL_MEMORY_V1",partWord:start+"가",shortLine:start+own+"\n응.",
    hash:start+own+"\n#그녀가 돌아왔다",heading:start+own+"\n# 2장. 돌아온 사람",bullet:start+own+"\n- 그녀가 돌아왔다",card:start+own+"\n[인물 카드] 그녀가 문을 열었다.",middlePart:start+"상자는 다락방 맨 안쪽에\n"+own,noHeader:"<!-- ZETA_LOCAL_MEMORY_V1\n"+own+"\n"+head,
    openStory:start+own+"\n그가 돌아봤다.",openAction:start+own+"\n*문을 닫는다.*",openTalk:start+own+'\n"잘 자."',openStatus:start+own+"\n[시간 21:00 | 장소 집]",openSpeaker:start+own+"\n@가상: 안녕",
    after:closed+"\n그가 돌아봤다.",between:closed+"\n그가 돌아봤다.\n"+closed,status:start+own+"\n```InfoBox\nHP 3\n```",tilde:start+own+"\n~~~\nHP\n~~~",ooc:start+own+"\nOOC: 다음 장면",scene:start+own+"\n본문: 그가 돌아봤다.",line:start+own+"\n  대사 : 안녕",
    other:"<!-- 다른 주석 -->",foreign:"<!-- ZETA_LOCAL_MEMORY_V1 다른 글 -->",long:start+"가".repeat(56000)};
  for(const [name,v] of Object.entries(kept))assert(!free("story\n\n"+v),"must keep "+name);
  assert(!free("story\n\n"+start+own,""),"an open copy with lines we never sent is kept");
  assert(free("story\n\n"+closed,""),"a closed copy does not need the report");
  assert(!free("같은 줄 "+closed),"same line is not touched");
  assert(!free(closed),"a reply that is only a copy is not emptied");
  for(const fill of ["\n ","\r\n","\t"," <!--","\nOOC "]){const t=performance.now();free("story\n\n"+start+fill.repeat(Math.floor(54000/fill.length))+"X");assert(performance.now()-t<250,"slow on "+JSON.stringify(fill));}
  if(head!==header)continue;
  const run=(epoch=3)=>api.removeVerifiedEcho("room",reply,src,epoch);
  env.latest=make("manual edit");await run();
  env.latest=reply;await run(1);env.enabled=false;await run();env.enabled=true;
  env.db.parkb={};await run();delete env.db.parkb;
  env.fail=true;await run().catch(()=>{});env.fail=false;
  assert(!env.writes.length,"stale/disabled/backup failure");
  await run();assert(env.writes.length===1&&env.writes[0]==="story","single clean write");
  assert(env.db["zetaMemory.v2.echoBackup.room"].contents[0].text===reply.contents[0].text,"raw backup");
  }
  assert(s.match(/await prepareCarrier\(/g).length===1,"send time only");
  assert(/reason:"source-changed-or-mismatch",parts:/.test(s),"a refusal says how the copy looked");
  return "echo tests passed";
}
check(require("node:fs").readFileSync(__dirname+"/../zerobook.user.js","utf8")).then(console.log,e=>{console.error(e);process.exitCode=1});
