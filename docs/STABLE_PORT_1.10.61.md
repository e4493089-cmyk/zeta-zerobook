# 안정판 이관 계획 (beta 1.10.61 → 1.10.62 갱신 → 안정판)

작성: 2026-12-22 · 비교 기준: **origin/main 1.9.40 (be554ef)** ↔ beta 1.10.62(5장이 최신 목록). 이 문서는 계획이다. **안정판에는 아무것도 옮기지 않았다.**
도구: `git fetch origin` 후 안정판 별도 워크트리를 만들고 `node tools/check-common.cjs <안정판 폴더>`(중요 28개) 또는 `--all`(전체 1,158개), 한 함수만 보려면 `--diff 함수이름`.

## 0. 비교 기준을 바로잡은 내용
- 이전 비교는 로컬 `main`(1.9.27)을 썼다. 로컬 main은 origin/main보다 **15커밋 뒤**였고 실제 최신 안정판은 **1.9.40**이다. 안정판에만 있는 커밋은 21개가 아니라 **36개**(베타에만 있는 커밋 145개, 공통 조상 9e78eec).
- 안정판 전용 36커밋 중 코드(`zerobook.user.js`)를 바꾼 것은 21개다. 나머지는 README·HANDOFF·파일 정리다. 각 커밋의 추가 문구를 베타 소스에서 찾아 확인했다. 남은 "베타에 없음"은 **업데이트 팝업 문구**(베타는 1.10.61 한 개 목록을 새로 씀)와 코드 정리로 사라진 문자열뿐이었고, **기능 자체가 빠진 것은 찾지 못했다**. (InfoBox 코드블록 재구성, 안전 정책 거부 30분 중지, Firefox 훅 복구, 로어북 분류 동의어, 업데이트 점·팝업, 혼합 플러그인 주입, ChatGPT 대기 시간, 분할 요청, 요약 추론 끄기, 방 전환 보호 모두 베타 코드에 있다.)
- 단, **베타에 있다는 것은 문구·함수 존재 확인**이다. 동작 동일성은 아래 7개 함수만 코드로 비교했고 나머지 67개 구현 차이(`--all`의 "구현 차이")는 베타의 의도된 변경(최초 요약 구간·모델 한도·삭제 메타데이터·진단 등)이다. 목록은 `node tools/check-common.cjs <안정판> --all`로 다시 만들 수 있다.

