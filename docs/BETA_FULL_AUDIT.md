# 제로북 beta 전체 점검 기록

상태 값: 미검토 / 코드 검토 완료 / 재현 완료 / 수정 완료 / 테스트 통과 / 실환경 검증 필요.
읽지 않은 영역은 검토 완료로 적지 않는다. 기준: beta 1.10.61(로컬, 미푸시).

| 영역 | 확인한 파일·함수 | 상태 | 문제 | 수정·테스트 | 남은 일 |
|---|---|---|---|---|---|
| 최초 요약 입력량 계획 | `initialCaps`, `buildPlan`, `adaptBuildPlan`, `shouldSplitBuild`, `makeInitialJob` | 테스트 통과 | 모든 모델에 작은 글자 상한(16k~28k) 적용 | 모델 창 기준 계획 + 거절 시 해당 구간만 분할. `zerobook-initial-plan.cjs` | 실제 모델에서 100k+ 자 응답 품질·시간 초과: 실환경 검증 필요 |
| 최초 요약 설정 UI | 엔진 폼, `saveFields`, `save-engine` | 테스트 통과 | 설정 없음 | `ui/initial-chunk-form.cjs` | - |
| 모델 차단 해제 조건 | `maybeGenerateArchiveDraft`, `summaryModelBlocks` | 테스트 통과 | busy/idle 결과가 차단을 풀 수 있었음 | `zerobook-model-block.cjs` | - |
| 진단 요청 식별자·구간 번호 | `validatedNarrativeRequest`, `validatedAuxRequest` | 테스트 통과 | 일반 자동 요약에 구간 번호 없음 | `zerobook-diag-request-id.cjs` | 제보 서버(Worker) 쪽은 소스 없음: 미검증 |
| 설정 저장·복원 | 저장 폼 6개 필드 | 테스트 통과 | 없음 | `ui/settings-roundtrip.cjs` | 저장 버튼 없는 설정(표시 모드 등)과 주입 설정은 미검토 |
| 유휴 작업량 | 타이머·관찰자·저장·네트워크 | 테스트 통과 | 없음(패널 닫힘/열림 모두 네트워크·저장 0) | `ui/idle-activity.cjs` | 방 전환·끄기 후는 미검토 |
| 죽은 기본 설정 | `DEFAULT_SETTINGS` | 수정 완료 | `initialModel` 등 3개 참조 0건 | 제거 | 다른 죽은 코드 목록화는 미검토 |
| 변경분 기억 갱신(§5) | `noteDeltaInstructions`, `applyNoteUpdates`, `parseNoteUpdates` 읽음 | 코드 검토 완료 | 증분 갱신과 근거 검증은 이미 있음. 인물별 추가/변경/삭제 JSON 형식과 사용자 편집 보호 병합은 아직 없음 | 미구현 | 구현 필요 |
| 관련 기억 선택(§7) | `notePromptContext` 읽음 | 코드 검토 완료 | 점수·연결·미해결 우선순위가 이미 있음. 28,000자 상한 | 미변경 | 추가 개선 여부 판단 필요 |
| 프롬프트 다듬기(§8) | 고정 프롬프트 길이 측정만 | 재현 완료 | 고정 9.3k~16.6k자, 완전 중복 문장 0개 | 미변경 | 구조 분리는 미구현 |
| 자동 주입 제외 조건 목록 | - | 미검토 | - | - | - |
| 백업·동기화 | - | 미검토 | - | - | - |
| 계정·방 분리 | - | 미검토 | - | - | - |
| 중복 CSS·`!important` | - | 미검토 | - | - | - |
| main 대 beta 비교표 | - | 미검토 | - | - | - |
| 동시 상황 스트레스 | - | 미검토 | - | - | - |

## 2026-12-22 추가 점검 (Claude)

### 자동 주입 제외 조건 목록 (코드 검토 완료 · `carrierShape`/`carrierSkipDetail`/`multiCarrier` 읽음)

