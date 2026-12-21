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