## 1. 공통 함수 7개 차이 (안정판 1.9.40 대비)
| 함수 | 정확한 차이 | 바꾼 이유 | 옛 버그 재발 위험(안정판 쪽) | 안정판으로 | 함께 옮길 것 | 필요한 시험 |
|---|---|---|---|---|---|---|
| `handleClick` | "엔진 저장" 분기 2곳이 폼 스냅샷에서 `chunkChoice, chunkCustom`을 더 읽어 `initialChunk:initialChunkChoice(...)`를 설정에 저장 | 첫 전체 요약의 구간 크기(자동/30/50/100/200/직접) 설정 추가 | 기능이 없을 뿐 버그는 아님 | **B(기능)** | `initialChunkTurns`, `initialChunkChoice`, 설정 기본값 `initialChunk`, 설정 폼의 select·input, 시작 안내 `initialStartNotice`, 팝업 문구 | `zerobook-initial-plan.cjs`, `ui/panel-sweep.cjs`, 설정 저장 왕복 |
| `deleteCard` | 삭제 기록에 `deletedBy:"user"` 추가 | 사용자가 지운 기억을 AI 정규화가 "근거 없음"으로 보고 되살리던 오류(6e8ef49) | **있음** – 안정판은 사용자가 지운 카드가 병합·정규화에서 다시 생길 수 있다(재현은 베타의 `zerobook-memory-merge-real-flow.cjs`를 안정판 함수에 대고 확인 필요 → E) | **A(버그 수정)** | `normalizeCards`의 deleted 메타데이터 보존 분기(`deletedBy/deletedReason/deletedEvidence`), 병합기 `ai-delta`, 백업 복원 정규화 | `zerobook-memory-merge-real-flow.cjs`(베타 시험을 안정판 함수에 대고 실행), `zerobook-backup.cjs` |
| `sameMultiCarrier` | ① 앞 공백 손실 허용을 첫 말풍선만이 아니라 **모든 말풍선**으로 확대 ② `leadingLoss(suffix)`로 말풍선 뒤에 붙은 캐리어 종료 표식과 함께 손실돼도 같은 말풍선으로 판정 | 서버가 정규화하면서 둘째 이후 말풍선의 앞 공백·줄바꿈이 줄어들면 주입이 "다른 말풍선"으로 보고 재주입·실패하던 문제(939f5ea) | **있음** – 안정판은 첫 말풍선만 보정하므로 둘째 이후 말풍선이 같은 방식으로 깎이면 주입 재확인이 실패할 수 있다 | **A** | `sameCarrierPart`, `verifyCarrierPart`, 복수 말풍선 주입 시험 | `zerobook-multi-boundary.cjs`, `zerobook-multi-fuzz.cjs` |
| `generateVerifiedSummary` | ① `partNo/partTotal`을 계산해 요청 옵션 `part, parts`와 이어받기 정보에 담음(진행 표시용) ② 느린 요청 분할 조건을 `splitSlowRequest(...)`에서 `e.zlmSplit`로 교체 | ① 긴 대화를 나눠 요약할 때 몇 번째/총 몇 번인지 표시 ② 시간 초과만 보고 나눠 재전송하는 것을 없앰(아래 `splitSlowRequest`) | ②는 아래 | ① C(UI) ② A | `summaryStep` 문구, 진행 표시 | `zerobook-summary-split-login.cjs`, `ui/build-loop-timeouts.cjs` |
| `splitSlowRequest` | 베타에서 **삭제**(안정판: 프롬프트 12,000자 이상 또는 대기 15분 이상이고, 반복 시간 초과이거나 20초 이상 기다린 뒤 시간 초과면 요청을 쪼개 다시 보냄) | 응답을 못 받았다고 시간만 보고 쪼개 재전송하면 AI는 첫 요청의 답을 만든 뒤라 **요금이 두 번 나감**. 이제 서버가 입력 초과를 알려 줄 때(`e.zlmSplit`)와 사용자가 직접 재시도할 때만 나눈다(25df410, 의도적 제거) | **있음(요금)** – 안정판은 20초 이상 무응답 뒤 자동 재전송할 수 있다 | **A** | `generateVerifiedSummary`, `collectFullHistoryNow`의 `slowSplit`, `runInitialBuild`, `zlmRepeatedTimeout`, `zlmWaitMs` 소비처 | `zerobook-summary-split-login.cjs`, `ui/build-loop-timeouts.cjs`, 모의 서버로 "답 없음 ≥20초 → 재전송 0회" 확인 |
| `gptLoginFinish` | 로그인 끝에 `clearSummaryModelBlocks("chatgpt")` 호출(요약 모델 차단 기록 지우기) | ChatGPT를 새로 로그인했는데 이전 오류로 막아 둔 모델이 계속 막혀 있던 문제(b45c76e) | **있음** – 안정판에는 `clearSummaryModelBlocks` 자체가 없다. 재로그인 뒤에도 차단이 남을 수 있다 | **A** | `summaryModelBlocks` 맵과 차단/해제 조건 분리 로직, 연결 변경·키 저장 때 해제 | `zerobook-model-block.cjs`, `zerobook-summary-split-login.cjs` |
| `diagnosticRecord` | ① 모델 항목 검사에 비밀값처럼 보이는 문자열(긴 영숫자, `sk-`, `AIza`, `bearer`, 토큰 등)을 거르는 조건 추가 ② 요청 식별자(`requestId`, `q`로 시작하는 짧은 무작위 문자열)를 기록 허용 | ① 진단 로그에 모델 이름 자리로 비밀값이 새는 것을 막음 ② 한 요청의 시작·재시도·결과를 묶어 보기 | ①은 안정판에도 `^(gemini|vertex)/gemini-...` 정규식이라 노출 위험이 낮지만 **새 연결(Claude/OpenAI/ChatGPT)** 모델 이름은 이 규칙을 받지 못함 | **A(①) + C(②)** | `sanitizeDetailedReport`, 진단 보내기, 요청 식별자 생성 | `zerobook-diag-privacy.cjs`, `zerobook-diag-request-id.cjs` |