| 제외 조건(`carrierReject`) | 만든 이유 | 지금도 필요한가 | 자료 손실 위험 | 안전한 대안 | 제거 가능 |
|---|---|---|---|---|---|
| `multi-disabled` / `multi-blocked` | 여러 말풍선 주입을 끄거나 막은 경우 | 설정 존중 | 없음 | - | 아니오 |
| `no-content` | 본문 없음 | 예 | 없음 | - | 아니오 |
| `reply-attachment` (선택지·음성·스냅샷·표정 이미지·플러그인) | 편집 글로 되살릴 수 없는 서버 자료 보호 | 예 | 주입하면 첨부 손실 | 첨부를 보존하는 쓰기 방식이 확인되면 완화 가능 | 아니오(실환경 확인 전) |
| `non-text` | 글 이외 말풍선은 편집 글로 복원 불가 | 예 | 말풍선 손실 | 위와 같음 | 아니오 |
| `empty-text` | 빈 말풍선은 위치를 보존 못 함 | 예 | 말풍선 손실 | - | 아니오 |
| `internal-marker` | 이미 기억 표시가 남아 중복 주입 방지 | 예 | 표시 중복 | 정리 후 재시도(이미 있음: 복제 정리) | 아니오 |
| `inline-speaker` | 본문의 `@이름:`이 화자 구분과 충돌 | 예 | 말풍선 분할 오인 | 이스케이프(`carrierEscapeComment`)는 주석에만 적용됨 | 검토 필요 |
| 위치/화자/`part-metadata` | 위치·화자·추가 정보를 복원 못 함 | 예 | 정보 손실 | - | 아니오 |

- 이 목록은 형태 판정만 다룬다. 방 전환 중·잠금·쓰기 실패 등 실행 중 조건은 `prepareCarrier` 이후 경로라서 **미검토**.
- 이유 문구는 `carrierSkipDetail`이 모든 조건에 대해 사용자에게 보여 준다(누락 없음). `tests/zerobook-inject-shapes.cjs`가 형태별 동작을 이미 검증한다.
- 사용자에게 보이는 경고 문구 8종 확인. 완화 가능 여부는 실제 Zeta 응답 구조로만 판단 가능: **실환경 검증 필요**.

### 죽은 코드 (재현 완료)
- 함수 871개 중 정의 외 참조가 없는 것은 7개로 잡혔으나 모두 스프레드(`...f()`), 동적 호출, 테스트 전용 참조로 확인되어 **실제 죽은 함수는 0개**. 제거할 것 없음.
- 죽은 설정 기본값 3개는 앞서 제거.
- 템플릿/동적 이름 호출은 이 방식으로 완전히 판정할 수 없다. 마이그레이션 코드는 따로 분류하지 않았다.

### main 대 beta (측정)
- main 파일 936,935바이트 · 함수 683개 · `@version` 1.9.27(로컬 main 기준), beta 빌드 1,410,733바이트(작업본 `zerobook.user.js` 1,410,733) · 함수 888개 · 1.10.61.
- 두 파일 간 차이는 +5,711/-1,517줄. 상세 기능별 비교표는 **미작성**(stable은 수정하지 않음).

### 변경분 기억 갱신 (§5·§9) — 테스트 통과 · 새 프로토콜은 미구현
- 현재 구조가 이미 "새·바뀐 기록만 돌려받아 프로그램이 병합"하는 방식이다(`noteDeltaInstructions` → `parseNoteUpdates` → `applyNoteUpdates`). 서사 요약은 덧붙임 모드(`turnAppendBudget`/`assembleTurnResponse`)로 전체 길이 하한을 적용하지 않는다.
- `tests/zerobook-memory-delta.cjs`로 아래를 **특성 검증**했다(새 코드 없음): 변경 없는 기록·나오지 않은 인물 유지, 새 기록 추가, 허용된 id로만 변경, 약속 해결 시 상태만 바뀌고 기록은 남음, 사용자 수정·고정 기록 덮어쓰기 불가, 모르는/허용 안 된 id·type 변경 거부, 거부·실패 시 입력 기억 불변.
- **하지 않은 것**: 인물(【】)별 add/change/delete 전용 JSON 형식, 명시적 delete 연산(현재는 `life: cancelled/historical`로 표현), 지시서의 섹션 분리 저장. 기존 카드 종류(state/event/character/relation/knowledge/thread)가 같은 역할을 하므로 새 메뉴·형식을 추가하지 않았다. 필요하면 별도 설계 후 진행.
- 실제 AI가 변경분만 돌려주는 품질은 **실환경 검증 필요**.

