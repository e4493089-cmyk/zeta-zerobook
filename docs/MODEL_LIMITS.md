# 모델별 입력·출력 한도 (제로북 beta 1.10.62)

확인일: 2026-12-22. 코드는 `modelIdRules`(zerobook.user.js)의 표와 공급자 메타데이터(`loadModelMeta`)를 쓴다.
**표에 없는 모델은 보수적 기본값(입력 128,000토큰)** 이다. 세대 번호·이름이 비슷하다고, 더 새 버전이라고 큰 창을 가정하지 않는다. `preview`·`exp`·날짜·버전이 붙은 ID도 표에 정확히 있는 ID일 때만 인정한다(Claude의 `-YYYYMMDD`는 표에 있는 ID 위에서만).

## 판단 순서
1. **공급자가 알려 주는 숫자** (`modelMeta`): OpenRouter 모델 목록(하루 1회), Gemini `models.get`(`inputTokenLimit`/`outputTokenLimit`), Claude `GET /v1/models/{id}`(`max_input_tokens`/`max_tokens`). AI 호출이 아니고 비용이 없다. 저장된 키로 모델당 하루 1회만 조회하고 24시간 캐시한다. 값이 8,192~4,000,000 범위 밖이면 무시한다. 조회에 실패하면 마지막 정상 캐시를 유지하고 10분 동안 다시 조회하지 않는다. 빈 목록은 기존 캐시를 지우지 않는다.
2. **공식 문서로 확인한 정확한 ID 표** (아래).
3. **기본값** 128,000 (출력은 연결 프로필 값).
- 요청하는 출력은 `min(공급자 값, 표의 요청 크기, 창의 1/4)`이다. 키·토큰은 URL에 넣지 않는다.
- 설정 화면의 예상 호출 수, 시작 전 안내, 실제 구간 나누기, 요청 본문의 출력 한도는 모두 `modelCapacity()` 한 곳을 쓴다.

## 공급자 숫자의 캐시 규칙 (1.10.62에서 바로잡음)
1.10.61에서는 `loadModelMeta()`가 메모리에 값이 있으면 만료 시간을 보지 않고 바로 돌려줬다. 탭을 계속 열어 두면 24시간이 지나도 모델 정보가 갱신되지 않았다(저장소 쪽 캐시만 24시간을 봤다). 기존 시험은 호출 직전에 `modelMeta.clear()`를 해서 이 오류를 보지 못했다. 지금 규칙:
- **메모리와 저장소 모두 "가져온 시각"을 기억하고 24시간이 지나면 다시 조회한다.** 저장소에서 복원한 값도 저장된 가져온 시각을 그대로 쓴다(새로고침으로 만료가 늘어나지 않는다). 시계를 뒤로 돌려 놓아도 "영원히 신선"하게 보지 않는다.
- **갱신에 실패하면(네트워크, HTTP 오류, 잘못된 숫자, 빈 목록) 마지막 정상값을 계속 쓴다.** 저장된 캐시는 건드리지 않는다. 실패한 뒤 **10분** 동안은 다시 묻지 않는다. Gemini·Claude는 **다른 키로 다시 연결하면 이 대기를 건너뛰고 바로** 묻는다.
- **같은 모델을 동시에 10번 물어도 요청은 1번이다.** OpenRouter는 모델이 달라도 목록 요청 1번을 같이 쓴다.
- 잘못된 응답은 정상 캐시를 덮어쓰지 않는다: 숫자가 범위 밖, 목록이 비었거나 배열이 아님, 기존 20개 이상이던 목록이 절반 아래로 줄어듦. 저장소 읽기·쓰기 오류가 나도 방금 가져온 값은 메모리에서 계속 쓴다.
- 설정 화면과 실제 요청(첫 구간 계산, 가져오기)은 같은 `loadModelMeta`/`modelMetaFresh`를 거치므로 같은 캐시를 쓴다. 조회에 쓰는 것은 모델 정보 조회뿐이고 AI 호출이 아니다.
- 시험: `tests/zerobook-model-meta-cache.cjs`. 메모리 캐시를 지우지 않고 최초 조회, 1시간, 23시간 59분, 24시간, 48시간, 갱신 실패, 잘못된 응답, 네트워크 복구, 동시 10회, 새로고침 복원을 OpenRouter·Gemini·Claude 각각 확인한다. 옛 동작(만료 무시)을 되돌리면 실패하는 것을 변이로 확인했다.