> 안정판 1.9.40에도 Claude(`askClaude`)·ChatGPT 구독(`chatgptAuth`) 연결은 있다. 다만 `modelIdRules`/`modelCapacity`(모델 한도 표)는 **없다**. 그래서 한도 관련은 버그 수정(A)이 아니라 새 기능(B)이고, `gptLoginFinish` 수정은 `clearSummaryModelBlocks`·차단 조건 분리를 같이 옮겨야 한다.

## 2. 이관 분류
### A. 반드시 옮길 버그 수정
1. 삭제한 기억 되살아남 — `deleteCard`(+`normalizeCards` 삭제 메타데이터). 영향 큼, 작음. 순서 1.
2. 시간 초과 기반 자동 분할·재전송 제거 — `splitSlowRequest` 삭제, `generateVerifiedSummary`·`collectFullHistoryNow`. 요금 문제, 순서 2.
3. 복수 말풍선 앞 공백 손실 — `sameMultiCarrier`. 순서 3.
4. ChatGPT 재로그인 시 차단 해제 — `gptLoginFinish`+`clearSummaryModelBlocks`+차단 조건 분리. 순서 4.
5. 진단 모델 이름 비밀값 거르기 — `diagnosticRecord`. 순서 5.
6. (해당 없음) 모델 입력 한도 판단 오류는 베타에서 도입한 표·정규식의 문제였고 안정판에는 그 코드가 없다. 새 기능(B)으로 옮길 때 정확한 ID 표 방식으로만 옮긴다.
7. 베타 1.10.61에서 이미 고친 항목 중 안정판에도 있는 것: 기억 병합 삭제 메타데이터, 취소·재개·저장 공간 부족 시험에서 드러난 처리(HANDOFF의 1.10.61 항목 참고).

### B. 가져올 새 기능
- 첫 전체 요약 구간 설정(자동/30/50/100/200/직접) + 모델별 입력량 계획 + 시작 전 안내 (`initialChunkChoice`, `initialCaps`, `modelCapacity`, `initialBuildEstimate`).
- 모델별 한도 표와 공급자 메타데이터 조회(`modelIdRules`, `loadModelMeta`) — `docs/MODEL_LIMITS.md`.
- 요청 식별자 진단.

### C. UI 개선
- 요약 진행 "몇 번째/총 몇 번" 표시, 시작 안내 문구, 설정 폼의 구간 선택. 패널 디자인은 안정판 것(접이식 메뉴·간격 통일 1.9.38)과 충돌하지 않게 beta 설정 폼만 이식한다.

### D. 제외
제로랩 엔진·플러그인(`ZEROBOOK_ADDON_ENGINE`), 제로랩 앱(러브잇, 커플 타로, 웹소), 툴바·설정 창, 모듈 스토어, 베타 전용 실험, `ADDON_MEMORY_INJECTION_ENABLED`. 안정판 에디션 분리(`EDITION`) 규칙 유지.