### 데이터 저장·백업 (코드 검토 일부)
- `backupSettings`는 `DEFAULT_SETTINGS` 키를 기준으로 복사하므로 새 설정 `initialChunk`도 백업에 포함된다. 옛 백업에는 이 키가 없고 `getSettings()`가 기본값으로 채운다 → 업데이트·옛 백업 복원 후에도 설정이 유지된다(코드 확인, 별도 복원 테스트는 기존 `zerobook-backup.cjs`).
- 계정·방 분리, Drive 병합, 용량 한도, 삭제 데이터 재출현은 **미검토**.

### CSS (재현 완료 · 수정 보류)
- `!important` 626회, `z-index` 33회(서로 다른 값 20종, 큰 값은 2147483000~2147483647 대역), 같은 선택자를 두 번 이상 정의한 것 100개(미디어 쿼리 변형 포함, 구분 안 함), `prefers-color-scheme` 0회(@media 45).
- 기존 UI 디자인 유지 지시에 따라 정리하지 않았다. 폭 6단계 × 전 탭 레이아웃 점검(`ui/panel-sweep.cjs`)은 통과. 어두운 모드·확대는 **미검토**.

### 동시 상황·진단 정확도
- 가짜 서버로 요청 횟수를 검증한 `zerobook-call-flow.cjs`(정상 1, 503 3, 429/408 2, 401 1, 즉시 끊김 2, 15분 끊김 1, 잘못된 JSON 2, 최악 6)와 `zerobook-diag-request-id.cjs`가 주입 오류 대비 진단 기록 정확도를 이미 확인한다. 여러 상황을 동시에 섞은 스트레스는 **미작성**.

### 스트레스 (테스트 통과)
- `zerobook-initial-plan.cjs`에 시드 고정 무작위 시험 60회 추가: 모델·대화 길이·구간 설정·서버 한도(8k~158k자)를 섞고, 무작위 거절과 중간 저장·재개(작업 JSON 복사)를 넣어도 모든 턴이 한 번씩 순서대로 보내지고 반복이 끝난다. 계획 단계만 검증하며 실제 요청·응답 지연은 포함하지 않는다.

### 프롬프트 다듬기(§8) — 미구현
- 고정 지시문 길이만 측정(덧붙임 9.3k, 첫 구간 11.6k, 전체 재작성 16.6k자, 완전 중복 문장 0개). 품질 비교는 실제 AI 호출이 필요하므로 의도적으로 변경하지 않았다. **실환경 검증 필요**.

## 2026-12-22 최종 구조 개선 지시서 상태 (Claude)

| 항목 | 상태 | 근거 |
|---|---|---|
| §1 장시간 요청 중복 과금 | 구현 및 검증 완료(결정 함수·호출 위치), 최상위 루프 모의 서버 시험은 미작성 → 실환경 검증 필요 | `zerobook-no-double-bill.cjs` |
| §2 모델 ID 기준 한도 | 구현 및 검증 완료, 실제 모델 한도 값은 문서 기억 기준이라 실환경 검증 필요 | `zerobook-model-capacity.cjs` |
| §3 완성 프롬프트 검사 | 구현 및 검증 완료, 중복 자료 축소 단계는 기술적으로 미구현 | `zerobook-initial-plan.cjs` |
| §4 시작 전 안내 | 구현 및 검증 완료 | `zerobook-initial-plan.cjs` |
| §5 변경분 op | 수정 완료 후 실환경 검증 필요 | `zerobook-memory-delta.cjs` |
| §6 기억 구성 | 기존 구조로 충족(카드 종류가 이미 구분됨), 새 구조·메뉴 추가 안 함. 실제 테스트: 위 병합 시험 | - |
| §7 관련 기억 선별 | 결함 재현 후 수정 완료 | `zerobook-memory-select.cjs` |
| §8 프롬프트 최적화 | 일부 구현(첫 구간 정정 문단), 나머지는 사용자 결정 필요(품질 검증 불가) | `zerobook-prompt-trim.cjs` |
| §9 요약 가득 참 | 수정 완료 후 실환경 검증 필요 | `zerobook-summary-fullness.cjs` |
| §10 계정·Drive·주입·UI·제로랩·안정판 비교 | 대부분 미검토(아래) | - |
| §11 복합 스트레스 | 일부(두 탭·방 전환·취소 후 늦은 응답) | `zerobook-concurrent-build.cjs` |
| §12 코어 크기 | 미완료: +54.03%로 오히려 증가 | `zerobook-core-size.cjs` |

