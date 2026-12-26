# 코드 설명 모음

`zerobook.user.js` 본체에서 `(+)`가 붙은 주석의 전체 내용이다. 본체 용량을 줄이려고 첫 문장만 코드에 남겼다(1.11.9). 각 항목의 첫 줄은 주석 바로 아래에 있던 코드다. 그 코드를 고칠 때는 여기 설명도 같이 확인하고 고친다.

- `if(!globalThis.__ZLM_TEST__){`
  The loader and standalone install may live in different isolated worlds. Claim this document synchronously without modifying other scripts' globals.
- `else if(k==="requestId"&&typeof v==="string"&&/^q[0-9a-z]{4,12}$/.test`
  Structure only: an uppercase content type token and sorted key names, never values. A short random token that ties one request's start, retries and result together; never derived from a room, user or text.
- `async function verifyGMWrite(kind,key,value,snapshot){`
  A manager that acknowledges a write but does not keep it (seen on mobile browsers) made saved memories and notes silently revert on reload while the screen said "saved". Read the value back; only an older or different value fails.
- `const INITIAL_LADDER=[30000,50000,80000,120000,160000,200000];`
  ---- First full summary: how much one request may carry ------------------------------------------------------ initialChunk: 0 = automatic, otherwise the wished turns per request (5-1000). It only applies to the first full summary and file import; the regular summary interval is a separate setting.
- `const modelMeta=new Map(),MODEL_META_KEY="zetaMemory.v2.modelMeta",MOD`
  Context window (tokens) per connection. Unknown models get the small, safe window. Context and output limits come from the real model id, never from the provider name alone. An id that is not recognised gets the conservative 128k / profile output instead of a large-window guess. OpenRouter publishes the real numbers; they are fetched once, cached for a day and override the id rules (modelMeta).
- `function modelIdRules(provider,id){`
  Priority: 1) numbers the provider itself publishes (modelMeta: OpenRouter list, Gemini models.get, Claude models.get), 2) this table of exact ids read from official pages (2026-12-22; docs/MODEL_LIMITS.md has every source), 3) the conservative default. [connection, exact ids, input tokens, output tokens we request]. A new, preview, experimental or dated id that is not listed is never guessed from its generation number or name.
- `const MODEL_META_KEY2="zetaMemory.v2.modelMeta2",MODEL_META_RETRY=6000`
  OpenRouter: one public list a day. Gemini and Claude: one free "get model" call per model a day with the saved key (it is not an AI call and costs nothing). Every entry remembers WHEN it was fetched (memory and storage alike), so a tab that stays open past 24 hours asks again. A failure keeps the last good value and waits MODEL_META_RETRY before the next try (a different key counts as a new connection and is tried at once); a bad answer never overwrites a good cache; simultaneous callers for one model share a single request. The id table stays in place underneath all of this.
- `function initialCaps(modelKey,chunkTurns=0,narrativeChars=20000){`
  A character is counted as a whole token (Korean is usually cheaper, Claude is not). Automatic sizing plans half of the window; a size the user asked for may use three quarters. Nothing larger is ever sent.
- `function cleanCopiedText(value){`
  Only complete, bounded internal blocks are removed from copy arguments. Preserve normal whitespace, ordinary OOC, and unmatched marker text.
- `if(installClipboardCleaner(W,cleanCopiedText,typeof exportFunction==="`
  Stay/Tampermonkey can access the page directly. The iOS isolated relay exposes only fetch/document/location, so install a tiny page-only hook.
- `function safeInjectedOoc(value){`
  A literal narrator delimiter inside a USER payload is parsed as a new bubble by Zeta. Keep the stored user text unchanged; encode only the injected wire representation.
- `let webLocksUnusable=false;`
  Firefox may refuse a Promise made in the userscript sandbox when the page's Web Locks code reads its `then` ("Permission denied to access property then", Android Firefox + Tampermonkey, v1.9.20 report). Hold the lock with a Promise made in the page when the browser allows it. If the lock still cannot be used, run the work without the cross-tab lock: archive writes keep their revision check, and the error no longer blocks every save and every injection.
- `const codeUrl="https://raw.githubusercontent.com/e4493089-cmyk/zeta-ze`
  Copy the Apps Script source directly; fetched once when the guide opens so the copy still runs inside the click. If the clipboard is refused, show it to copy by hand.
- `const GPT_AUTH="https://auth.openai.com",GPT_API="https://api.openai.c`
  ChatGPT subscription sign-in: OAuth with PKCE as a local agent. The sign-in page sends the browser to a local address nothing listens on; the user pastes that address back. Tokens live in the secrets store.
- `const used=/^(?:insufficient_quota|enforced_spend_limit_reached)$/.tes`
  Which kind of refusal it was, as one of the fixed codes the report already knows, never the provider's words. Claude answers a spent balance or a reached spend limit with 400 invalid_request_error, so the type alone cannot tell them apart.
- `function requestMayHaveBeenGenerated(error){return (!error?.zlmHttp||[`
  One rule for every automatic resend. A request that was sent and then ended with no HTTP answer after the first seconds may be running (and billed) on the server: it is never sent again on its own. Only a connection that failed within seconds, before anything could have been processed, may be retried once. HTTP 504 and 524 are written by a gateway that stopped waiting, so after 20 seconds they count the same; a quick 504 and every 408 or 503 are still retried (1.11.48).
- `function promptOverWindow(prompt,model,job){`
  The finished prompt (instructions, earlier summary, people/relations/world context, evidence, schema and the conversation itself) plus the room kept for the answer must fit the model window. Characters count as tokens.
- `function withLoreNote(message,note,lore){`
  After the first build finishes, run the automatic lorebook pass once over the latest turns, so a new room does not wait another summary interval for its first cards. A failure here never touches the finished build. One number for the user: what the build itself wrote and what this pass added are counted together.
- `async function autoStartFirstBuild(id,room,cfg,keys){`
  Opt-in: a new room's first build starts by itself once a summary interval of turns is there. Once per room, only when the whole conversation fits one request, never retried. Returns null when the usual "new room" message applies.
- `const KO_SURNAMES="김이박최정강조윤장임한오서신권황안송전홍고문양손배백허유남심노하곽성차주우구나류진변천석채";`
  Keyword matching that respects Korean word edges: a name matches before a particle (민지는, 민지와) or after a family name (김민지), but not inside another word (자민지, 민지아빠). Latin keys need non-alphanumeric edges.
- `function carryKnowledge(old,u,turns){`
  Models list only the people of the new scene. A name they left out keeps what the record already said about it, so the update itself is not lost. Names the update does mention are never touched. Two exceptions: the current state takes the new scene's knowers as they are, and a secret (knowledge) never gets an unmentioned knower added to its new text - updateRisk still sends that one to review.
- `const PROMPT_TRIM_EMPTY_CONTEXT=true;`
  PROMPT_TRIM_EMPTY_CONTEXT: the first part of a build has no stored records and, usually, no correction turns, so the paragraph about correcting stored records is left out there (about 1,000 of 6,600 characters). Set false to restore it.
- `function consolidationTarget(max,floor=0){return Math.min(max-200,Math`
  Where a full summary is condensed to. Both prompts that ask for a rewrite use this one number; it has to leave real room under the 85% append threshold, otherwise every following update needs another full rewrite.
- `function applyStoryFixes(base,fixes,correction,room){`
  Corrections change single sentences of the saved story; everything else in it stays as it is (1.10.101). A sentence that comes back much shorter or longer, or that is in the story twice, is left alone and counted as missed.
- `function jsonProblem(raw){`
  Model and imported JSON: drop a BOM and a code fence, then parse. Why a pasted result cannot be read, in words the person can act on. Wording only: what is accepted does not change.
- `function compactPrompt(text){`
  Sentences whose meaning another sentence of the same prompt already states (checked sentence by sentence against the full rewrite and append prompts). Set `on` to false to send the original text again.
- `const LORE_AUTO_RETENTION=3;`
  Defaults for cards the AI makes: they stay for the turn that called them and two more, answer to their own title, and do not wake up on everyday words. Cards already saved and cards written by hand are not changed.
- `const LORE_UPDATE_MAX_OPS=8;`
  ---- automatic lorebook update (runs right after a summary is saved) ---- The model sees the newly summarized turns and a short index of existing lorebook cards, and answers with changes only. add: new card. update: extend a card the AI itself made. disable: switch such a card off. Locked cards, hand-written cards and cards from other sources are never touched; risky changes are not applied.
- `function loreCorrectionCandidates(room,turns,skip=null){`
  The player's correcting turns, and the editable cards most likely to hold the wrong fact (words of the correction found in title/keywords/body; title hits count double). Pure: the model still decides; this only points at them. Turns in skip were already sent as corrections and answered, so they no longer ask for a change.
- `const LORE_FIX_TRIES=2,loreFixKey=id=>"zetaMemory.v2.loreFix."+id;`
  A correction is settled once a card change cites it, or after it was sent twice without one. Editing the message gives it a new ref, so an edited correction is sent again.
- `function parseLoreJson(raw){`
  Same strict parser as everywhere. Only when the first parse fails: raw line breaks and tabs inside a quoted value are escaped, and a comma before a closing } or ] outside quotes is dropped. Words before and after the one object are left out; a second object or any other bracket there means the answer is refused. Nothing is added, closed or guessed. A bare list is repaired the same way, but only when nothing stands before or after it (1.11.49). The one thing added is the missing first quote of a field name (`,text":` seen live from Gemini Flash-Lite), where no other reading is possible (1.11.50).
- `function loreUpdateRisk(old,next,correction=false){`
  Held back when over half of the text is gone, unless it cites a correcting turn. Any other shrink is applied, reported and covered by the undo snapshot.
- `const guardedNote=c=>["notKnows","hiding","uncertain","suspects","mist`
  correction: true/false for all items, or the set of correcting turn numbers (then only items citing one count). Places, objects and world rules may live in both libraries: only lorebook cards are injected between full blocks. A note that says who does not know, hides, doubts or mistakes something stays the only copy - a lorebook card cannot say that.
- `function tellsNote(note,card,names){`
  Two shared words are enough when the note's title names the card. The same source turn alone needs three: one turn often holds the secret and an everyday plan side by side.
- `const off=new Set(),notes=visible.filter(c=>noteKind(c)&&c.type!=="ooc`
  While a note is held back because the speaker does not know it (or its source is being re-checked), the automatic lorebook card of the same name waits too. Hand-written and locked cards are the user's choice. A note switched off is not told either, so it keeps guarding its secret as it did while it was on.
- `const lightCount=4,lightChars=Math.min(3000,Math.max(800,Math.floor(al`
  Between full blocks only lorebook entries whose keywords appear now (or are still retained) are added. New presets also cap what a between-blocks turn may add, so the same few cards are not repeated every turn.
- `const newer=(note,lore)=>lore.source==="lore-ai"&&!isLocked(lore)&&!se`
  One summary saves the note a moment before the card, so only a clearly later note counts as newer. It may be a little shorter when it rests on a turn the card has not seen (a correction), but a fragment never replaces a full card.
- `function switchedCard(c,on){`
  The list switch changes only whether a card is injected: source, evidence and edit time stay, so the list keeps its order. Returns null when a lorebook card has no keyword to wake it.
- `function pluginData(value,depth=0){`
  Only a separate snapshot can accompany a text edit. Never flatten media in contents. The edit endpoint accepts text and a separate snapshot, not arbitrary result objects.
- `function plainPluginRegistry(r){`
  Registry of plugin state kept on the reply itself ({pluginId,data} only, e.g. a BGM cue or a phone state). The text edit leaves it untouched (checked live), so it is kept as saved and compared after every write.