## 표
| 연결 | 모델 ID(정확히 일치) | 제로북 입력 | 공식 한도 | 출처 |
|---|---|---|---|---|
| OpenAI API | gpt-6.3-astra, gpt-6.2-astra, gpt-6.2-sol | 922,000 | 창 1,050,000 · **최대 입력 922,000** · 출력 128,000 | developers.openai.com/api/docs/models/gpt-6.3-astra, /gpt-6.2-astra, /gpt-6.2-sol |
| OpenAI API | gpt-6.1-sol, gpt-6.1-terra, gpt-6-luna, gpt-5.5 | 922,000 | 창 1,050,000 · 출력 128,000 (최대 입력은 페이지에 따로 없음 → 창−출력으로 계산) | /gpt-6.1-sol, /gpt-6.1-terra, /gpt-6-luna, /gpt-5.5 |
| OpenAI API | gpt-5, gpt-5-mini, gpt-5.4-mini, gpt-5.4-nano | 272,000 | 창 400,000 · 출력 128,000 (최대 입력 272,000은 gpt-5 페이지, 나머지는 창−출력) | /gpt-5, /gpt-5.4-mini, /gpt-5.4-nano |
| OpenAI API | gpt-5-chat-latest | 128,000 | 창 128,000 · 출력 16,384 | platform.openai.com/docs/models/gpt-5-chat-latest |
| OpenAI API | gpt-4.1 / o3 | 1,000,000 / 200,000 | 창 1,047,576 / 200,000 | 각 모델 페이지 |
| ChatGPT 구독 | gpt-6.1-sol | 500,000 | 모델 페이지: "Codex와 ChatGPT 작업의 기본 컨텍스트 500K" | /gpt-6.1-sol |
| ChatGPT 구독 | gpt-5 | 272,000 | API와 같은 입력 상한(구독 경로 자체의 한도는 비공개) | /gpt-5 |
| ChatGPT 구독 | **그 밖의 모든 ID** | 128,000 | API 수치를 그대로 옮기지 않는다 | — |
| Gemini / Vertex | gemini-2.5-flash, -2.5-flash-lite, -2.5-pro, -3-flash-preview, -3.1-pro, -3.1-pro-preview, -3.1-flash-lite, -3.5-flash, -3.5-flash-lite, -3.6-flash, -3.7-flash, -3.8-flash, -4-argon, -4-hydrogen, -4-carbon, -4-neon | 1,000,000 | 입력 1,048,576 · 출력 65,536 (요청은 32,768) | ai.google.dev/gemini-api/docs/models/<id> (Vertex는 같은 ID를 Google Cloud 모델 문서가 같은 수치로 안내, 직접 조회한 것은 Gemini API 쪽) |
| Gemini | gemma-* | 128,000 | 출력 8,192로 제한해서 요청 | 보수적 값 |
| Anthropic | claude-opus-5-6, opus-5-5, opus-5, sonnet-5-6, sonnet-5-5, sonnet-5, haiku-5-5, fable-5/5-1/5-2, mythos-5/5-1/5-2, opus-4-6/7/8, sonnet-4-6 | 1,000,000 | 창 1M · 출력 128K | platform.claude.com/docs/en/models/opus-5-6/overview (비교표에 Fable 5.2, Opus 5.6, Sonnet 5.6, Haiku 5.5), /sonnet-5-6/overview. 4.x 줄은 claude-api 모델 표(캐시 2026-11-03) |
| Anthropic | claude-haiku-4-5, sonnet-4-5, opus-4-5 | 200,000 | 창 200K | 같음 |
| OpenRouter | 모든 모델 | 공개 메타데이터가 있으면 그 값, 없으면 최대 200,000 | `/api/v1/models` | openrouter.ai |
| 그 밖의 모든 ID | — | 128,000 | 알 수 없음 | — |

