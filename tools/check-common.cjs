// Usage: node tools/check-common.cjs ../other-worktree
// Compare both source files at the same point in the release cycle, never the generated beta.
const fs = require('node:fs'), path = require('node:path');
const other = process.argv[2];
if (!other) throw Error('Pass the other checkout directory.');
const files = [path.join(__dirname,'..'), path.resolve(other)].map(p=>fs.realpathSync(path.join(p,'zerobook.user.js')));
if (files[0]===files[1]) throw Error('Two distinct worktrees are required.');
const sources = files.map(f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n'));
if (sources.every(s=>s.includes('// ZEROBOOK_ADDON_ENGINE_BEGIN')) || sources.every(s=>!s.includes('// ZEROBOOK_ADDON_ENGINE_BEGIN'))) throw Error('Expected one stable and one beta source.');
const names = [
  'archiveSerial','handleClick','commitArchiveDraft','saveCard','deleteCard','saveState','saveRoomCheckpoint','retryRoomMutation',
  'sameBubbleText','sameMultiCarrier','sameCarrierPart','pluginTextTarget','verifyCarrierPart',
  'regularChunk','splitSlowRequest','generateVerifiedSummary','summaryVariants','memoryRequest','gptLoginFinish',
  'readUpdateDot','zbUpdateCheck','paintLauncherAlert','restoreBackup','restoreCloudBackup','mergeRoomBackup',
  'backupRestorePlan','sanitizeDetailedReport','diagnosticRecord'
];
function extract(src,name){
  const re=new RegExp('^  (?:async )?function '+name+'\\(.*$','gm');
  const found=[...src.matchAll(re)];
  if(found.length!==1)throw Error('Expected one function: '+name);
  const line=found[0][0],i=found[0].index;
  if(line.endsWith('}'))return line;
  const end=src.indexOf('\n  }',i);
  if(end<0)throw Error('Unclosed: '+name);
  return src.slice(i,end+4);
}
const changed=names.filter(n=>extract(sources[0],n)!==extract(sources[1],n));
console.log('Common functions:',names.length,'differences:',changed.length,changed.join(', '));
if(changed.length)process.exitCode=1;
