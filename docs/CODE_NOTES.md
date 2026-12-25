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
- `function requestMayHaveBeenGenerated(error){return !error?.zlmHttp&&Nu`
  One rule for every automatic resend. A request that was sent and then ended with no HTTP answer after the first seconds may be running (and billed) on the server: it is never sent again on its own. Only a connection that failed within seconds, before anything could have been processed, may be retried once.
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
  Same strict parser as everywhere. Only when the first parse fails: raw line breaks and tabs inside a quoted value are escaped, and a comma before a closing } or ] outside quotes is dropped. Words before and after the one object are left out; a second object or any other bracket there means the answer is refused. Nothing is added, closed or guessed.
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