### §10 미검토로 남은 영역
계정 변경·로그아웃, 방 복제·분기, Drive 충돌·PC/모바일·삭제 재출현·용량·손상 파일, 주입 중 리롤·지연 응답·원문 복원 실패, 화면 확대·다크모드·모바일 키보드·모달 중첩, 제로랩 본편 분리·종료 후 타이머, 안정판 기능 비교표. 이 영역은 코드를 읽지 않았거나 읽기만 했고 재현 시험이 없다.

### 새로 발견한 결함 (이번 지시서 중)
- 관련 기억 선별: 이름이 맞는 사건이 예산을 모두 차지해 인물 기록·약속·고정 기록이 빠짐(P1, 수정).
- 재작성 목표 불일치로 가득 찬 요약이 거의 매 갱신마다 전체 재작성(P2, 수정).
- 15분 시간 초과 후 분할 재전송(P1, 수정).

## 2026-12-22 최종 오류 수정 지시서 (Claude · 로컬 커밋, 푸시 없음)

### 이번에 재현하고 고친 결함
- **P0 삭제한 기억이 같은 근거로 다시 생성됨** — `normalizeCards`가 `deletedBy/deletedReason/deletedEvidence`를 버림. 수정 후 저장·새로고침·백업·복원·구 기기 병합을 거쳐도 유지(`tests/ui/delete-regeneration.cjs`, 수정 전 빌드에서 실패 확인).
- **P1 시간 초과 뒤 분할 재전송(중복 과금)** — 시간 기반 분할(`splitSlowRequest`) 삭제. 답 없이 20초 이상 기다린 요청은 자동 재전송·분할 금지, 명확한 입력 초과(413·문맥 초과·길이 초과)만 분할. 실제 구축 루프를 모의 서버로 실행(`tests/ui/build-loop-timeouts.cjs`, 대기 20초~30분 × 끊김/시간 초과/503/408/일부 응답/정상).
- **P1 모델 한도 오류** — 정확한 ID 표(`docs/MODEL_LIMITS.md`). gpt-5-chat-latest 400k→128k, 미등록·미래 모델 128k. 요청 본문 출력 한도와 용량 함수 일치 확인.
- 프롬프트: 의미가 겹치는 문장 5개 제거(-1.6%), 끌 수 있음.

### 테스트 신뢰도 감사 (이번 점검)
- 전수 검색: `normalizeCards: x=>x` 같은 항등 대체를 쓰는 단위 시험이 `zerobook-memory-delta/select/continuity.cjs` 3개. 이 시험들은 병합·선별 논리만 격리해서 보는 용도로 남기고, 실제 정규화·저장·복원을 지나는 `tests/ui/memory-real-flow.cjs`(추가·수정·해결·보호 기록·거부 ID·삭제 규칙·인물별 지식·근거·중요도·고정 상태가 저장→백업→복원 후 동일, 정규화 두 번 적용해도 동일)와 `tests/ui/delete-regeneration.cjs`를 추가했다. 삭제하거나 기준을 낮춘 시험은 없다.
- 소스 문자열만 확인하는 시험: `zerobook-settings-help.cjs`(도움말 문구), `addon-dependencies.cjs`. 문구 확인 용도라 유지.
- 의도적 명세 변경(기대값 수정): `zerobook-api-failures`(145초 끊김 재시도 2→1), `diagnostic-recovery`·`summary-split-login`·`no-double-bill`(시간 기반 분할 삭제), `model-capacity`(gpt-5 400k→272k, 미래 모델 1M→128k).
- 모의 서버 한계: 실제 서버의 과금 여부와 HTTP 408/클라이언트 시간 초과 구분은 모의로 확인할 수 없다(실환경 확인 필요).

### 데이터 필드 보존 점검
- `knows/notKnows/uncertain/suspects/mistaken/hiding/knowledgeDetail/importance/life/sourceRefs/pinned/locked/source/people`: 저장→백업 파일→복원 후 동일(`memory-real-flow.cjs`).
- 삭제 정보: 위와 같음. 관계 흔적(relation trace)·`initialChunk` 설정·진단 `requestId`: 각각 `zerobook-memory-delta`·`ui/settings-roundtrip`(설정 왕복)·`zerobook-diag-request-id`가 확인한다.

