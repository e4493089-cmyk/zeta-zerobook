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
