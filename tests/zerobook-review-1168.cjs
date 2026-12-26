// Fictional data only. A numbered card error in a pasted result asks for that card to be fixed; a bubble-count stop keeps its reason.
const assert=require('node:assert/strict'),src=require('node:fs').readFileSync(__dirname+'/../zerobook.user.js','utf8').replace(/\r\n/g,'\n');
const fn=n=>{const i=src.search(new RegExp('^  function '+n+'\\(','m'));assert(i>=0,n);return src.slice(i,src.indexOf('\n  }',i)+4);};
const enums={reason:['source-changed-or-mismatch','other']};
const T=Function('DIAG_ENUMS','HTTP_ERROR_TEXT','ERROR_REASON_TEXT','CARD_TYPES',['diagReason','errorDetails','validationFailure','validateEvidenceCard','parseLoreCards'].map(fn).join('\n')+';return {diagReason,errorDetails,validationFailure,parseLoreCards}')(enums,{},{},{lore:1,event:1});
const good={type:'lore',title:'가상',body:'가상 설명',keywords:'가상',source:[1]},stage='검증 및 저장';
const caught=f=>{try{f()}catch(e){return e}assert.fail('no error')};
for(const [bad,reason] of [[{keywords:3},'카드 내용 확인'],[{body:''},'카드 내용 확인'],[{title:''},'카드 내용 확인'],[{source:[9]},'카드 내용 확인'],[{type:'state'},'로어북 종류 확인']]){
  const e=caught(()=>T.parseLoreCards([good,{...good,...bad}],['r1'])),d=T.errorDetails('',e,stage);
  assert.equal(e.zlmValidation.cardIndex,2);assert.equal(d.reason,reason);assert.match(d.help,/해당 카드(?:의 type을|를) 고친 뒤/);
  assert.doesNotMatch(T.errorDetails('',e,'자동 요약').help,/해당 카드/,'an API result is not hand-edited');
}
const note=caught(()=>T.validationFailure('updates',3,'body','가상'));assert.match(T.errorDetails('',note,stage).help,/해당 카드를 고친 뒤/);
const list=caught(()=>T.parseLoreCards({},['r1']));assert.doesNotMatch(T.errorDetails('',list,stage).help,/해당 카드/,'no card to point at');
const at=src.indexOf('if(difference==="parts")throw '),line=src.slice(at,src.indexOf('\n',at));assert(at>0);
const e=caught(()=>Function('difference','notice',line)('parts','말풍선 수가 달라 같은 답변을 덮어쓰지 않아요.'));
assert.equal(T.diagReason(e),'source-changed-or-mismatch');assert.equal(e.carrierDifference,'parts');
console.log('review 1168 ok');
