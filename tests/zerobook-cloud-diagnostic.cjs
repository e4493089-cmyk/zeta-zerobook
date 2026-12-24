"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs");
const src=fs.readFileSync(__dirname+"/../zerobook.user.js","utf8").replace(/\r\n/g,"\n");
function part(a,b){
 const i=src.indexOf(a),j=src.indexOf(b,i+1);
 assert(i>=0&&j>i,a);return src.slice(i,j);
}
const schema=part("  const DIAG_EVENTS=","  // ZEROBOOK_REPORT_SCHEMA_END");
const sanitize=Function("ZEROBOOK_VERSION",schema+"\nreturn sanitizeDetailedReport;")("1.2.3");
const marker="FAKE_SECRET_FOR_DIAGNOSTIC_TEST";
const data={event:"ui-error",at:"2026-12-21T04:52:38.145Z",reason:"http-400",message:marker,
 token:marker,apiKey:marker,code:marker,responseText:marker,user:marker,ai:marker,authorization:marker,url:"https://example.invalid/?code="+marker};
const frame={environment:data,metrics:data,runtime:[data]};
const clean=sanitize({...frame,entries:[data],snapshot:data,frames:[frame]});
assert.equal(clean.entries[0].reason,"http-400");
assert.equal(clean.frames[0].runtime[0].event,"ui-error");
assert(!JSON.stringify(clean).includes(marker));
const reportApi=Function(part("  function failureDigest(","  async function sendDiagnosticReport(")+"return {diagnosticNote,legacyDiagnosticPayload}")();
const model="chatgpt/gpt-6.1-sol";
const report=sanitize({...frame,snapshot:{model:"gemini/gemini-3.5-flash-lite"},frames:[],entries:[{...data,model,event:"summary-api-error",reason:"model-not-found",status:400}]});
assert.equal(report.entries[0].model,model);
for(const description of [reportApi.diagnosticNote(report,""),reportApi.legacyDiagnosticPayload(report,"").description]){
 assert(description.includes(model)&&description.includes(report.snapshot.model));
 assert(description.includes("모델 사용 불가")&&!description.includes(marker));
}
for(const unsafe of ["chatgpt/sk-12345","openai/"+marker,"openrouter/x/AIza12345","gemini/gemini-hello world","openai/https://example.invalid"]){
 assert.equal(sanitize({...report,snapshot:{model:unsafe}}).snapshot.model,undefined);
}
const functions=["archiveCodec","archiveBackupBlob","archiveBackupText","deriveKey","encryptCloudBackup","decryptCloudBackup"].map(name=>part("  async function "+name+"(","\n  }")+"\n  }").join("\n");
const base64=part("  const toB64 =","  const fromB64 =")+part("  const fromB64 =","\n");
const {encrypt,decrypt}=Function("crypto","encoder",base64+"\n"+functions+"\nreturn {encrypt:encryptCloudBackup,decrypt:decryptCloudBackup}")(
 require("node:crypto").webcrypto,new TextEncoder());
(async()=>{
 const backup={format:"zeta-memory-backup-v2",scope:"room",roomId:"demo",state:{rooms:{demo:{roomId:"demo",roomName:"가상 대화"}}}};
 const password="Local-only test password";
 const env=await encrypt(backup,password);
 assert.deepEqual(await decrypt(env,password),backup);
 await assert.rejects(decrypt(env,"different password"),/암호/);
 await assert.rejects(decrypt({...env,data:env.data.slice(0,-8)},password),/암호|손상/);
 await assert.rejects(decrypt({...env,format:"invalid"},password),/형식/);
 console.log("Cloud roundtrip, damaged input and redacted diagnostic records passed");
})().catch(e=>{console.error(e);process.exitCode=1});