- `const contents=[];`
  Project only a redundant copy of the top-level snapshot. The PUT still carries the original snapshot, and both preflight and read-back compare it exactly.
- `function keptChoices(cyoa){`
  Choices live in a separate cyoa field. A text-only edit leaves them on the server (checked live: PUT {requestId,text} kept cyoa.choices). Project them away only for the text checks; the journal keeps a copy and every read-back compares it exactly.
- `function keptAsset(p){`
  Character asset cuts are trailing contents items {type:"PLUGIN",pluginId, data:{cutId,name,imageUrl}}. A text edit keeps them (user-confirmed: the cut returns after edit and reload). Only this exact shape, only after the text.
- `function keptInfoBox(p){`
  InfoBox status window: {type:"INFO_BOX",scenes:[{label,value}],characters:[{name,items:[{label,value}]}]}. Checked live: always the last item. Unlike asset cuts it is checked strictly.
- `function infoBoxMarkdown(boxes){`
  Zeta's own editor shows the status window as a trailing ```InfoBox block in the edit text and saves it that way; the server turns the block back into INFO_BOX. A text-only edit without the block drops the box (checked live, v1.9.16).
- `function infoBoxWritable(boxes){`
  The edit text carries the box as plain `label: value` lines, so only boxes that read back identically may be edited. Line breaks, fences, a colon in a label, a bracket in a name, padding spaces or empty values could come back different, and the original could then not be restored either. Several boxes in one reply were never seen live. Such replies are skipped before anything is written.
- `const parts=value?.contents,count=journal.layout===6?journal.parts?.le`
  Some replies put the entire comment in a separate narrator bubble. Accept only the exact suffix, then verify each original bubble unchanged.
- `const detachedCarrierKey=id=>"zetaMemory.v2.carrierDetached."+id;`
  A backup whose reply was deleted, edited or moved out of reach can never be restored. Keep a copy for manual recovery and release the room, or every later send and restore attempt fails on the same stale backup.
- `function diagDetail(error){`
  "source-changed-or-mismatch" and "other" are catch-all buckets. This names which script check or error type is behind them, from a fixed list: never message text, so a report stays free of conversation content.
- `target=rows[at-1];readOnly=true;`
  The rerolled reply itself may not be in the model context. Only reuse a previously stored carrier before the user turn; never edit older replies.
- `let smaller=buildPacket(limit);`
  A character limit alone may still produce a large UTF-8 request. Reduce only the reference on retry. Never truncate the original answer.
- `const old=await get(parkedCarrierKey(roomId,prev.candidateId),null);`
  The journal preserves the exact reference, even when the server moved the comment to its own narrator bubble. Recheck the full candidate below.
- `if(kind==="regenerate"&&j&&j.injected!==j.original&&sameCarrierPart(ta`
  After deletion a regenerate targets an older answer. Never strip an existing memory block just to replace it on that older answer.
- `const echoBackupKey=id=>"zetaMemory.v2.echoBackup."+id;`
  Only the raw, completed assistant reply can prove an echo. A visible marker or an old carrier in the DOM is not evidence that the model produced it.
- `const INJECTION_FAILURE_OUTCOMES=new Set(["failed","blocked","multiPau`
  Failed injections were only visible in the history tab. Warn once per new failure kind so a broken room does not look like it is still remembering.
- `const choice=kind==="send"&&payload?.type==="CYOA"&&typeof payload.tex`
  A tapped choice posts {type:"CYOA",text,cyoaType} to the same stream and is stored as an ordinary user message. Track it like a send, but never rewrite its text: the server may match it against the offered choice.
- `let releaseNoticeBusy=false,releaseNoticeDone=false;`
  Update notice: remote @version only, checked 8h apart; room popup ≤3/day; red "!" by panel version. Keep release notes separate from remote update checks and room backups.
- `const joined=chunks.join(""),ranges=[];let cursor=0;`
  Match complete bounded marker pairs across text nodes, including split narrator bubbles. Unmatched/nested markers cannot swallow the following ordinary conversation.
- `function hasMemoryBoundary(value){`
  Markdown renderers may expose a comment as multiple headings/paragraphs. Remove only complete, bounded internal blocks from the local text nodes.
- `let next=i+1;`
  The full fixed instruction is also a fallback opener if markdown consumes the comment opener. Do not treat it as a nested block.
- `if(last?.nodeType===Node.TEXT_NODE)last.nodeValue=(last.nodeValue||"")`
  The actual Zeta chat renderer uses whitespace-pre-wrap and inserts whitespace text nodes between paragraphs. Empty paragraphs alone do not remove that height.
- `const shell=bubble.parentElement;`
  Collapse the actual narrator row shell, not the virtual-list item or a neighboring real message. This removes its independent py-3 padding.
- `for(const nameMask of nameMasks){nameMask.setAttribute("data-zeta-capt`
  Name masking may run first. Its cleanup must never restore removed text from the injected block using its original-name attribute.
- `const exposureState={count:0,since:0,reported:0,sent:0,checked:0};`
  A memory block that stays readable in the chat means the mask did not run or did not match this page. Count the visible text nodes that still carry the marker (numbers only, no text) and report a count that persists.
- `document.addEventListener("click",event=>{`
  Also clean synchronously before the site's capture/save handler reads the preview. This covers a render immediately before a tap.
- `const Ai="#zlm-overlay .zlm-summary-progress-",Aj="#zlm-overlay .zlm-i`
  Do not inject 22 large style blocks during page hydration. Selectors the panel sheets repeat most; written once to keep the file small.
- `const anchor=studio&&studio.dataset.zlmBefore!=="true"?studio:model;`
  Old Studio insists on being directly after the model; coexist without moving it. Updated Studio accepts Zerobook before it and advertises that slot.
- `var launcherAlert=null;`
  Notices live only in the panel footer, so a closed panel hid every warning. Mark the header launcher with a dot until the panel is opened.
- `let settleDialog=null;`
  Keep existing call sites compatible without creating a floating toast or modal. ZeroBook's own alert, yes/no and text windows. Browsers (iOS above all) may silently refuse theirs after an await. It is a modal <dialog>, so it also covers our other modal windows. Unlike confirm() it does not stop the page: read the state you are about to change after the answer, not before.
- `const zbNoticeState={items:new Map(),recent:[]};`
  Shared error toast for every feature: a small white card at the top of the page. It shows even when the panel is closed, never dims or blocks the page, and never includes keys, prompts, dialogue or memory text (only our own message strings).
- `if(error&&cause?.zlmReason==="content-blocked"){setLauncherAlert(Strin`
  Summaries and memory builds report through here, not showToast. A safety refusal keeps failing on retry, so mark the launcher even while the panel is closed.
- `const FOLDS=":is(.zlm-library-disclosures>details,.zlm-tab-page>detail`
  Compact controls and consistent disclosure cards. Folding boxes, named in many style rules below.
- `if(!inChatFrame) panelSheets.push('${Zh}{padding:10px 24px;gap:12px}${`
  Final layout system. Major sections are flat; interactive cards retain borders. 4/8/12/16/24 rhythm: labels, hints, fields, cards, major sections.
- `async function acceptHeldSummary(id,reviewId,raw){`
  A short summary held by the quality check: the user may still accept it. Only the narrative is saved; note updates from the same response are skipped, and the previous summary stays in the history.
- `const INJECT_TYPE_BADGE={fixed:"고정",state:"상태",spine:"서사",milestone:"기`
  Per-card injection summary and trigger test on the injection tab. Read-only: nothing here writes state, and the typed test sentence is never stored or sent anywhere.
- `function alignSpeakerHashes(rows,priorRows){`
  Preserve existing evidence hashes if the speaker-aware text is unchanged. A speaker-only edit must invalidate dependent memory just like a text edit.
- `function editTouch(p,people){`
  Does a note (or a story sentence, without a title) speak of what changed? Words both versions share do not count. A null title asks loosely, one changed word: which sentences the AI has to answer for.
- `function canReleaseCard(room,card,valid){`
  A note set aside only because its source was edited comes back once every source turn reads as before. Notes replaced by a rebuild or a restore stay out, and so does one whose place a live note has taken.
- `function applyEditVerdicts(room,job,value,stamp,last=false){`
  Applies a complete answer or nothing; the last try keeps its usable part and leaves the turns queued (job.bad names the rest). The model only names wrong words, the code replaces them: rewriting whole sentences lost or changed other parts (seen live). Locked, hand-written and lorebook cards are only let back in, never rewritten.
- `function singleState(list,dropped=[]){`
  One scene has one current state. When a model splits it, the last usable one is kept (with a stored id if only another had it). The others go to `dropped`: a split often puts the place in one and the mood in the other.
- `function storyDate(date,text){`
  A full date whose year is nowhere in the story was made up: keep the month and day only if the story says them. Text the player wrote (manual, imported or locked records) counts as the story.
- `function narrativeQuality(summary,baseChars,baseRefsCount,newRefsCount`
  A conservative plausibility check, not a semantic proof or a quota. Short histories and intentionally small budgets remain unrestricted. A held result can still be saved by hand.
- `const target=baseChars>=max*.85?consolidationTarget(max,floor):0;`
  A saved summary that already fills the budget is rewritten on every update. Ask for some headroom so the next updates can be appended again instead of forcing another full rewrite (the target never goes below the floor).
- `const AUTO_SUMMARY_NOTICE_BLOCKERS=new Set(["initial-required","initia`
  Auto summary used to stop silently when the room was never built. Tell the user once per room and reason, only for blockers they must act on.
- `const autoSummaryHold=new Map();`
  Automatic summaries only: the first passing failure waits one turn without an alert; from the second in a row the user is told and the next tries wait 2, 4, then 5 turns. Kept in memory per room, so a reload or another model starts over.
- `if(!inChatFrame) panelSheets.push('#zlm-overlay input[type="number"]{-`
  Native numeric steppers can paint a white platform-specific background. Keep the normal field surface, typing, and keyboard stepping intact.

## 제로랩

- `if(!inChatFrame) panelSheets.push('#zlm-zerolab-host,#zlm-addon-engine`
  Zero Lab UI & Vertical Floating Toolbar CSS Zero Lab colours and fonts are the user's four design files (toolbar, Love it, Arcana, web novel board): do not pick others. The files have a dark set only for Arcana; for the rest the dark greys below are ours; the board's blue is lightened there so that it can be read.
- `const syncVvh=()=>{const vv=window.visualViewport;if(vv.scale>1.01)ret`
  iOS keeps 100dvh while the keyboard is up and scrolls the visible part instead, so both height and offset are followed. While pinch-zoomed the last unzoomed size stays.
- `function positionFloatingBar(tbCfg){`
  Floating pill toolbar: dragged anywhere by its top handle. The position is kept as a share of the window (xPct, yPct); the old default (xPct 0.95 or more) means "stick to the right edge" as before.
- `function charPicker(o){`
  o: title, name(), list() -> [{key,name,meta,on}], choose(item), add(name). The menu reads the records again each time it opens. Who a Zero Lab app is about: the name button in its header and the menu under it.
- `async function startGeneration(preset,opts){`
  One request at a time per viewer. Everything the request depends on is fixed at start; a cancelled or superseded request can neither save nor repaint.
- `function memoryApiProfile(modelKey){`
  Conservative defaults for unknown/custom models; larger batches only for known long-context text models.
- `if(provider==="openrouter"&&!meta)contextTokens=Math.min(contextTokens`
  OpenRouter without published numbers stays inside what the id rules allow, but never above 200k unverified.
- `if(fp&&cache[key]?.refused===fp)return modelMeta.get(key)||null;`
  A key the provider refused is not asked about again until it changes (or a connection test passes), reloads included.