### CSS·코어 크기 (측정만 · 수정 보류)
- 패널 CSS는 실행할 때 `panelSheets` 여러 문자열을 이어 붙여 만든다(결합 후 126,960자, 규칙 1,200개). 같은 선택자·같은 맥락에서 뒤 규칙이 덮어쓰는 선언을 `tools/css-dedup.cjs`로 계산하면 **257개, 4,444자(3.5%)**. 이전에 적었던 "덮어쓰이는 67KB"는 선택자만 비슷한 규칙을 센 값이라 실제로는 4.4KB였다.
- 기본 `!important` 626개, z-index 값 20가지, `prefers-color-scheme` 0. 제거 근거(시각 비교로 확인한 같은 결과)가 없는 `!important`·z-index 정리는 하지 않았다.
- 4.4KB를 소스에 되돌려 적으려면 시트마다 흩어진 문자열을 고쳐야 하고(앞뒤 시트가 서로 덮어씀) 효과는 코어 +54%에 비해 0.3%라서 이번에는 **적용하지 않았다**. CSS를 바꾸지 않았으므로 전후 화면 캡처는 달라질 수 없고, 6개 폭 배치 시험(`tests/ui/panel-sweep.cjs`)은 통과한다. 코어 크기 가드(28%)는 그대로 두며 +54%로 실패한다.

### 레거시·임시 한도 검토
- 오래된 모델 입력 한도·API 시간 초과 우회·분할 재전송: 3단계에서 정확한 ID 표와 20초 규칙으로 대체(삭제 근거와 시험은 위).
- 남긴 것: `migrateLegacy`·`convertLegacyRooms`·`legacyCards`·`archiveLegacyStale`(이전 버전 데이터 읽기용 마이그레이션), `legacyDiagnosticPayload`(서버가 새 형식을 거절할 때 한 번 쓰는 호환 경로). 이전 데이터를 잃을 수 있어서 회귀 시험 없이 지우지 않는다.

### 복합 상황 시험 (실제 구축 루프, 모의 서버 · 가짜 시계)
`tests/ui/build-loop-timeouts.cjs`가 실제 `collectFullHistory`로 확인: 응답 대기 중 취소 → 같은 구간 재전송 없음·끝낸 구간 보존 → 다시 시작하면 남은 구간만 전송(7구간 중 6회). 저장 공간 부족(`QuotaExceededError`)은 오류로 알려지고 이전 기록이 그대로 남으며 반쯤 저장된 기억이 없음. 요청 본문의 출력 한도는 `modelCapacity()`와 같음(gpt-5 = 24,000). 계획 구간 수와 실제 전송 수가 같음(400턴 × 약 1,200자, OpenAI API 7구간 → 7회).
- 아직 실행해서 확인하지 못한 것: 여러 탭 동시 사용, 절전·백그라운드 복귀, 네트워크 전환, 자동 주입 중 리롤·방 이동·답변 수정, 서버 저장 성공 후 재조회 실패, 제로랩 앱 종료 후 타이머·자원(이전 시험은 `idle-activity`·`zerolab-apps`로 일부 확인). 실환경 확인 필요.

### 안정판(main 1.9.27) 대 beta 비교
| 항목 | 안정판 | beta | 이식 필요 |
|---|---|---|---|
| 크기·함수 | 885,907자 · 함수 679 | 1,345,374자 · 함수 881 | — |
| 안정판에만 있는 코드 | v1.9.18~1.9.27(InfoBox 코드블록 재구성, Firefox 잠금 거부 대체, 안전 정책 거부 문구·30분 중지, Gemini 잘못된 키, 업데이트 알림) | 같은 식별자·동작이 beta에 모두 있음(`infoBoxMarkdown`, `webLocksUnusable`, `content-blocked`, `summaryBackoff`, `API_KEY_INVALID` 확인) | 없음 |
| main에만 있는 커밋 | README(.en/.ja)·저장소 링크·HANDOFF 문서·버전 표기 21개 | — | 코드 아님 |
| 함수 이름 차이 | `action`, `zbNewer`, `zbOpenUpdate`가 main에만 있는 이름(업데이트 알림 구현 차이) | beta에는 `zbNewer`, `zbOpenUpdate`가 다른 위치에 있음 | 확인 필요 |
| beta에만 있는 수정 | — | 변경분 기억 op, 삭제 정보 보존, 시간 초과 재전송 금지, 모델 한도 표, 큰 입력 구간 계획, 요청 번호 진단 | 안정판에는 AI 변경분 갱신·분할 재전송·모델 한도 표가 없어 같은 결함이 없음. 이식 대상 아님 |
| 제로랩 | 코드 없음 | beta 한정 | 코드 경계: 제로랩은 beta에서만 유지 |