## 확인 중 알게 된 것
- `gemini-3.5-flash`, `-3.7-flash`, `-4-argon`, `gemini-2.5-flash/pro`는 공식 페이지에서 **지원 종료(deprecated)** 로 표시되고 요청이 새 모델(3.6/3.8-flash, 4-carbon)로 자동 연결된다. 한도는 같아서 표에 남겼다.
- 제로북 기본 모델(`gemini-3.5-flash-lite`, `claude-opus-5-5`, `gpt-5`)과 목록의 모델은 모두 표에 있다. 목록 갱신이 필요한 신규 ID는 `claude-opus-5-6`, `claude-sonnet-5-6`, `gpt-6.x` 계열이며, 이번에 표에 넣었다. 프리셋 목록 자체(옵션)는 바꾸지 않았다.
- GPT-6 계열은 API에서 입력 272,000토큰을 넘으면 요청 전체의 요금이 올라간다. 제로북은 한 요청을 약 16만 자(=토큰 16만 상당)로 제한하므로 이 구간에 들어가지 않는다.
- "Max output 64K / 1M"(Gemini 4)의 1M은 별도 긴 출력 모드다. 제로북은 기본 65,536 이내(32,768)만 요청한다.
- **공식으로 확인하지 못한 것**: ChatGPT 구독의 모델별 실제 한도(gpt-6.1-sol의 500K 외 없음), Vertex AI 전용 페이지의 각 모델 수치(Gemini API 페이지와 같다고 본 것), GPT-6 계열의 ChatGPT 구독 가능 여부. 이 모델은 128,000으로 처리한다.

## 호출 수 (평균 1,200자 × 10,000턴, 자동, `node tools/measure-initial-calls.cjs`)
| 모델 | 이전 | 현재 | 구간당 턴 | 구간당 입력(자) | 출력 예약 |
|---|---:|---:|---:|---:|---:|
| Gemini Flash (3.8) | 82 | 82 | 122 | 168,037 | 32,768 |
| Claude 5.5 | 82 | 82 | 122 | 168,037 | 10,000 |
| **Claude Opus 5.6** | **435** | **82** | 122 | 168,037 | 10,000 |
| **Claude Sonnet 5.6** | 435 | 82 | 122 | 168,037 | 10,000 |
| ChatGPT GPT-5 | 164 | 164 | 61 | 88,768 | 24,000 |
| **ChatGPT GPT-6.1 Sol** | **435** | **82** | 122 | 168,037 | 24,000 |
| ChatGPT GPT-6.2 Sol (공식 한도 미확인) | 435 | 435 | 23 | 39,385 | 10,000 |
| OpenAI GPT-5 | 164 | 164 | 61 | 88,768 | 24,000 |
| OpenAI GPT-6.1 Sol | 435 | 82 | 122 | 168,037 | 24,000 |
| 미등록 모델(Gemini 4.999 등) | 82(잘못 인식) | 435 | 23 | 39,385 | 10,000 |
- 입력 토큰은 글자 1자 = 1토큰으로 센다(한국어는 보통 더 적게 든다, Claude는 아님). 전송 모의에서 입력 초과로 다시 나눈 횟수는 모든 행에서 0이다.
- 한도를 올려서 호출 수를 줄인 모델은 공식 근거가 있는 것뿐이다. 근거 없는 모델은 오히려 82회에서 435회로 늘었다(보수적 처리).

## 이전 값 (같은 날 앞선 수정에서 바뀐 것)
- openai/gpt-5: 400,000 → 272,000 (400,000은 출력 포함 창)
- openai/gpt-5-chat-latest: 400,000 → 128,000
- gemini 정규식 `gemini-(?:2.5|3(.\d+)?|4(.\d+)?)-` (존재하지 않는 `gemini-4.999-unknown`, `vertex/gemini-3-unknown`까지 1,000,000으로 인식) → 정확한 ID 표