- `const CARRIER_EVERY = [1,3,5,10,15,20];`
  The full memory block is added every N user turns; in between only keyword-triggered lorebook entries are added.
- `const INJECT_ITEMS={narrative:{label:"장기기억 요약",levels:["on","off"]},lo`
  Which kind of memory each switch controls. "lore" is the keyword lorebook collection, the rest are memory notes by type.
- `const mutationQueues=new Map();`
  Settings and archive transactions have separate queues. Web Locks coordinate same-origin tabs when available.
- `const STORAGE_MARK="zetaMemory.v2.storageMark."+EDITION.id;`
  Where and at which revision this browser last saved. No content and no key: only used to notice that the script manager went back to older data.
- `return {format:"zeta-memory-backup-v2",scope:"room",roomId:id,exported`
  Only memory and raw dialogue; API keys, credentials, current carrier journals and settings are not exported.
- `const fb=/^claude-(?:fable-5-[12]|opus-5(?:-5)?|sonnet-5-5)$/.test(mod`
  Refusals on these models retry on a fallback model server-side; thinking stays at the model's default.
- `if(code==="model_not_found")void gptLoadModels().catch(()=>{});`
  The saved list may be stale: refresh it so the model picker stops offering a model that no longer works.
- `if(requestMayHaveBeenGenerated(error))return 0;`
  Dropped after ten minutes with no answer: the reply was probably billed already, so ask instead of paying twice.
- `if(turns.length>Math.max(interval*2,40)||partInputChars(turns)>50000)r`
  A large model may plan a long room as one part, so the automatic start has its own limit on what it may send.
- `const firstStartAskedKey="zetaMemory.v2.firstStartAsked";`
  Asked once, after the first build the user started by hand. Closing the window counts as "keep doing it myself".
- `if(run.auto&&job.parts.length>1)return pausedBuildResult(job);`
  An automatic start covers one part only: stop here instead of turning into several paid requests.
- `const KO_PERSON_SUFFIX=/^(?:언니|오빠|누나|형|동생|선배|후배|선생님|선생|교수님|대장|단장|팀장|사장`
  Kin and title words that may follow a person's name (민지언니, 도윤선배). Only for person cards.
- `const KO_PARTICLES=/^(?:(?:님|씨)?들?)(?:한테서|에게서|으로부터|에게|에서|으로|까지|부터|처럼|보`
  Particles and endings that may follow a name. Verb endings are listed, not open-ended (민지한복 is another word).
- `function termInText(hay,k,flex=false,surname=true){`
  Only names of people may carry a surname in front (김민지 for 민지); places and things must not (전시장 for 시장).
- `if(chars+size>28000||unrelated&&chars+size>12000&&unrelatedChars+size>`
  Keep complete cards and exact IDs; reserve room for recent unrelated records, never trim their bodies.
- `function splitSecrets(cards,changed,turns,stamp){`
  Who knows a person is not who knows that person's secret. A secret told in these turns leaves the profile and becomes a record of its own.
- `if(["fixed","state"].includes(old.type))validationFailure("updates",in`
  Deleting is a soft state change: the record stays stored and can be restored. It needs proof in the new turns.
- `}`
  Entry not sent to summarizer: store new evidence independently rather than replace old facts.
- `const snapshot=u.type==="state"&&u.sourceRefs?.length>0;`
  The current state describes the latest scene only, so editing an old turn must not switch it off.
- `return (kept.length?kept:words).join(", ");`
  A card whose words are all everyday words keeps them: without any keyword it would be switched off.
- `const LORE_CORRECTION_CUE=/ooc|\u0028\u0028|사실은|그게 아니라|그게 아니고|틀렸|바로잡|정`
  The player correcting the setting ("사실은", OOC, "그게 아니라"): then a shorter card may be a real fix.
