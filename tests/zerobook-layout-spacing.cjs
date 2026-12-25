const assert=require('node:assert/strict');
const raw=require('node:fs').readFileSync(__dirname+'/../zerobook.user.js','utf8'),src=raw.replaceAll('${FOLDS}',raw.match(/const FOLDS="([^"]+)"/)[1]);
for(const scope of ['.zlm-tab-page>details','.zlm-setting-group>details','.zlm-panel>details','.zlm-library-disclosures>details','.zlm-compact-details']){
  const rules=src.match(/#zlm-overlay :is\([^{}]+\)\:not\(\.zlm-card-options\)[^{}]*\{[^}]+\}/g).filter(r=>r.includes(scope));
  assert(rules.some(r=>r.includes('border-radius:var(--zlm-card-radius)!important')&&r.includes('margin:0!important')),scope);
  assert(rules.some(r=>r.includes('>summary{')&&r.includes('white-space:normal!important')&&r.includes('max-height:none!important')),scope);
  assert(rules.some(r=>r.includes('[open]>summary')&&r.includes('border-bottom')),scope);
  assert(!rules.some(r=>r.includes('max-height:44px!important')),scope);
}
assert(!/#zlm-overlay:is\(\.zlm-(?:library-disclosures|tab-page>|setting-group|meta)/.test(src));
assert(src.includes('#zlm-overlay :is(.zlm-meta,.zlm-setting-hint,.zlm-note,.zlm-summary-state):empty'));
assert(src.includes('#zlm-overlay [hidden]{display:none!important}'));
