# 모델별 입력·출력 한도 (제로북 beta 1.10.61)

기준일: 2026-12-22. 코드는 `modelIdRules`(zerobook.user.js)의 표를 쓴다. 표에 없는 모델은 **보수적 기본값(입력 128,000토큰)** 이다. 이름이 비슷하다고, 또는 더 새 버전이라고 큰 창을 가정하지 않는다.

| 연결 | 모델 ID(정확히 일치) | 제로북이 쓰는 입력 | 공식 한도 | 출처 |
|---|---|---|---|---|
| OpenAI API | gpt-5, gpt-5-mini | 272,000 | 창 400,000 · 입력 상한 272,000 · 출력 128,000 | developers.openai.com/api/docs/models/gpt-5, /gpt-5-mini |
| OpenAI API | gpt-5-chat-latest | 128,000 | 창 128,000 · 출력 16,384 | platform.openai.com/docs/models/gpt-5-chat-latest |
| OpenAI API | gpt-4.1 | 1,000,000 | 창 1,047,576 · 출력 32,768 | developers.openai.com/api/docs/models/gpt-4.1 |
| OpenAI API | o3 | 200,000 | 창 200,000 · 출력 100,000 | platform.openai.com/docs/models/o3 |
| ChatGPT 구독 | gpt-5 | 272,000 | API와 같은 입력 상한 | 위와 같음 (구독 경로 자체의 한도는 비공개라 실환경 확인 필요) |
| Gemini / Vertex | gemini-2.5-*, gemini-3*-*, gemini-4*-* | 1,000,000 | 창 1,048,576 · 출력 65,536 | docs.cloud.google.com Gemini 모델 페이지 |
| Gemini | gemma-* | 128,000 | 출력 8,192로 제한해서 요청 | 보수적 값 |
| Anthropic | claude-opus-5-5, opus-5, fable-5-*, mythos-5-*, sonnet-5-5, sonnet-5, haiku-5-5, opus-4-6/7/8, sonnet-4-6 | 1,000,000 | 창 1M | claude-api 스킬 모델 표(캐시 2026-11-03) |
| Anthropic | claude-haiku-4-5, sonnet-4-5, opus-4-5 | 200,000 | 창 200K | 같음 |
| OpenRouter | 모든 모델 | 공개 메타데이터가 있으면 그 값, 없으면 최대 200,000 | OpenRouter `/api/v1/models`(24시간 캐시) | openrouter.ai |
| 그 밖의 모든 ID | — | 128,000 | 알 수 없음 | — |

- 출력 한도는 입력과 따로 계산한다. 표의 "요청하는 출력"(24,000 / 16,384 / 32,768 / 8,192)은 실제 요청 본문의 `max_completion_tokens`/`maxOutputTokens`에 그대로 들어가며, `tests/ui/build-loop-timeouts.cjs`가 본문 값과 `modelCapacity()` 값이 같은지 확인한다.
- 날짜가 붙은 ID(`-20250929` 등)는 Anthropic 표에서만 허용한다.
- OpenRouter의 점 표기(`claude-opus-5.5`)는 대시로 바꿔 비교한다.
- 공개 문서에서 확인하지 못한 값은 표에 넣지 않았다. 새 모델은 확인한 뒤 표에 한 줄씩 추가한다.

## 바뀐 값(이전 → 현재)
- openai/gpt-5: 400,000 → 272,000 (400,000은 출력 포함 창)
- openai/gpt-5-chat-latest: 400,000 → 128,000
- openai/gpt-5-unknown: 400,000 → 128,000
- anthropic/claude-haiku-9-unknown, claude-opus-6-0: 1,000,000 → 128,000 (미등록 미래 모델)
- gemini 미래 버전(gemini-9-pro 등): 1,000,000 → 128,000

## 호출 수 변화 (평균 1,200자 × 10,000턴, 자동)
OpenAI API 109 → 164회(ChatGPT 구독과 같아짐). Gemini 82, Claude 5.x 82, ChatGPT 구독 164는 그대로.