- `const PLAIN_WORD=/^(?:있|없|하는|하고|하며|한다|된다|되어|이다|위해|모든|매우|정정|아니|그게|사실|잘못`
  The same fact under another title: words of the card (without its title and people's names) found in the other text.
- `const noteTitles=new Set(visibleCards(room).filter(c=>noteKind(c)&&(gu`
  A note with a secret keeps blocking while its source turn is being re-checked (stale); spacing in a title never matters.
- `const secretTitles=new Set(visibleCards(room).filter(c=>noteKind(c)&&g`
  A place that got a secret later keeps its public card as it was: an update could write the secret into it.
- `function recentCorrections(room,blocked){`
  The last corrections of the player (at most 3 in 40 turns), each with the turns that came with or after it.
- `const ownCard=c=>["lore-ai","initial-build"].includes(c.source)&&!isLo`
  The same fact under another title: the card waits while the note does, otherwise it says who knows.
- `const importedState=pinned.filter(c=>c.type==="state"&&c.importId),imp`
  Imported state cards only go first for the legacy preset; otherwise user-locked cards keep their place.
- `const alwaysTitles=new Set(v2?active.filter(c=>shareableNote(c)&&c.mod`
  An always-on place, object or world note is already in: the lorebook card with the same title would repeat it.
- `const byId=new Map(active.map(c=>[c.id,c])),queued=new Set([...selecte`
  Linked memories follow the ones just recalled: bounded depth and count, no repeats, same budget.
- `const standIns=[];`
  The same place, object or world rule in both libraries goes in once; the other copy waits in case the first does not fit.
- `if(cards.every(lore=>newer(item.c,lore))){`
  Several cards may share the name (a place and an event): the note has to beat all of them, or it waits for any of them.
- `if(room.cards.some(x=>x.id===cardId))room.cards=room.cards.map(x=>x.id`
  Cards derived from the old memory are not stored yet; a stored copy must win over the derived one.
- `function spokenNames(r){`
  Labels added to spoken only; a bracketed line of the answer (a text message, a sign) is in r.text as well.
- `const userProfileCache=new Map();`
  The player's own profile chosen for this room. Always read again, never stored: it differs per room and can be switched at any time.
- `function zlToast(message,error=false){`
  Zero Lab windows cover the panel's status line, so what they report is also shown above them for a moment.
- `function newRoomStartMessage(room){`
  A new room has no narrative yet, so automatic summaries wait for one first build. Say that plainly and name the real button.
- `const area=wrap.closest(".zlm-tab-content")?.getBoundingClientRect(),r`
  The page scrolls inside the panel: near its lower edge the menu opens upwards so nothing is cut off.
- `async function saveKnowledge(id,card,who,old,next,trigger,paint){`
  Saved as soon as it is chosen. Only this card has to be unchanged, so two quick choices on two cards both count.
- `const usable=managementCards(room).filter(c=>!c.stale&&memoryAvailabil`
  People described only in the lorebook belong here too; a title that lists several people is not a name.
- `function estimateTokenRange(chars){const n=Number.isFinite(chars)&&cha`
  Characters are not tokens and the real count depends on the model, so this is only a rough Korean-text range.
- `const ONLY_LORE_SUPPORTS_CHAIN=false;`
  Between full blocks only lorebook cards whose keywords hit are added; chaining happens only in full blocks.
- `function injectionCardStats(records,cards){`
  Which history records count as real injections: stored text, verified, not a copy of the previous turn.
- `function simulateLoreInjection(room,query,opts={}){`
  Runs the real selection code on a typed sentence. memoryWithCards only reads its arguments, so this changes nothing.
- `async function jumpToCardEditor(cardId){`
  Open one card in its editor from anywhere: the right library tab, no filter hiding it, then the editor.
- `if(p.preset==="legacy"){for(const sel of ["#zlm-injection-chain","#zlm`
  The legacy preset ignores chaining and the pinned share; show that instead of accepting values that do nothing.
- `const API_TEST_MS=20000;`
  Connection test: 20 seconds at most, and the same button cancels it, so a slow answer never locks the panel.
- `function editedLines(before,after){`
  Changed sentences on both sides; null when the speakers differ or a long message was mostly rewritten (it is summarized again).
- `const people=room.participantNames||[],guarded=room.cards.filter(c=>no`
  A guarded note often cites its whole stretch; only the turns that speak of the secret need the strict rule.
- `function holdEdits(room,found){`
  Queues the changed sentences per turn (an edit taken back leaves nothing) and names the notes to set aside until they are judged.
- `function keepChunkEvidence(card,valid,turnIds){`
  A note on a whole stretch survives if under half was edited; a deleted turn or a secret does not pass.
- `const told=new Set(room.narrative?.refs||[]);`
  Set aside before 1.10.94, without a reason: rule out a rebuild, a restore and turns the story does not cover yet.
- `function rollbackNotes(room,keep,stamp){`
  Going back to an earlier story: a note that also rests on later turns returns to its last version from before them, or waits.
- `const taken=noteTerms(job.edits.flatMap(p=>p.old).join(" ")),shrunk=(a`
  A fix may get much shorter only by losing what the edit took out: a small model tends to drop other parts too (seen live).
- `const kept=noteTerms(job.edits.flatMap(p=>p.now).join(" ")),gone=taken`
  Already right only if no word the edit took out is left in the text: a wrongly copied word must not let a wrong text through.
- `room.pendingEdits=room.pendingEdits.filter(p=>!now.has(p.turnId)||(p.p`
  A turn stays queued while something of it is still open. part: another edit is then compared with this text, not the first one.
- `const job=editRequest(room,manual),before=mark(room);if(!job.edits.len`
  Two rounds of unusable answers end the automatic tries for those turns; the button still asks again.
- `const t=c.type.trim().toLowerCase(),alias=loreTypeName(t);`
  Names that already are note types stay as they are ("event" and "episode" are different kinds here).
- `if(v[scope].length<=500&&(scope!=="cards"||includeLore||!v[scope].leng`
  Fast path: validate the complete batch exactly once. Invalid batches retain the original per-item isolation.
- `function summaryPauseMessage(reason,e){`
  Problems with the account fail every time until the person acts, so they pause automatic summaries the same way.
- `function noticeSummaryPause(id,result){`
  Told once per room and pause: later turns send nothing, and silence would look like a broken summary.
- `try{if(task)summaryStep(task,2,"고친 원문과 관련된 기억 확인 중","conditions");cons`
  A failure here never stops the summary: the edits stay queued and what they concern stays paused.
- `for(const c of fixInfo.cards)if(!index.some(r=>r.id===c.id))index.push`
  A correction candidate must be addressable: pin it into the index even when the size cap pushed it out.
- `const report=(s={})=>memoryDiag(id,"classified-updated",{turns:turns.l`
  Existing report fields: errors = rejected items, sourceRefCount = rejected for a bad turn number.
- `const {summary,snapshot,cited}=applyLoreUpdates(target,parsed.ops,turn`
  OOC turns are read but never stored as a card's source: deleting the OOC message later must not switch the card off.
- `async function undoLastLoreUpdate(){`
  Lorebook tab button and extension-menu command: undoes the last automatic lorebook update of the open room, once.
- `summaryStep(task,5,"요약 결과 임시 저장 중");`
  Store a validated response before the network recheck. Applying it still requires a fresh prefix check.
- `function initialStartNotice(turns,job,model){`
  Shown right before a full build starts. Prices are not guessed: they depend on the account and are not readable here.
- `const oldRoom=/^zeta-memory-room-/i.test(fileName);`
  Old v2 files used the same structure for both exports. Never infer global scope from a single room alone.
- `if(!inChatFrame) panelSheets.push(`#zlm-overlay #zlm-manual-build-acti`
  Compact legacy editor and keep action groups on one line. On small screens, scroll the row instead of clipping buttons.

### 1.11.17

- `turnEdits` · `risky`: a guarded note on a whole stretch (`evidenceScope==="chunk"`) cites up to 20 turns, so any edit in a turn that shares a word with it used to force a new summary of all of them. Now the changed sentences decide: they touch the secret (title word or two body words), carry a secret cue, tell or hear something, name someone who does not surely know, or no longer name one who does. Someone who knows doing something else is not enough. A note on a single turn stays strict.
- `foundOut`: "did not find out", "so that they do not find out" and "if they found out" are cut away before looking for a discovery, so the person stays among those who do not know.
- `editRequest` · `fresh`: every changed sentence is numbered and needs "add", "told" or "skip". The old optional `add` was answered with null for clear events in a real room.

### 1.11.18

- `calledName` · `isNamed`: a three-syllable Korean name also counts when only the given name is said, but not inside a longer word (할머니 / 어머니) or another full name (김다온 / 박다온).
- `splitSecrets` · who must not know: "X에게 비밀을 털어놓는다", "*X에게 속삭인다* 이건 비밀인데" and "X에게 비밀로 해 달라고" name the listener, not someone kept in the dark. "X한테는 … 비밀" does.
- `turnEdits` · `secret`: a note on a whole stretch that `holdEdits` would set aside is always summarized again, because nothing else brings a secret back. A secret cue in the changed sentences themselves is strict too.

### 1.11.19

- `summaryVariants` · Claude: only Sonnet 5.5 takes `thinking.type` "between_tools"; the other current models take "disabled" or reject it, and then the low-effort variant is sent. `memoryRequest` also has to recognise the wording "send … instead of …".
- `getInitialJob` · `draft`: a leftover draft is dropped in the same save that starts the new job, so backing out keeps it.
- `applyEditVerdicts`: a missing `memories`, `story` or `new` list counts as empty when another one is there. Entries that must be answered are still asked for again.

### 1.11.20에 옮긴 설명

- `let frameCollectionBusy=false,parentCollectionBusy=false,parentActionB`
  Archive UI and persistent state live in the parent; chat DOM remains in its frame.
- `for(const e of ["ui-action-start","ui-action-end","ui-action-error","u`
  Technical metadata only. Never accept free-text error messages, URLs, file names, or payloads.
- `return /(?:zerobook(?:-beta)?\.user\.js|zeta-archive\.user\.js|zetaMem`
  Only this script's stack/source marker is inspected, never copied to diagnostics.
- `const canon=v=>JSON.stringify(v,(k,x)=>x&&typeof x==="object"&&!Array.`
  Compare a canonical form (sorted keys, JSON round trip) taken BEFORE the write: some managers return keys in another order or hand back a copy, which made kept settings look lost (1.9.45–1.9.49 false "저장 결과 확인 실패").
- `const base={sourceChars:20000,turns:40,promptChars:46000,outputTokens:`
  sourceChars (what one request carries) stays the safe bound; turns only limits how many short turns share one request.
- `const base=m.replace(/-\d{8}$/,"");`
  a date stamp is accepted only on top of an id that is listed; anything else stays unknown
- `const quarter=Math.max(4096,Math.floor(contextTokens*.25));`
  the output we request never exceeds what the provider allows, nor the verified request size in the table
- `const API_PROVIDERS=["openrouter","gemini","vertex","anthropic","opena`
  Direct connections; chatgpt signs in instead of holding a key (its key field is empty).
- `function completedRpTurnCount(rows){`
  Count completed RP turns from canonical server rows, not AI output or the 50-turn local cache.
- `let browserKey=null;`
  The key is kept in the script manager and, decided by the user, also in this browser as a CryptoKey that cannot be exported: the manager may lose its data.
- `async function storageLoss(state){`
  "idb": newer memories remain in IndexedDB but the choice of storage was lost. "gm": the script manager's data itself is older than the last save.
- `await new Promise(r=>setTimeout(r,1500));`
  Another tab may have saved a moment ago: look again before saying anything.
- `let vaultResume=null,vaultResumed=false;`
  The script manager may go back to older data on every browser restart. When this browser last saved in IndexedDB and that copy is not older, go on with it.
- `const kept=await vaultRecord("state");let existing=null,locked=false;`
  Never replace an older copy silently: it is kept aside as it is, also when its key is gone.
- `async function archiveCodec(file,codec,decode){`
  Feed gzip with exact ArrayBuffers. Some WebKit builds reject Blob.stream()'s Uint8Array chunks.
- `if(changed){const input=document.getElementById("zlm-gpt-paste");input`
  Only a new sign-in clears the pasted address; repeating the same one keeps it.
- `layer.addEventListener("click",e=>{if(e.composedPath()[0]===layer)clos`
  Clicks inside the shadow root are retargeted to the host, so compare the real target: only a click on the dimmed backdrop itself closes the guide.
- `async function saveRoomCheckpoint(state,id,reason){`
  The committing operation owns the room ID. UI text never selects backup policy.
- `if(!code)error.zlmReason=kind==="timeout"?"timeout":kind==="abort"?"re`
  The generic hint mentions extension permissions; without an explicit reason the message was classified as an API key error even when earlier parts succeeded.
- `if(!code&&kind==="network"&&!permission)error.zlmRetry=true;`
  A long request cut with no HTTP status (seen at ~145 s while the same parts succeeded) is transient; callers that opt into retryTransient retry it once.
- `if(status===400&&typeof err?.message==="string")why=err.message.replac`
  Provider's own reason (e.g. "not a valid model ID"). Keep it short and drop anything shaped like a key, address or long id.
- `const jsonOnly="\n\nReturn only valid JSON. No Markdown fences or comm`
  Direct Claude, OpenAI and ChatGPT-subscription calls. Each returns plain text like askGemini.
- `const old=await get(GPT_PENDING,null);if(old?.url&&now()-Number(old.at`
  Reuse a sign-in started in the last 10 minutes, so pressing the button again or copying the address does not cancel an approval already given in another tab.
- `const e=new Error(blocked?provider+" 안전 정책으로 응답 거부 ("+code+") · 다른 요약 `
  Say plainly that the provider refused the text; "incomplete" read like a glitch to retry.
- `if(blocked)e.zlmReason="content-blocked";`
  A safety or policy refusal is about the conversation text, not a dropped response: retrying the same request fails the same way.
- `if(status===400&&spent||status===429&&used){`
  A 429 is a passing rate limit unless its code says the money or the monthly cap is used up.
- `if(status===400&&/API_KEY_INVALID|API key not valid|API key expired/i.`
  Gemini answers a wrong key with 400 INVALID_ARGUMENT, which otherwise reads as a request-format error.
- `if((status===400||status===404)&&!error.zlmReason&&/not a valid model|`
  An unavailable model fails every time: classify it so the auto-summary pauses.
- `function buildPlan(turns,mode,model="",opts=null){`
  opts.large (first full summary and file import) plans by what the model can take instead of the old fixed numbers.
- `function buildCheckpoint(job){`
  Retain the latest eight completed-state checkpoints without recursively copying jobs.
- `function adaptBuildPlan(job,turns,inputChars){`
  Failed on size or time: halve that part and cap the later parts to what the model just refused.
- `const finalPart=job.next+1===job.parts.length,fullCheck=job.mode!=="ap`
  Intermediate API chunks are staging only; verify the entire source before publishing the build.
- `for(const g of groups){`
  Allocate independent room for core state and related history before filling spare space.
- `const KO_SURNAMES2=["남궁","제갈","선우","독고","황보","사공"];`
  Two-syllable surnames. 방 is left out on purpose: 방하나 (one room) would read as a name.
- `const re=flex?new RegExp(Array.from(k.replace(/\s+/g,"")).map(ch=>ch.r`
  flex: the keyword may be written with or without its inner spaces (새벽 시장 / 새벽시장).
- `function chainLinks(src,active,byId,limit,skip=null){`
  Cards a recalled card points at: explicit links, plus people, places and items its text names.
- `let compactSearch;`
  Keep message boundaries and punctuation intact. Short terms need exact spacing.
- `function noteRecallPlan(room,previous,sending=false){`
  sending: a card recalled at this same turn count was recalled by a message that is no longer there (deleted or failed).
- `const list=group.sort((a,b)=>b.c.updatedAt-a.c.updatedAt).slice(0,250)`
  Bound local work: newest 250 per category; the caller can narrow via search.
- `function deletionMeta(c){`
  Who deleted a record and on what proof. Losing this lets the same evidence create the record again.
- `next.hiding=memoryNames(c.hiding).filter(n=>next.knows.includes(n));`
  Keep older knows/uncertain fields compatible with existing exports and AI responses.
- `function loreParticipantNameSet(room){return new Set([...(room?.partic`
  Names of the people who play in the room only (no side characters taken from cards): AI lorebook cards may be called by a side character's name, but never by a main participant's name (that would fire on nearly every turn).
- `return all.map(c=>cleanLoreCard(c,c.source==="lore-ai"?mains:names));`
  Legacy raw records stay recoverable; the visible and injected keyword list is filtered.
- `for(const [key,base] of [["hiding","knows"],["suspects","uncertain"],[`
  Hiding, suspecting or being mistaken stays unless the cited turns speak of that person.
- `const eventLike=c=>["milestone","episode","event","spine","quote"].inc`
  Name matches alone must not let events crowd out character profiles, open threads and rules the user pinned: pinned records come first (up to 8,000 characters), event-like records may take at most 12,000 of the 28,000.
- `if(c.type!=="character"){if(barred.length){c.knows=(c.knows||[]).filte`
  Any other record stays whole: the person who must not know is only taken off the list of those who know.
- `const gone=[...byId.values()].find(c=>c.deleted&&noteKind(c)&&noteKey(`
  A record the user or an earlier merge deleted is not recreated from the same evidence.
- `if(duplicate.source!=="memory-ai"||isLocked(duplicate)||duplicate.body`
  Preserve prior details and user edits; an unknown old entry cannot be replaced blindly.
- `function narrativeTarget(settings){return narrativeMax(settings.narrat`
  Storage is independent of the current reply. The carrier enforces its own wire budget.
- `const a=words(old),b=words(next);`
  What changed has to be what the correction speaks of; a name both share is not enough.
- `function storyFixPrompt(base,correction){`
  The sentences a correction may concern, numbered, in a request of their own: a small model skips the task when it is one line in the long summary request (seen live), and with numbers it does not have to copy a sentence exactly (1.10.102).
- `const blocks=input.split("'''");`
  Only a single fenced result, never select between competing packets.
- `const CITE_MARK=/[ \t]*\[\d{1,3}\s*턴?(?:\s*[,，~–-]\s*\d{1,3}\s*턴?)*\]/`
  "[3]", "[1, 2]" or "[12턴]" are turn labels of one request; inside saved text they point at nothing.
- `if(/[,:;/·|()\[\]{}"'“”‘’!?~\-–—]/.test(title)||/^\d+\s*(?:일|월|년|회|차|화`
  Compound titles, dates or part numbers, and sentences are not something a player would type.
- `function loreCorrectionExtras(allTurns,windowTurns,limit=3,skip=null){`
  Correcting turns the summary window does not hold: newer ones (the window is the oldest unsummarized turns, so a fresh correction would otherwise wait) and OOC ones inside or right before it (the window leaves OOC turns out).
- `const TIME_WORD=/^(?:오늘|내일|모레|어제|새벽|아침|점심|저녁|오전|오후|정오|자정|시간|하나|다섯|여섯|일`
  Times and days are shared by unrelated plans, so they never make two texts the same secret.
- `const SECRET_CUE=/비밀(?:로|이|인|야|예요|입니다)|말하지\s*(?:마|말)|(?:한테|에게)만\s*(?:말`
  What the player asked to keep quiet: the sentence that says so and the ones right next to it.
- `const nameList=[...names],guardedNotes=visibleCards(room).filter(c=>no`
  The same secret under another title counts too. Words the card already had are not new.
- `function restoreLoreSnapshot(room,snapshot){`
  Puts back what applyLoreUpdates changed, except cards edited since.
- `function evidenceDiversity(){`
  One selection pass, independent of the wire format and network transport.
- `function turnLayers(input,refs,blocked=new Set()){`
  Virtual middle summaries are rebuilt from verified turn ranges, never written over their sources.
- `const lines=latest.text.split(/(?<=[.!?。])\s+|\n+/u).map(t=>t.trim()).`
  If the latest block is too long, retain complete corrections before older plans.
- `const keep=[];`
  Legacy rooms may have no segment history. Never cut a sentence in half.
- `function unchangedStory(room,n){`
  Edits only (no turn deleted, no branch): the stretches whose turns are unchanged are still true, so they stay in.
- `const storyWord=w=>w.replace(/(?<=[가-힣]{2})(?:이다|이었\S*|이라\S*|이며|이고|이지만`
  Sentences of the story that tell a secret are left out while someone who does not know it is speaking: three shared words, or a word of its title together with one that only its text has (naming the thing alone is no secret).
- `const loreTier=reason=>String(reason).startsWith("연결 · ")?2:reason==="`
  Lorebook order for the new presets: called by this message, then still held, then linked.
- `const v2=policy.preset!=="legacy",items=policy.items,alwaysCap=Math.fl`
  Every non-legacy preset: item switches, flexible lorebook share, strict Korean matching, chaining.
- `const edits=(room.pendingEdits||[]).filter(p=>p.old.length).map(p=>edi`
  Until the AI has judged an edit, story sentences about the rewritten lines are left out.
- `const asides=new Map(),fullText=c=>knowledgeText(c)+(asides.get(c.id)|`
  New presets only: who knows the fact on a lorebook card, and a later correction by the player.
- `for(const {text,later} of recentCorrections(room,blockedRefs)){`
  A correction by the player rides along with older automatic cards about the same thing until they are updated.
- `const lightRows=active.filter(c=>!noteKind(c)).map(c=>{const result=lo`
  New presets rank by lock, importance, then keyword hits; never by being newer.
- `if(brief&&!custom)allowed=Math.min(allowed,Math.max(1500,used+350));`
  Always-on items retain their original budget; only automatic recall is reduced.
- `const direct=picked.filter(p=>!["narrative","fixed","state","pinned"].`
  Seeds: queued cards plus those taken directly; kept open threads do not pull more in.
- `if(!noteKind(t)){const result=loreActivation(t,q,context,retained[t.id`
  A linked lorebook entry still obeys its own excluded/required keywords and waiting time.
- `const free=Math.max(0,allowed-used),weights={recent:3,related:4,lore:n`
  Soft allocations protect each active category; give all unused capacity back in pass two.
- `const tier=v2&&k==="lore"?loreTier(item.reason):0;`
  Once a lorebook card has to wait for the second pass, cards of a lower tier wait behind it.
- `const lore=overflow.filter(x=>x.k==="lore").sort((a,b)=>loreTier(a.ite`
  Keep each category's place in the importance order, but hand the lorebook places out by tier.
- `const left=v2?skipped.filter(x=>!x.id||!selectedIds.has(x.id)):skipped`
  A card can fail its own keywords and still come in through a link: list it only as included.
- `function syncCardEditorMode(card){`
  The open editor follows the switch, so saving it later does not undo the change.
- `let libraryInjectCache=null;`
  "Recent injections" line on lorebook rows. Cards render first; the counts fill in once the history is read.
- `async function paintLoreUndo(room){`
  One line above the lorebook, only while the last automatic update still has something to undo.
- `let storyPage="summary";`
  The narrative page shows one of three inner pages; the choice stays while the panel is used.
- `const carrierTasks = new Map();`
  Independent Zeta implementation, with explicit per-room consent and local recovery.
- `const plot=entity.plot&&typeof entity.plot==="object"?entity.plot:enti`
  Only registered plot profiles. Never read message speakers, participants, or user profiles.
- `function tidyProfile(text){`
  Labels left empty in the player's template ("성별:") are dropped so nobody fills them in.
- `if(!plot){const r=await ask("/v1"+here);if(!r.ok)return null;const v=a`
  The chat screen does not always carry the plot id; the room itself does.
- `async function roomPlotTitle(room,id){`
  The plot name shown at the top of ZeroBook; empty when it is not known.
- `if(Array.isArray(value?.contents)&&value.contents.some(keptAsset)){`
  Asset cuts are decoration the user accepts losing: drop them wherever they sit and compare only the text. verifyCarrierPart logs a lost or changed cut.
- `if(journal.infoBox){`
  The status window must stay exactly as saved; then compare text without it.
- `return Object.keys(p).some(k=>!["type","position","speakerName","text"`
  Empty lists carry no attachment. Never discard populated or unknown scalar data.
- `const names=v=>v&&typeof v==="object"&&!Array.isArray(v)?Object.keys(v`
  Record what the first non-text item is so an unknown bubble can be supported later.
- `function sameBubbleText(actual,expected){`
  The edit endpoint parses "@name: text" and drops spaces at the start of each bubble, newlines included (diagnostics: leading-space, expected N / actual N-2). Accept only that.
- `if(p.length>1&&typeof part.text==="string"&&typeof old.text==="string"`
  A server-normalized bubble can lose leading blank lines or part of its indentation.
- `function carrierTextDiff(value,j,text){`
  Locate the first differing character of a text mismatch without logging any text: only the bubble number, offset, lengths and a coarse kind.
- `if(j.assets&&!sameSnapshot((trailingAssets(value)||[]).filter(keptAsse`
  The user accepts a lost cut; keep injecting and only record it.
- `const mismatch=!sameCarrierPart(v,j,text);`
  A PUT response can be partial. Only a fresh history record can confirm persistence.
- `for(const delay of [250,750,1500]){`
  Retry only a stale, unchanged original, never overwrite or accept altered content.
- `const memoryDiagKey=id=>"zetaMemory.v2.diagnostic."+id;`
  Bounded, content-free diagnostics. No chat text, prompts, keys, URLs or server error bodies.
- `if(/API 키가 올바르지|API_KEY_INVALID|API key (?:not valid|expired)/i.test(m`
  Text only (no error object): a wrong key is a key problem even when the provider answered HTTP 400.
- `const startEvent=failed&&(failed.requestId?events.find(x=>x.event==="s`
  Part, model and retries come only from the events of the failed request itself (same request id), so later work or the copies of one event kept in several lists cannot change them.
- `const body={reportType:"zerobook",diagnosticVersion:2,description:diag`
  Never use authenticated requests, never send on startup or on errors automatically.
- `if(block===true||block==="verification-failed"){`
  Older flags did not record the failed target. Keep this answer untouched.
- `limit=Math.min(5000,Math.floor((desired.length+original.length)/2));`
  The editor limit is a conservative retry budget, not a server limit.
- `const last=rows.at(-1);`
  Cross at most four complete pairs. Stop at the first memory block.
- `const targetBoxes=j?null:trailingInfoBoxes(projected);`
  The box is resent as a ```InfoBox block; skip boxes it cannot reproduce exactly and rooms paused after a failed block readback (key infoBoxBlockPaused).
- `let difference="unknown";try{difference=carrierDifference(target,j,j.o`
  Name which part differs (a fixed list, never text) so a report shows why the saved block no longer matches the answer.
- `let light=false,cycleTurn=0;`
  Injection cycle: a full block every N turns; in between only lorebook entries triggered now.
- `const box=source.infoBox?infoBoxMarkdown(source.infoBox).length+1:0;`
  The rebuilt status window travels in the same edit text; leave room for it.
- `const idle=options.every>1&&j.injected===j.original;`
  With an injection cycle a reply without a block is the normal case, not a failure.
- `if(await restoreCarrier(transport,j)==="detached")throw Error(CARRIER_`
  Restore only the currently selected target, never a displaced older reply.
- `function hiddenEcho(tail,report){`
  Zeta drops a closed HTML comment from the page, so nothing a reader saw is lost when a changed copy is removed. An open comment stays in the page and the model may have gone on with the story in it, so each line after the header must be one of our section titles or equal a whole line of the last injected text (12 characters or more unless it is a card title; only the very last line may be cut off). An end mark without the comment delimiter does not close the comment.
- `const canonical=v=>v.replace(/\s+/g," ").trim();`
  Accept a cut-off copy only when every non-layout character matches our own packet.
- `const end=copy.indexOf("] "),body=end>0?copy.slice(end+2):"";`
  When injection was paused, compare a truncated imitation with this room's last verified report.
- `async function moveCarrier(roomId,reply,sent,canEdit){`
  Never add memory on completion. A newly written imitation may have no source this turn.
- `const latest=persistInjectionOutput(id,false,next,usage,report);`
  Enqueue both writes before yielding, so a subsequent clear stays last.
- `const skip=["shape","blocked","infoBox","infoBoxPaused","pluginPaused"`
  Protective skips (unsupported shape, multi-reply guard, status window) stay in the panel footer and history; only real failures raise the shared error toast.
- `const pendingEcho=new Map();`
  Publish the newest guard synchronously. Slow GM writes do not hold the next turn.
- `const marker="data:text/plain,zerobook-ios-probe-"+token+"-"+(++probeS`
  A later script may wrap fetch without removing this hook. Test the real call chain.
- `window.__zerobookIOSPageRelay=true;`
  Non-privileged marker only; the isolated runtime has its own installation flag.
- `return nativeFetch(input,init);`
  Auxiliary carrier requests use ordinary browser fetch, not privileged GM requests.
- `})().catch(e=>{`
  Selection updates the archive only. The next send resolves the active candidate.
- `function maskOocChunks(chunks){`
  Local display only. Preserve the actual user message and never edit the server copy.
- `const REPORT_PREVIEW='[role="dialog"][aria-label="신고 및 오류제보"] li butto`
  The host report picker is outside the chat log. Each preview is a separate message.
- `return el===document.body||el===document.documentElement?[...el.queryS`
  Never treat an unrelated application, dialog or extension panel as a single chat.
- `const pendingClip="data-zlm-pending-tail";`
  Clip only a confirmed unfinished memory tail; the renderer owns its live text.
- `if(t-exposureState.since>=4000&&exposureState.reported!==count&&exposu`
  Same count on two checks 4+ seconds apart: not a streaming tail that is about to be hidden.
- `if(!roomChangeTimer&&!inChatFrame&&roomIdFromUrl()!==lastRoom)roomChan`
  Handle a new room within 120 ms; the debounce alone waited ~1.8 s.
- `let launcherParent=null;`
  A self-contained header launcher. Only the parent owns the memory editor.
- `const iconCss="https://cdn-uicons.flaticon.com/4.0.0/uicons-solid-roun`
  Original Flaticon Uicons artwork; no locally drawn substitute.
- `if(!document.getElementById("zlm-uicons-font")){`
  Load font faces at document scope too (some browsers ignore shadow-scoped @font-face).
- `const fail=()=>{if(button.dataset.iconState==="ready")return;fallback.`
  Preserve the 30px header slot while loading; never flash a text substitute.
- `const placement=model?"header":"hidden";`
  Wait for a real header; never flash the old bottom-right launcher during hydration.
- `if(e.isComposing||e.keyCode===229||e.key!=="Escape"&&!(e.key==="Enter"`
  Enter and Esc also finish or drop a half-typed Korean syllable: those are not answers.
- `if(prior?.error&&(!error||prior.message.includes(text)))return;`
  An explicit action/summary failure may already contain more context than its old toast.
- `zbNoticeState.recent=zbNoticeState.recent.filter(x=>t-x<60000);`
  At most 6 new notices a minute and 3 on screen; drop the oldest non-critical first.
- `if(!inChatFrame) panelSheets.push('${Zh} h1{line-height:1.3}${Zt}nav .`
  Shared visual rhythm. Keep spacing rules together, after legacy component styles.
- `if(!inChatFrame) panelSheets.push('#zlm-overlay{--zlm-space-1:4px;--zl`
  Nordic slate / white palette, independent of memory and injection logic.
- `if(!inChatFrame) panelSheets.push('#zlm-overlay .zlm-svg{display:block`
  Minimal, uniform line icons; retain text for workflow and irreversible actions.
- `if(!inChatFrame) panelSheets.push('#zlm-button:is(:focus,:focus-visibl`
  Keep normal control borders, remove focus rings and tap outlines.
- `const events=active.filter(c=>["event","milestone","spine","episode","`
  An open thread is listed once, above; everything else that happened is one list in story order.
- `const placed=[...coords.values()].map(p=>({x:p.x,y:p.y,w:102,h:28}));`
  Lines that cross share a middle, so a label slides along its own line until it has room.
- `function renderPeopleManagement(room){`
  Everyone at a glance, or one person's sheet. The hidden select still holds the chosen name.
- `function manualSaveLabel(ready){const b=document.querySelector('[data-`
  The second press saves: iOS may silently refuse a confirm() after the long check.
- `for(const panel of content.querySelectorAll(":scope > .zlm-tab-page"))`
  A single introduction row on every tab, including the shared memory/lorebook page.
- `function pickerLabel(value,model=false){`
  Mobile controls are visual proxies; the real select remains the sole source of truth for form values, option groups, and existing listeners.
- `const INJECT_OFTEN_MIN_TURNS=5;`
  A keyword card that fires on at least this share of at least this many real injections gets a neutral hint.
- `function display(label,draw,clear=[]){`
  Run independent readers immediately. Never print exception text (may contain a credential).
- `await patchCarrierRoom(id,prior=>({[field]:value,...(field==="enabled"`
  Never had injection: the mixed preset. Ever on or off, or a saved policy: kept.
- `function firefoxReadOnly(roomId){`
  Keep collection available when the page bridge fails. Never replace page fetch here.
- `function importedTurns(raw,format,userName=""){`
  Imported stories use their own evidence namespace. Never fabricate live Zeta message IDs.
- `const text=safe.join("");`
  A partial block may span several bubbles, but never cross a message boundary.
- `const refTurn=r=>r.slice(0,r.lastIndexOf(":"));`
  The turn a source ref names, whatever version of its text it was made from.
- `function turnEdits(room,priorRows,rows){`
  Turns that kept their place and messages. map: old ref -> new ref; edits: the changed sentences.
- `if(old.length+now.length&&(messages.some(id=>(oldRow.get(id)?.candidat`
  Another candidate, a secret or a request to keep quiet: spacing and punctuation only.
- `function rebindRoom(room,map){`
  Every place in a room that names a source turn, including saved revisions and unfinished work.
- `const key=list=>(list||[]).map(x=>({...x,id:"segment-"+(x.level===2?2:`
  A stretch is keyed by its refs, so summarizing it again must replace it rather than add a copy.
- `function editRequest(room,manual=true){`
  One short request: the changed sentences, the notes resting on those turns and the story sentences of the same stretch, numbered.
- `const rows=alignSpeakerHashes(ledgerRows(await readExportPages(id,"mes`
  The head page just fetched is the first page of the full read; do not request it twice.
- `if(!rechecking){`
  Never merge snapshots across a reroll. Re-read once after the selection settles.
- `const ARCHIVE_FULL_RECHECK_MS=6*3600*1000;`
  Entering a room re-reads the whole chat only if the last complete scan is older than this.
- `const SUMMARY_SOURCE_REUSE_MS=10*60*1000;`
  A receipt is valid only in this page session, after a completed full server scan.
- `if(!fullReadReceipt||fullReadReceipt.id!==id)return reconcileArchive(i`
  Reuse only a verified source for an unfinished build. Still compare the newest page.
- `function segmentPrefix(segments,turns){`
  The longest story from the first turn on that saved stretches still tell word for word.
- `c.source=refs.map((_,i)=>i+1);c.evidenceScope="chunk";`
  Record the complete input as provenance, never invent a precise evidence turn.
- `const LORE_TYPE_ALIASES=Object.fromEntries(Object.entries({lore:"place`
  Map plain synonyms ("place", "npc") to a lorebook type; others still fail.
- `const LORE_TYPE_NAMES={...LORE_TYPE_ALIASES,장소:"lore",설정:"lore",세계관:"l`
  Same names in Korean, for models that answer in the language of the chat.
- `if(c.op==="add"&&known){if(known.type===c.type&&(c.type==="state"||not`
  "add" next to a stored id: the same record means a change, another title means a new record.
- `if(c.op==="add"&&c.id)c.op="change";`
  The title matched exactly one stored record above, so this is that record's change.
- `if(c.life!==undefined&&!["active","planned","pending","resolved","canc`
  An unknown value is left out, so a stored record keeps its status instead of being reopened.
- `function settleFailedReviews(room,refs,covered,before,importId=""){`
  Once these turns are summarized, the answers that failed for them have nothing left to offer.
- `const summaryModelBlocks=new Map();`
  An unusable model is a property of provider+model, not of the turns waiting to be summarized.
- `async function refusedSummaryKey(room){`
  Count completed story turns only. Keep the oldest pending batch intact on retry.
- `if(done&&(done.kind==="saved"||done.kind==="review"))summaryModelBlock`
  Only a real answer lifts the pause; busy / paused / idle results sent nothing to the model.
- `async function autoLoreAfterSummary(id,windowTurns,cfg,keys,task){`
  Best effort: a failure here never fails the summary that was just saved.
- `function initialStructuredRecoveryPrompt(turns,context,guide){return M`
  Plain text summary import; section headings are optional.
- `function initialChunkChoice(choice,custom){return choice==="auto"?0:ch`
  First full summary: size choice in the engine form and the estimate shown before anything is sent.
- `const subset={...local,rooms:local.rooms[id]?{[id]:local.rooms[id]}:{}`
  Honor local deletion/queue decisions. A one-room file cannot supply global decisions.
- `if(!inChatFrame) panelSheets.push('${Zc}options-line{display:contents}`
  Mobile picker, scoped to ZeroBook; no native popup or global theme changes.
- `function startBookUI(){`
  Hook the transport early, but leave document construction to the host and other loaders.

### 1.11.20

- `calledName` · `NAME_END`: a name counts only when a particle, a form of address or no Korean letter follows, so 김수 is not found in 김수현. The first syllable of what follows is enough to decide.
- `splitSecrets` · `voices`: when exactly one person answers in that turn, "X에게 이건 비밀이야" and "X에게 말하지 말라고" were said to X. In any other case X is still shut out, because "엄마한테 이건 비밀이야" means the opposite.
- `turnEdits` · `leak`: words that give a secret away are strict for every note on the stretch, also when the turn shares no word with it.
- `applyEditVerdicts` · `again`: a new sentence is dropped when at least two and at least half of its content words are in a story sentence corrected by the same answer.

### 1.11.21

- `applyEditVerdicts` · `stands`: when an edit only took sentences out, a note or story sentence is left alone if at least two and at least half of its content words are still in the turn and none of them is a word that went away with the edit. The model once archived two notes the turn still told, because the request said only "after: none".

### 1.11.22

- `gptToken` · `gptStore`: ChatGPT refresh tokens work once. Two tabs refreshing together left the loser with `invalid_grant`, and it removed the winner's new sign-in. The refresh now runs under a lock shared by all tabs, and a sign-in is only replaced or removed while it is still the one the refresh started from. A sign-out in another tab is not undone either.

### 1.11.23

- `addonRawRead` · `addonLeft`: until 1.11.22 a switch from GM to IndexedDB copied presets and generic records but not the records of Love It, tarot and the board (`app.*`), nor any room that was missing from the manifest. They stayed in GM, out of sight. The vault now falls back to GM for these keys, and a write that takes over the GM record, or a delete, also removes the GM copy, so nothing comes back after it was deleted. If the vault already had its own newer record for the key, the GM one is left where it is instead of being thrown away. The other direction (IndexedDB to GM) has no such fallback: old IndexedDB copies are kept there on purpose and could bring back deleted records.
- `addonRooms`: rooms in the manifest plus rooms of the book whose settings list app records.
- `collectAddonReferences`: `room.turns` has no `ref`, so the secret filter never matched in a real room. References are now looked up by turn. A secret of a single turn removes that turn; one that rests on a whole stretch, or that the person only suspects or misunderstands, removes the sentences that tell it (`hushStory`), otherwise the recent conversation would be empty.
- `vaultLive`: once the vault was opened again in this session it stays in use, even if the script manager does not keep the setting.

### 1.11.23에 옮긴 설명 (제로랩 엔진)

- `addonPartners`: People to choose from. Passers-by are left out: someone must be a character of the plot, speak in three answers (fewer in a short room) or appear in three memories, and not be a plain word such as "점원" or "행인 1".
- `zlKb`: 제로랩 설정 창: 시안 구조(내 모듈 / 스토어 / 데이터 관리)에 기존 설치·삭제·가져오기 기능을 연결한다.
- `zlMq`: One light/dark choice (zerolab.theme) for this window and all apps. App screens inherit the colours from the host element.
- `covers`: A new reference is covered by the old one with its id, else by any old one of the same source that allows as much.
- `requestGeneration`: A sheet appears only when a person or an input must be chosen; the request text stays in its advanced section.
- `addonNumber`: Numbers written as text ("1.2k") and the reverse are accepted; objects, arrays and missing enums still fail.
- `extractTemplateClasses`: Allowed classes: the literal ones in the template, and `prefix-{{state.x}}` with the values declared for x.
- `subAnswer`: However the window goes away (cancel, backdrop, Esc, another window), a waiting zlConfirm is answered "no".
- `stageActions`: Dock buttons of the current step. Draw-based: draw → reveal → interpret → new draw / reinterpret.
- `window.addEventListener("keydown",e=>{if`: Registered on the window so it runs before the apps' own Esc handlers, which would close the whole app.
- `CHAR_CSS`: The character with the most lines, a registered one first; the memory list is only in 가나다 order.
- `renderZeroLabModal`: 2. Non-blocking Persistent Zero Lab Management Modal (preserves scroll position & partial DOM updates)
- `addonFormatError`: Output errors are AI format problems: tagged so that they are not explained as injection mismatches.
- `switchCategory`: Switching category only restores its unsaved work, else its newest record, else the first screen.
- `if(failed&&diagReason(failed)==="respons`: askAI has already logged a failed request; only an unreadable answer is logged here.
- `loading`: Inline status, not an overlay: the result and header stay usable while generating.
- `partitionVars`: Selections used in the prompt keep their records apart; display-only ones do not.
- `addonConfirm`: Without the Zero Lab screen there is no confirm window, so rights are never widened.
- `xPct`: dropped close to the right edge: snap back to it, otherwise keep the exact place
- `if(parsed.missing){`: Required text left out: ask once more, and keep whichever answer lacks less.
- `addonSvgDataUri`: Copying from an AI chat turns the SVG namespace into a Markdown link: always write our own.
- `addonMyName`: The name above the player's own bubbles; empty when it cannot be read soon.
- `CHAR_CSS`: Reference collector: keeps secrets from the chosen character's view (§6.1)
- `buildAddonPrompt`: Build the request text. Only the optional advanced preview ever shows it.
- `kept`: The AI answered but saving failed: keep the result and retry the save only.
- `addonCatalogInFlight`: Catalog fetch & SHA-256 verification (§9) — deduplicated & non-blocking

### 1.11.24

- `boardLike`: until 1.11.23 only an identical title was dropped, so a title with one word added came back. Two titles count as nearly the same when at least 70% of their letter pairs match; a different number ("3화", "4화") always makes them different. If every new post is a near copy they are kept, because the request has already been paid for. Dropped posts still count toward the asked number, so no extra request is made.

### 1.11.25

- `migrateAddonStorage` · "moved": a switch from IndexedDB to GM keeps the IndexedDB copies, so a record deleted on GM came back with the next switch. The switch now leaves a list of the keys it took along. When going back, a listed key that GM no longer has was deleted there, and its old copy goes too. The list is ignored when GM holds an older revision than at the switch (the script manager went back to older data). A key that is not on the list was left behind by an older version and is the only copy: if GM has a different record under it, the old one is kept as `before.<time>.<key>` instead of being overwritten.
- `addonRawDelete`: GM first, then the vault. The other way round, a second tab could read the older GM copy in between.
- `mutateAddon` · `inGm`: a record that was only in GM is put back into GM when the change fails; the vault may be the thing that is full.
- `collectAddonReferences`: with several people chosen, a secret is left out when any of them must not know it.
- `applyEditVerdicts` · `noLonger`: the protection of 1.11.21 kept "cannot come" although the refusal was the sentence taken out, because a one-letter word such as "못" is not among the compared words. A memory that tells a refusal, a cancellation or a negation is left to the AI's answer when the turn no longer has one, or when one was taken out.
- `gptToken`: without Web Locks another tab's new sign-in may be saved a moment after this tab was refused, so it looks again after 0.4 s.

### 1.11.25에 옮긴 설명 (제로랩)

- `zlBusy`: Same small blue-gray spinner as the viewer, inside a busy button.
- `memoryMaxChars:1000`: Spec §7: min(1000 chars, 10% of the room's injection limit).
- `emptyAddonManifest`: Crash-safe, multi-tab, vault-integrated storage (§10.1)
- `k`: Plaintext GM addon keys go only after the IDB copy is verified (§10.1)
- `addonCryptoDraw`: Declarative draw action using crypto.getRandomValues (§5.3)
- `zeroLabEmojiIcon`: A user preset without a chosen icon shows its own `icon` text (emoji).
- `mgrModal`: Persistent modal shell so body scrollTop is preserved across updates
- `renderSettingsRow`: 1. Unified Settings Row inside Addons Tab (#zlm-addon-engine)
- `collectAppData`: 콘텐츠별 저장 기록(생성 기록 + 앱 저장 키)을 방별로 모아 센다. 본편 기억은 건드리지 않는다.
- `ZL_BACKUP`: 전체 백업: 모든 방의 앱 기록·생성 기록·제로랩 기억. 앱(프리셋) 자체와 본편 기억은 담지 않는다.
- `COMMUNITY_DESIGN`: The community screen needs the design file of its own generation.
- `partners`: Rooms with several characters: who this app is about. The player is not one of them.
- `switchArc`: The relation and the running consultation belong to one person; readings already kept stay in one list.
- `withCancel`: The top button turns into 취소 for as long as an AI call (or the whole batch) runs.
- `to`: 웹소 게시판(커뮤니티 반응) 화면: 디자인 시안 구조 그대로, 기능은 기존 데이터·AI 호출에 연결한다.
- `boardActions`: 시안에 버튼이 없는 기존 AI 기능(재생성·댓글 더 생성·독자 답글·작품명 생성)은 호출부만 남겨 둔다.
- `dkey`: Records are kept under the partner's name of that time. Open the ones that hold something, whatever name they are under.
- `scanLove`: A record belongs to the name shown in it, so a person whose record sits under an older name is listed once. An empty record nobody chose is left out.
- `memoKey`: A memo is the partner's own reaction. One that repeats what was just said, or was signed by the user, is asked for once more.
- `to`: Notices belong inside the app: the panel's own status line is behind it and nobody sees it there.
- `rememberAnswered`: Switched on before answering: kept with the question and saved as soon as there is an answer to remember.
- `askHtml`: The user's own question: kept without an answer; the partner answers it together with the user's reply, so writing one costs no request.
- `if(catKeyOf(preset,ui.state)===catKeyOf(`: Show it only if the user is still on the category it was generated for.
- `zlError`: Zero Lab failures use the shared error toast under the Zero Lab name.
- `addonNullClone`: Prototype-free clone for templates
- `val`: Whitespace-only text is empty.
- `if(ui.records[0])showRecord(ui.records[0`: Open on the newest record and its category.
- `consultStep: "select", // select | room`: Consultation State (per-leader sessions)
- `reader`: Step 2: 1:1 Consultation Room
- `settingsBody.querySelector("#btn-toggle-`: Bindings: Section 3 (API·제로북 기억)
- `?\n반드시 JSON 객체 하나만 출력하라. 제한 HTML 본문은 "$`: HTML presets keep their other plain fields.

### 1.11.26

- `genReactions`: when the AI only gave titles the board already has, or no post, the run ended without a word. Seen in a real room when the board was generated twice for the same scene. It now asks once more with a clearer request, and if that brings nothing either, it shows the reason with a retry button. At most one extra request.
- `migrateAddonStorage`: "moved" is removed only after everything was copied and cleaned up. Before, a switch that failed half way lost the list, and the next try brought deleted records back.
- `applyEditVerdicts` · `NOT`: also words for a joke, a lie, a dream or a misunderstanding.
- `applyEditVerdicts` · `grew`: seen in a real room: a cancellation was added to an answer, and the whole reply was refused twice because the AI left out related story sentences. When the edit only added sentences, a sentence the AI leaves out in the second round too stays as it is, so the new one gets into the story. An unusable correction, or an edit that took something out, is still refused.

### 1.11.27

- `editLines`: Zeta writes narration as `*…다.* *…다.*`. The split looked for a space right after the full stop, so a starred paragraph counted as one sentence, and one sentence added at its end was sent to the AI as a rewrite of the whole paragraph (seen in a real room). Closing stars and quotes may now stand between the full stop and the space.
- `applyEditVerdicts` · `grew`, `held`: if sentences were only added, what the story told before still happened, so a "drop" is not carried out. If the AI dropped a sentence and did not write the new one either, the answer is refused, so the new event is not lost without a word.
- `settleEdits`: a refused answer leaves its kind in the diagnostics: `err-syntax` unreadable, `missing` entries, `type` wrong shape.

### 1.11.28

- `recutEdit`: 1.11.27 cuts sentences finer than before, but an edit that was already waiting still held whole paragraphs. When the added sentence was deleted again, the two did not cancel out and the deleted sentence went into the story as a new one (seen in a real room). A waiting edit is cut again before it is joined with a new one or sent.
- `applyEditVerdicts` · `held.add(-1)`: seen in a real room: the story already told the added sentence, and the AI twice gave a correction that did not fit it, so the edit stayed waiting. When sentences were only added, such a correction is ignored in the second round, as long as the new sentence itself got an answer.
- `const newTurns=(rows,cap)=>{`
  Reference text that is too long loses its oldest part (1.11.29): whole newest turns, or the end of one very long turn. A story keeps its first quarter up to a sentence end and its latest part from a sentence start. Before, long rooms always sent the same opening scenes.
- `for(let turn=0;turn<2&&(wantQ&&!qs.length||!single&&!diary);turn++){`
  Love It!: what the first answer left out is asked for once more; what came is kept, even when the second request fails. Nothing at all is the only error.
- `const threadHtml = q =>`
  Replies under the partner's memo live in qa[].thread as {me,text,at}. The last ten are sent with the next reply; a reply that fails leaves what was typed in the box.
- `function sameTurnRefs(room,baseRefs,turns){`
  Sending the next message gives the last answer a candidate id and so a new reference while a summary is waiting. Same turn id and same words (editKey) are the same source; anything else stops as before and the paid answer stays as a draft.
- `let q;try{if(!raw.startsWith(GPT_REDIRECT))throw 0;`
  Another page's address (the sign-in page itself, an old clipboard) does not end the sign-in: the person can copy the right one and paste again.
- `function keepTurnOrder(turns){`
  room.turns is sorted by timestamp whenever a room is loaded. A turn seen for the first time gets the current time, also when it is an old one (a longer read, or one deleted turn that lets an older one back into the 50). Times are lowered from the newest turn backwards so that the order of the conversation always wins; it also repairs rooms saved in the wrong order.
- `preset={...preset,references:[{id:"known",`
  The partner writes here: what they do not know stays out of every reference, whatever range is chosen. A reference with perspective "target" switches the protection on (collectAddonReferences). It is added in code and not in addons/love-it/preset.json, so that a copy installed earlier is protected as well.
- `collectAddonReferences`, 1.11.33: "uncertain" and a knowledge card with nothing recorded about the person count as not known. Sentences and cards that tell them are left out; whole turns are cut only for "unknown" and "conflict".
- `else room.turns.push({ turnId, user, ai: aiText`
  The time of a new answer comes from the server, other times from the device. It is always put after the last known turn.
- `function withoutTouchedNotes(`
  Notes changed while the AI was writing win; the rest of the answer is kept. Compared by content, not only by id: a new note with the same key, a deleted note and the one current state count as touched. Their ids are also taken out of the ids the answer may change.
- `async function finishLeftDraft(`
  Only drafts with `words` (made automatically, without "check before saving"). turnEdits gives a rewritten answer its new reference, also inside the draft, so references alone would accept a summary of words that are gone; the fingerprint of the summarized words decides.
- `const sameQ=(a,b)=>`
  Share of three-letter pieces, both ways, at least 80%. One way or a lower bar also drops different questions built alike ("the most thankful moment" / "the most hurtful moment").
- `const sameScene=(a,b)=>`
  Share of the new diary's content words (no names, no words of time) that the old one has too. Measured on six real diaries: 0.31-0.47 for the same scene, 0-0.10 for different ones; 0.22 lies between. Under eight words nothing is decided.
- `const grownTurn=(ref,t)=>`
  "Continue" adds a reply to the last turn, so its reference changes although every earlier word is still there. A reference is a hash over the turn's rows, so the shorter turn can be recognised from the reference alone, without the older rows; this also frees rooms that an older version had already stopped.
- `function reopenGrownTurn(room){`
  The story keeps its text and only gives up the last turn, which the next summary reads again in full. Treating the new reply as an edit would need an AI connection and cuts long replies. A paragraph that told only this turn is taken out (seen live: the same sentence twice); a paragraph on several turns stays, because the other turns would be lost. An unfinished full build keeps its own reference (checkInitialSource accepts it) so that the reply is read after the build.
- `function commitInitialPart(` (a small edit gave the turns new refs)
  The stored build is the one that was given the new references; the answer's references are translated by position. The edited words wait in pendingEdits (holdEdits also counts the parts of the build), so accepting the answer does not lose the edit.
- `const guard=()=>{if(ctrl.signal.aborted)` (Zero Lab `startGeneration`)
  Leaving the room only detaches the request (`ctrl.keep` in `handleRoomChange`): the answer is already being paid for, so it finishes and is saved under the room id taken at the start, never the current one. No second request is made after leaving. Cancel and closing the viewer still abort it. The three built-in apps have their own request (`runAi`) without `keep` and stop as before.
- `if(frame&&cached&&compareVersions(` (iOS loader `main`)
  Both the page and the chat frame used to download, compile and store the same 1.6 MB at an update. The frame now runs what is stored unless there is nothing it can run; for one page view it may be one version behind the page.
- `const addonRuns=new Set(),dropRuns=` (Zero Lab)
  A request that outlives its room is listed until its result is saved. Deleting the room or that module's records there aborts it, so a late answer or a "try again" cannot bring deleted records back. Only this tab is covered. A module that was removed is refused inside `saveAddonRecord`.
- `await serializedMutation("addon",async()=>{await migrateAddonStorage(` (`switchArchiveStorage`)
  The copy and the switch happen under the add-on lock: a result saved in between used to go to the old place after it had been copied.
- `// Refused mostly for an account whose plan has no access` (`gptLoginFinish`)
  OpenAI's guide says to sign in again with the issued client ID after `invalid_grant`, and 1.11.39 did. In a real test an account without plan access got a code that was then refused; signing in again as that app ended on "this workspace and plan cannot continue", because an app stays tied to the account that registered it. A new registration with a subscribed account worked at once, so a refusal now starts over. The server gives the same answer for an expired, used or wrong code, so the message says what to check, not what happened.
- `await set(GPT_PENDING,{clientId,run:p.state});` (`gptLoginFinish`)
  A code works once. After the exchange the pending record keeps only the app and which sign-in is being checked, so a failed check never offers the used address again. `gptStore` saves a first sign-in only while that record is still its own: signing out or starting over in any tab drops the late result, whose session is then ended on the server.
- `old.clientId&&!own?60000:600000` (`gptLoginUrl`)
  A retry as a kept app can end on an error page that never comes back. Pressing the button again after a minute registers anew instead of opening the same address for ten.
- `githubFile`
  raw.githubusercontent.com limits requests per address and answers 429 for a while. A phone network shares one address between many people, so a reader can be refused without having asked for much. Three tries in about six seconds, then a message with the HTTP number. No other host is used: the catalog stays on the one allowed address and every file is still checked against its hash.
- `installIsolatedRelay` · message source
  Tampermonkey can run the script with a wrapped `window`. Messages posted by the page then have the real window as `e.source`, which is never equal to the wrapper, and every signal was dropped on Firefox. `document.defaultView` is the real window in that case. The origin and the one-time token are still checked.
- `installIsolatedRelay` · rebuilt response
  Hand each chunk on as received. A copy made in the script's world is hidden from the read result (`value` is missing).
  In Firefox's isolated script world, passing an underlying source to `new ReadableStream` throws "Permission denied to access property autoAllocateChunkSize". The page had already received its answer, but the copy for Zerobook was lost and the injection was recorded as failed. A `TransformStream` created without arguments is allowed. When the reader gives up, `writer.closed` rejects and the page is told to stop.
- `for(let i=active.length-1;i>=0;i--){`
  The state note and a carried-over story tell it too. A current-state note is always on by default and a story carried from another room becomes an always-on world note, so neither is stopped by the speaker rule. New presets leave out only the sentences that tell a secret the present speaker does not know (1.11.48). Locked, fixed and hand-written notes stay whole, and the legacy preset is unchanged.
- `if(requestMayHaveBeenGenerated(e)){const n=Math.max(10,archiveInterva`
  The answer may exist and be billed. The message says nothing was sent again, but the next turn used to send the same part once more, every turn. Automatic summaries of this room now rest for one interval (at least ten turns); pressing the summary button starts at once and lifts the rest (1.11.48).
- `await serializedMutation("addon",async()=>{await migrateAddonStorage("`
  Another tab may have saved since the copy. Moving the add-on data takes time; the copy is compared once more under the archive lock right before the mode changes, so a memory saved meanwhile is never left behind (1.11.48).
- `const state=await getState(),room=state.rooms[id];`
  Summaries go on while the dialog is open. The state read before the dialog was refused as an old revision, so read it again and stop only when this room's story really changed (1.11.48).
- `const storyBase=cards=>normalizeCards(`
  Only the records it rewrites count. An independent-record analysis changes spine and episode notes only; an unrelated card used to throw away the finished, paid parts (1.11.48).
- `const decode=x=>x.replace(`
  Also with comments kept. Removing comments first hid url() from the check when the comment marks stood inside strings; the page would have loaded it. Both forms are checked, and </style is refused (1.11.48).
- `async function dropUnusedResources(tx){`
  Pictures and data no installed module uses any more. They stayed after a module was removed or updated until the 10 MiB limit refused new modules. Templates stay: old records are drawn with them (1.11.48).
- `const boardOut=(k,r)=>{`
  Some models send the bare list, or one item, without its wrapper. Seen live with Gemini Flash-Lite through OpenRouter: the posts were fine, but `[…]` came instead of `{"posts":[…]}`. The board saw no posts, asked again (billed twice) and gave up. The list, a single post and a wrapped list are all accepted now, for posts and for comments (1.11.49).
- `const old=await get(GPT_PENDING,null),own=(await getSecrets()).chatgpt`
  Reuse a sign-in started in the last 10 minutes; a retry as a kept app only for one.
- `if(e.zlmHttp===400&&(await get(GPT_PENDING,null))?.state===p.state)awa`
  Refused mostly for an account whose plan has no access: start over, so another account can be chosen.
- `return gptRefreshing||=serializedMutation("gpt-refresh",async()=>{`
  One refresh at a time across tabs; a tab that lost the race never removes the winner's sign-in.
- `const NAME_END="(?=[^가-힣]|$|[이가은는을를의와과랑도만야아여한에께씨님군양네선형오누언라로으처보까부마조하밖였일`
  What may follow a name: a particle or a form of address, not the rest of a longer name (김수 / 김수현).
- `const voices=[...new Set([...t.ai.matchAll(/^(?:\[([^\]\n]{1,40})\]|@(`
  The only one who answers was spoken to, so "X에게 이건 비밀이야" and "X에게 말하지 말라고" name the listener.
- `function sameTurnRefs(room,baseRefs,turns){`
  The next message gives the last answer a new reference. Same words are the same source; other words are not.
- `function hiddenEcho(tail,report){`
  Zeta never shows a closed comment, so a changed copy may go. An open one stays in the page: every line must be ours.
- `if(![window,document.defaultView].includes(e.source)||e.origin!==origi`
  Tampermonkey hands the script a wrapped window, so the page's own messages come from another object.
- `function reopenGrownTurn(room){`
  The last turn told in the story went on: read it again next time instead of setting the story aside.
- `for(const [k,old] of job.rows.entries()){`
  Nothing was taken out: a sentence left out twice, or dropped, stays as it is.
- `function keepTurnOrder(turns){for(let i=turns.length-2;i>=0;i--)turns[`
  Turns are sorted by time later on: an older turn read late must not end up as the newest.
- `const heard=new Map((Array.isArray(value.new)?value.new:[]).map(v=>[Nu`
  Every new sentence needs an answer, except on the last try.
- `try{await saveState(state,"서사 요약 초안 생성");break;}catch(e){if(attempt>1|`
  Another tab saved in between: read again instead of losing a paid answer.
- `// ZEROLAB_USER_STORE_BEGIN Modules by other users.`
  The operator approves every version; here the list signature, the file hash and the module rules are checked again. "New" lasts three days from the first time a module was published, not from its last update. A first install is counted once, by module only. A module taken down keeps its records but makes nothing new. A pasted file with a store-form id is installed as a copy, so it cannot take the place of a store module.
- `// MY: the maker key is never part of the backup file.`
  The key signs uploads and shows who made a module. It stays in the add-on storage and is only written out when the person saves it. `shown` keeps the icon, name and description last sent to the store, so the next version starts from them even if the module here is called something else.

## 1.11.59

- `draftMode`: the AI tidy-up draft lost who may know a fact and whether a card was switched off, and every new card came in as "auto". The request now asks for the ids each card was written from. A card from a guarded or switched-off origin starts switched off; so does one without a usable origin, or one that shares three facts with such a card, when the room has any.
- `sceneKnowledgeGuard(strict)`: new presets only. An "always" note that names the speaker under "does not know" is held back. Locked cards, fixed facts and the state note stay as they were: a lock is the user's explicit word, and the state note is needed as a whole.
- `memoryWithCards`: while a secret is held back, sentences that tell it are also taken out of other automatic notes (events, items, relations). A note whose "knows" list covers every speaker the secret is kept from is left alone, and so are notes the user wrote or locked.
- `modeAt` / `keepSwitch` / `mergeCards`: the list switch does not move `updatedAt`, because that is the version of the text and running summaries compare it. The time of the switch is kept separately; it decides the mode in a merge of two copies and when an automatic lorebook update is undone.
- `putCarrier`: a plain reply was written without reading it again, so an edit made in another tab between the history read and the PUT was replaced by the older text plus the memory block. Now every write is preceded by a read. The API has no conditional write, so an edit within that last round trip cannot be ruled out. `zlmUntouched` marks a failure before the PUT; the backup made for it is removed so that the next send starts from the current text.
- `readCarrier`: a cut-off answer and a reply beyond the last ten messages both counted as "deleted", and the backup was set aside. Message numbers grow with time, so a list that shows an older message without the reply proves that it is gone. Older pages are read until then (ten pages at most); anything else is an error and the backup stays.
- `detachCarrier`: `older` holds up to 19 earlier backups under the same key, newest first.
- `mergePendingEdits`: with the same verification time both copies had the same edits queued, so one that is missing was dealt with.
- `checkLauncher`: the icon check ran once, twenty seconds after the page opened. It now runs every five seconds in the parent page while the tab is visible, which also covers headers that appear through a class or style change.

## 1.11.60

- `backupGaps` / `exportZeroLabData`: the list of records in the settings can name records whose text is not on this device. Such a file used to restore as if it were complete and replaced good lists. Import refuses it until the user says so.
- `regAppKey`: app data is written first and its name is listed after. If the listing fails the data is there but no backup or size count sees it, so the failure is shown with a retry, and tarot lists existing data again when it opens.
- `keep` (tarot): the answer costs an API call, so a failed save keeps it on screen and retries the save only. The retry is refused when the stored data changed after the viewer was closed.
- `ownMem` / `otherIds` (love it): memories carry the partner they belong to. Older ones that cannot be told apart are kept rather than deleted.
- `sameRoomRows`: every message names its room. One foreign row stops the read; the ledger must never be replaced from a mixed answer.
- Empty chat answer: an empty first page with earlier rows on file is read again in full, and a fully empty result once more after a pause, before it is believed.
- Dark module frame: a module that writes its own colours was made for them. Turning only the page behind it dark could leave dark words on a dark page, so those modules keep their look; the rest follow the theme through the `--zl-*` names.
- `settingsChanges`: settings have no date, so the newer side cannot be found by itself. The user chooses; "keep" still brings in settings of rooms this device does not know.
- `invalidateArchive`: an automatic summary draft is released again under the same conditions as a manual one: same turns in the same order, same story version, same notes.
- `storePatchMaker`: an upload can outlast a key change in another tab. Notes about the upload are added to the stored key only if it is still the same key.
- `cloudPages`: the servers cut the list at 1000 items. They now answer in pages, continued from the last item rather than from a count, so a backup made in between cannot shift the rest. A server without pages is recognised by the missing `paged` mark.
- Module number before sending: the server answers a repeat of the same file with "already waiting", but only if the number is the same. It is stored first, so a lost answer leads to the same number.

## 1.11.61

- Focus ring: no button carries one, by the user's decision (1.11.3 dialogs, 1.11.62 everywhere). Text fields keep it. Keyboard focus shades a button instead.
- ZeroLab ring uses `:where(#zlm-zerolab-host)` so app rules keep their inner offset, and the rule cannot reach the site's own buttons.

## 1.11.63

- ZeroLab window keys: one capture listener on `window` picks the front window (question, sheet, then settings). A visible app viewer is skipped because Arcana closes itself on Esc and closing a viewer cancels a generation. With text typed in a field the first Esc only leaves the field, so a pasted module is not lost by one key. An open `dialog` (confirm, release notes) keeps its own keys.