### E. 추가 검증 필요
- 실제 모델 품질(큰 창에서 한 번에 요약했을 때 기억 품질 저하 여부) — 실제 계정·모델이 필요해서 모의로 확인할 수 없음.
- 실기기(Android Firefox, iOS Safari/Tampermonkey, 데스크톱 Chrome) 확인.
- 실제 제타 서버(정규화 방식, 응답 지연)와의 호환 – 하네스·모의 서버 결과와 따로 기록한다.
- 안정판 1.9.40이 OpenAI API 직접 연결을 갖고 있는지, 첫 전체 요약이 어떤 고정 규칙으로 나뉘는지는 이관 시작 때 다시 확인한다(B 범위가 달라진다).

## 3. 이관 순서 제안
1. 안정판 새 브랜치(예: `stable-port-1.9.41`) 만들기 — main은 사용자가 직접 병합.
2. A-1 → A-2 → A-3 → A-4 → A-5, 각 항목마다 해당 시험을 먼저 안정판에 복사해 **실패 확인 → 수정 → 통과** 순서.
3. B 기능은 설정 저장 형식(`initialChunk` 추가)을 데이터 마이그레이션 없이 읽도록 하고, 안정판→베타→안정판 왕복 백업 복원을 확인.
4. C UI, 팝업 문구(쉬운 문장), 버전 올림은 마지막.
5. 매 단계 `node tests/run-all.cjs`(안정판), 코어 크기 기준은 안정판 기준값을 따로 정한다.

## 4. 기능별 비교 요약 (안정판 1.9.40 ↔ 베타 1.10.61)
| 영역 | 상태 |
|---|---|
| 자동 수집·주입 | 동일 계열. 베타만: 모델 한도 기반 구간, 요청 식별자 진단 |
| 복수 말풍선·플러그인 | `sameMultiCarrier` 보정이 베타에 더 넓음(A-3) |
| 첫 전체 기억 만들기 | 베타: 구간 설정·모델별 한도·시작 안내·입력 초과 재분할 시험. 안정판: 고정 규칙 |
| 자동/수동 요약 | 베타: 시간 초과 자동 재전송 제거(A-2), 요약 모델 차단 해제 조건 |
| 기억 병합·삭제 | 베타: 삭제 메타데이터 보존(A-1) |
| 인물·관계·세계·로어북 | 동일(로어북 분류 동의어 포함 확인) |
| API 연결·모델 | 베타: 모델 한도 표·메타데이터(B) |
| ChatGPT 구독 로그인 | 베타: 재로그인 시 차단 해제(A-4) |
| Google Drive 백업·복원 | 함수 `restoreBackup/restoreCloudBackup/mergeRoomBackup/backupRestorePlan`는 동일 |
| 오류 진단 | 베타: 비밀값 거르기·요청 식별자(A-5) |
| 설정 저장 | 베타: `initialChunk` 추가 |
| UI/모바일 | 안정판: 접이식 메뉴·간격 통일. 베타: 제로랩 툴바·설정 창(D) |
| 업데이트 확인·팝업 | `readUpdateDot/zbUpdateCheck/paintLauncherAlert` 동일 |
| iOS 로더 | 베타 로더 1.2.2, 안정판 로더는 별도(안정판 쪽 `zerobook-ios-loader.user.js`) |
| 브라우저 호환 | Firefox 훅 복구(1.9.31/1.9.33)는 베타에 있음 |
| 데이터 이전 | `initialChunk` 없는 설정 → 자동(기본값), 삭제 메타 없는 옛 카드 → 그대로 읽힘 |

## 5. 1.10.62 갱신: 안정판에 옮길 항목 전체 목록 (2026-12-22)
이번 갱신으로 바뀐 것: 모델 메타데이터 캐시가 **24시간이 지나도 갱신되지 않던 오류**를 고쳤다(5-1). 그래서 모델 한도를 옮길 때는 **1.10.62의 `loadModelMeta` 계열을 옮긴다. 1.10.61 것은 옮기지 않는다.** 아래 표의 "시험"은 안정판에 먼저 복사해 실패를 확인한 뒤 옮기는 시험이다. 전부 이관 계획이며 **안정판(main)에는 아무것도 반영하지 않았다.**

| # | 항목 | 분류 | 옮길 함수·설정 | 시험(`tests/zerobook-*.cjs`) | 메모 |
|---|---|---|---|---|---|
| 1 | 모델 메타데이터와 캐시 | B(기능) + 1.10.62 오류 수정 | `modelIdRules` `validModelMeta` `modelCapacity` **`modelMetaFresh` `modelMetaShared` `openRouterModels` `loadModelMeta` `loadModelMetaNow`** + 상수(`MODEL_META_*`) · 호출처 `initialSizing`·가져오기 작업 생성·설정 화면 계획 표시 | `model-capacity` **`model-meta-cache`** | 24시간 만료(메모리·저장소), 실패 시 마지막 정상값, 10분 대기, 동시 요청 합침. 안정판에는 이 코드가 아예 없어서 처음부터 1.10.62 형태로 들인다 |
| 2 | 최초 요약 구간 설정 | B | `initialChunkChoice` `initialChunkTurns` `setInitialChunkForm` 설정 `initialChunk` + 설정 폼의 선택 칸 | `initial-plan` | 없는 설정은 자동으로 읽힘(마이그레이션 불필요). 왕복 백업 확인 |
| 3 | 대용량 요약 | B | `initialCaps` `adaptBuildPlan` `partInputChars` `promptOverWindow` `singleTurnOverflow` `initialOutputTokens` | `initial-plan` `scale` `summary-fullness` | 모델 한도(1번)에 의존 → 1번 다음 |
| 4 | 예상 API 호출 횟수·시작 전 안내 | B | `initialBuildEstimate` `initialStartNotice` `renderInitialPlan` | `initial-plan` · 도구 `tools/measure-initial-calls.cjs` | 요금은 계정마다 달라 계산하지 않는다(문구 유지) |
| 5 | 변경분 기억 병합 | B | `applyNoteUpdates` `parseNoteUpdates` `notePromptContext` `consolidationTarget` | `memory-delta` `memory-continuity` `memory-real-chain` | 실제 `isLocked`·`noteKind`를 쓰는 연결 시험(`memory-real-chain`)을 같이 옮긴다 |
| 6 | 삭제 기억 재생성 방지 | **A(버그)** | `deleteCard`(`deletedBy:"user"`) `deletionMeta` `normalizeCards` | `memory-real-chain` `memory-delta` `mock-lifecycle`(복원 후에도 삭제 유지) | 순서 1(2장 A-1). 안정판에서 먼저 실패를 재현 |
| 7 | 기억 선별 개선 | B | `noteRank` `noteScore` `historyContext` `notePromptContext` | `memory-select` | 요약 요청에 넣을 기억만 고른다(저장된 기억은 지우지 않음) |
| 8 | 프롬프트 최적화 | B | `prompt-compact` 계열(`promptOverWindow` 포함), 요약 가득 참 처리 | `prompt-compact` `prompt-trim` `narrative-budget` `prompt-references` | 4번과 같은 줄에서 바뀐 곳이 많아 함께 옮김 |
| 9 | 중복 재전송 방지 | **A(요금)** | `splitSlowRequest` 삭제, `requestMayHaveBeenGenerated`, `generateVerifiedSummary` | `no-double-bill` `summary-transport` `call-flow` | 순서 2(2장 A-2) |
| 10 | 모델 오류 반복 방지 | **A** | `summaryModelKey` `clearSummaryModelBlocks` `gptLoginFinish` + 차단 조건 분리 | `model-block` | 순서 4(2장 A-4) |
| 11 | 진단 모델명·요청 식별자 | **A** | `diagnosticRecord`(비밀값 거르기, `requestId`) | `diag-privacy` `diag-request-id` `report-payload` | 순서 5(2장 A-5) |
| 12 | 복수 말풍선 주입 개선 | **A** | `sameMultiCarrier` `leadingLoss` | `multi-boundary` `multi-fuzz` `mixed-plugin` `inject-shapes` | 순서 3(2장 A-3) |
| 13 | 모바일 UI 수정(본체) | C | 측정으로 확인한 본체 차이는 CSS 한정: `100dvh` 11곳(안정판 9곳), `overscroll-behavior` 7곳(안정판 6곳). 본체의 다른 모바일 차이는 찾지 못했다(`visualViewport`·`safe-area` 같음) | `layout-spacing` · 화면 시험 `panel-sweep` | 안정판 1.9.38 정돈 UI와 충돌하지 않게 차이 나는 CSS 줄만 비교해 옮긴다. 제로랩 쪽 모바일 수정은 D(제외) |
| 14 | 기타 본체 공통 오류 수정 | A/B 혼합 | `tools/check-common.cjs --all`의 "구현 차이" 중 의도된 변경(최초 요약 구간·모델 한도·삭제 메타·진단) 외에 남는 것이 없는지 이관 시작 때 재확인 | `check-common` 출력 | 오늘 기준 중요 28개 중 동일 21, 구현 차이 6(위 표의 항목), 의도적 제거 1(`splitSlowRequest`) |

### 5-1. 이번에 확인한 것
- `node tools/check-common.cjs <안정판 폴더>`: 안정판 1.9.40 ↔ beta 1.10.62, 중요 28개 — 동일 21 · 구현 차이 6(`handleClick` `deleteCard` `sameMultiCarrier` `generateVerifiedSummary` `gptLoginFinish` `diagnosticRecord`) · 의도적 제거 1 · 분석 실패 0.
- 베타에만 있는 본체(제로랩 제외) 함수 중 이관 대상은 위 표의 함수들이다(1~14).

### 5-2. 이관 제외 (안정판에 섞이면 안 된다)
- 제로랩 엔진 구간(`ZEROBOOK_ADDON_ENGINE_BEGIN`~`END`, 약 401KB)과 그 안의 공통 UI·CSS
- 러브잇, 커플 타로, 웹소 커뮤니티, `addons/` 폴더의 프리셋·카탈로그·리소스
- 제로랩 전용 설정·화면(툴바, 설정 창, 스토어, 데이터 관리), 업데이트 팝업의 제로랩 문구
- 베타 전용 플러그인 기능, `ADDON_MEMORY_INJECTION_ENABLED`(항상 false)
- 판 분리: `EDITION` 규칙 유지

### 5-3. 안정판에 제로랩이 섞이지 않는지 확인하는 방법
- 옮긴 뒤 안정판에서 `grep -c "ZEROBOOK_ADDON_ENGINE\|zlm-addon-engine\|official\.\(love-it\|couple-tarot\|community-reaction\)" zerobook.user.js`가 **0**이어야 한다.
- 이관한 함수가 제로랩 전용 함수를 부르지 않는지: 옮긴 함수 이름을 안정판 사본에서 `node --check` 후 `node tests/run-all.cjs`로 확인(안정판 기존 34개 + 가져온 시험).
- 1번 모델 한도의 호출처 중 제로랩이 부르는 곳은 없다(제로랩은 `modelCapacity`를 쓰지 않는다).

### 5-4. 크기 기준 (안정판)
안정판 1.9.40은 +10.5%(본체만). 이관 후에도 같은 계산식으로 본체만 잰다. 한도는 베타 본체와 같은 28%를 쓴다. 측정은 `node tools/size-report.cjs`, 정책은 `docs/SIZE_POLICY.md`.

### 5-5. 이관 전 마지막 확인 (미완)
실제 모델 품질(큰 창 요약), 실기기, 실제 제타·실제 Drive, 실제 유료 API는 모의로 확인할 수 없다. 이관 때도 하네스·모의 결과와 실제 결과를 따로 적는다.
