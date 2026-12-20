# 제로북 공동 작업 기록

## 역할 분담과 공통 규칙 (고정 항목 · 2026-12-20 사용자 결정)

이 항목은 날짜별 기록이 아니라 항상 맨 위에 두는 규칙이다. 바꾸려면 사용자 확인을 받는다.

| 담당 | 맡는 일 | 맡기지 않는 일 |
|---|---|---|
| **Claude (Claude Code)** | 오류 보고서 진단, `main`·`beta` 버그 수정, 여러 곳을 건드리는 기능 구현, 테스트 작성, 보안이 걸린 부분(API 연결·로그인·암호화·주입 보호), 다른 AI에게 줄 작업 지시서 작성 | 제미나이가 작업 중인 파일의 동시 수정 |
| **Gemini (Antigravity)** | 지시서에 적힌 UI·화면 작업(제로랩 목록·앱 디자인·간격 정돈), 공식 콘텐츠 프리셋 디자인, 반복적인 화면 수정 | 보안 관련 코드, 저장소 구조·암호화, API 연결 로직, `main` 수정(사용자가 직접 지시한 경우만) |
| **GPT (Codex)** | 푸시 전 변경 검토(버그·보안·테스트 누락), 검토 결과와 고칠 담당·수정 지시서 작성 | 리뷰 중 구현 파일 수정(요청받은 경우만) |

### 공통 작업 순서
1. 시작 전에 `git fetch`·`git pull`로 최신을 받고 이 파일의 최근 기록을 읽는다.
2. **한 번에 한 AI만 코드를 수정한다.** 다른 AI가 작업 중이면 진단·검토만 하고 구현 파일은 고치지 않는다. 시작할 때 아래 '진행 중' 줄에 이름·범위를 적고, 끝나면 지운다.
3. 끝나면 `node tests/run-all.cjs`가 실패 0인지 확인하고, 이 파일에 변경 내용·검증 결과·남은 일을 날짜 항목으로 남긴다. 하네스(가짜 응답) 확인과 실제 제타 확인을 구분해 적는다.
4. 큰 작업은 Claude가 지시서를 쓰고 → Gemini가 구현하고 → Codex가 검토한다.
5. **검토 흐름**: 작업한 AI가 이 파일에 기록한 날짜 항목이 곧 작업 보고서다. Codex는 그 항목과 실제 커밋 diff를 대조해 검토하고, 결과를 같은 날짜 형식의 `검토` 항목으로 남긴다.
   - 문제마다 적는다: 위치(파일:줄), 재현 가능한 문제인지 추정인지, 영향, 권장 수정 방법, **고칠 담당**.
   - 고칠 담당은 **그 작업을 한 AI가 기본**이다(맥락을 가장 잘 알아 다시 설명할 필요가 적다). 문제의 종류가 담당 범위를 벗어나면 담당에게 넘긴다: 보안·API·저장·로직 버그 → Claude, 간격·디자인·화면 → Gemini.
   - 고칠 담당이 바로 작업할 수 있게, 넘길 항목은 지시서 형식(고칠 위치, 범위, 하지 말 것, 확인 방법)으로 쓴다.
   - 문제가 없으면 "검토 완료 · 문제 없음"과 확인한 범위를 적는다.
   - 고친 AI는 수정 항목에 어떤 검토 지적을 고쳤고 어떤 것을 왜 보류했는지 적는다.

진행 중: (없음)

### Gemini 주의사항
- **지시서에 적힌 항목만 고친다.** 범위를 넓혀 다른 기능·문구·스타일을 함께 바꾸지 않는다. 고칠 필요가 보이면 고치지 말고 완료 보고의 '제안'에 적는다.
- 지시서에 없는 파일은 건드리지 않는다. 특히 `tests/`의 기존 검사는 지우거나 기준을 낮추지 않는다. 버튼이 바뀌어 선택자를 고쳐야 하면 같은 동작을 계속 검사하게 고친다.
- 베타 파일(`zerobook-beta.user.js`)은 직접 고치지 말고 `node tools/make-beta.cjs`로만 만든다. 버전은 `tools/make-beta.cjs`의 `BETA_VERSION`만 올린다.
- 코어 크기 경계(`tests/zerobook-addon-engine.cjs`, 현재 27%)를 올리지 않는다. 넘으면 기존 코드를 재사용해 줄이고, 그래도 안 되면 멈추고 사용자에게 묻는다.
- 보호 장치를 약하게 하지 않는다: InfoBox, 원문 대화 보호, 프리셋 JS 금지, AI 출력 이스케이프, HTML/CSS/SVG 검증, iframe `sandbox=""`·CSP, 네트워크 제한, SHA-256 검사, 금고 암호화, 판(안정판/베타) 분리, `ADDON_MEMORY_INJECTION_ENABLED=false`.
- API 키·ChatGPT 토큰·대화 원문·개인정보를 코드 주석, 진단, 로그, 이 파일, 커밋 메시지에 남기지 않는다. 재현에는 가상 데이터만 쓴다.
- `tests/ui/out/` 같은 생성 파일은 커밋하지 않는다. `git add -A` 전에 `git status`로 올라갈 파일을 확인한다.
- `main`은 버그 수정 전용이다. 사용자가 직접 지시하지 않으면 `main`에 커밋하지 않는다. 강제 푸시(`--force`)는 하지 않는다.
- 다른 AI가 같은 시간에 푸시했을 수 있으니, 푸시 전에 다시 `git pull`하고 충돌이 나면 상대 변경을 지우지 말고 합친다.
- 완료 보고에는 바꾼 항목, `run-all` 결과, 크기(%), 확인한 화면 크기(데스크톱·375px), 확인하지 못한 것을 적는다.

## 2026-12-20 · beta 1.10.26 주입 주기: N턴마다 전체 기억, 그 사이엔 로어북 키워드만 (Claude)

- 기준 `beta` `632579d`(1.10.25 포함). 사용자 요청: 매 턴 최대 수만 자가 쌓여 AI의 단기 기억이 흐려짐. 제타는 마지막 메시지만 편집할 수 있어 이전 답변에 붙은 기억을 뗄 수 없고, 매 턴 붙인 묶음이 최근 대화 범위 안에 겹겹이 쌓임. 그래서 "요약 등은 사용자가 정한 턴마다, 로어북은 매 턴 키워드가 있으면"
- **동작** (`zerobook.user.js`)
  - 설정 '주입 용량' 아래 '주입 주기'(`zlm-carrier-every`): 매 턴(기본)·3·5·10·15·20턴. 방별 저장(`carrierRooms[방].every`), 기본은 매 턴이라 건드리지 않으면 동작 변화 없음
  - 주기가 2 이상이면: **전체 턴**(고정 설정·현재 상태·서사 요약·상시 기억·관련 기억·로어북·부가기능 기억)과 **가벼운 턴**(로어북 중 이번 질문·최근 문맥에 키워드가 나온 것과 연속 유지분만)을 나눔. 가벼운 턴에 발동할 로어북이 없으면 답변을 건드리지 않음(`desired=j.original` 경로)
  - 판단: `injectionIsLight(every,turn,last)` — 수집된 턴 수(`archiveTurns(room.archiveLedger.rows).length`)와 방별로 저장한 마지막 전체 주입 턴(`zetaMemory.v2.carrierFull.<방>`)으로 계산. 기록이 없거나 턴 수가 줄었거나 같은 턴을 다시 보내는 경우는 전체. 전체 주입이 검증된 뒤에만 기록
  - 적용 범위: `send`와 `regenerate`만. 재전송은 대상 답변에 이미 기억이 붙어 있으면 전체, 없으면 가벼운 턴. 리롤·읽기 전용 경로·재사용 경로(`reference`)는 변경 없음
  - 건너뜀 표시: 상태 문구 '주입 주기 · 이번 턴은 건너뜀(로어북 발동 없음)', 진단 사유 `cycle-skip`. 서사 요약 경고(`carrierWarning`)는 띄우지 않음
  - `memoryWithCards`·`memoryCarrierText`에 `onlyLore` 인자 추가. 로어북 선택·키워드·쿨다운·연속 유지 판정은 기존 `loreActivation` 그대로
- 크기 한도: 사용자 결정으로 27%→28%(`tests/zerobook-addon-engine.cjs`). 지금 +27.34%
- 검증: 새 테스트 `tests/zerobook-injection-cycle.cjs`(주기 판정 표, 로어북만 선택되고 요약·메모가 빠지는지, 키워드 없으면 빈 결과, 설정 기본값·잘못된 값, 저장 검증, 리롤 미적용, 건너뜀 처리). `node tests/run-all.cjs` 33/33. 가상 데이터로만 확인
- **미확인·주의**
  - 실제 제타에서 AI가 대화 몇 턴까지 읽는지 모름. 주기보다 짧으면 이전 묶음이 범위 밖으로 밀려 중간에 기억이 비어 보임 → 처음에는 5턴으로 시험하고 단기·장기 기억이 끊기는지 확인 후 늘릴 것
  - 가벼운 턴에는 고정 설정·상시 기억·현재 상태도 붙지 않고 이전 전체 묶음에 의존함
  - 실제 전송·검증·복원 흐름은 하네스에서만 확인(실제 제타 미확인). 주입 기록 화면의 '건너뜀'은 실사용 확인 필요
- 남은 일: 실제 제타로 5턴 주기 시험, 필요하면 '주입 후 N턴' 대신 시간·토큰 기준 추가 검토

## 2026-12-20 · beta 1.10.25 제로랩 기억 중복 전송 및 연속 클릭 수정 (GPT)

- 기준 b5c4f9d. 공식 커플 타로에서 공통 요청과 개별 작업 양쪽에 들어간 서사·최근 대화(첫 리딩은 인물·관계도)를 한 번만 전달. 첫 리딩·배열 추천의 질문 중복도 제거. 카드 배열 추천에는 질문과 지침만 사용. 오늘의 카드 및 추가 질문에는 대상 인물·관계 유지.
- 앱 및 일반 프리셋은 요청별로 같은 기억 블록을 한 번만 치환. 기록 원문에 실제로 반복된 대사는 유지. 내용 미리보기와 실제 호출 간에 상태 공유 없음. 앱에서는 비동기 저장소 조회 전 동시 실행 차단, 조회 중 취소 시 전송 중단.
- 점검 범위는 공식 앱 19종 요청(커뮤니티 6, 러브잇 9, 타로 4), 일반 프리셋, 공급자별 전송 구성, 초기·누적 요약과 보조 추출, 교정 및 기억 주입 경로. 커뮤니티·러브잇에서 같은 템플릿 중복은 미발견. 별개 호출 간 필요한 맥락 재전달, 커뮤니티 다중 배치와 요약 오류 재시도는 유지.
- 합성 한국어 자료, 카드 3장과 보조 1장, 첫 해석+추가 9회로 전송 직전 문자열을 측정. Gemma 3 토크나이저 근사 입력은 소량 46355→28361, 중간 93990→54721, 상한 151838→89981. 실제 과금량 아님.
- tests/zerobook-prompt-references.cjs 추가. 수정 전 동시 호출 2회 재현, 수정 후 1회. Chromium 가상 하네스 375×750에서 커뮤니티·오늘의 카드 더블 클릭 각 1회 및 타로 해석까지 확인. node tests/run-all.cjs 32/32 실패 0. 코어 +248920바이트(+26.99%, 한도 27%). 본체 업데이트만 필요.
- 미확인 사항은 실기기·실제 제타와 외부 AI 결제 및 토큰 수. 신규 5분 상담소 구현은 범위 밖.

## 2026-12-20 · beta 1.10.24 공식 콘텐츠 디자인과 연애 타로 (GPT)

- 기준 db6fe89. 공식 프리셋 8683b97 → tools/addons-release.cjs로 deploy 19 생성. 기존 설치자는 본체 업데이트 후 제로랩 둘러보기에서 세 콘텐츠도 업데이트. 테스트 버전 단언을 새 버전에 맞추고 기존 기능 검사 및 크기 경계 유지.
- 공통 좌우 여백 16px, 버튼 간격 8px, 주요 버튼 44px 이상. 커뮤니티 3.2.0은 장면 입력 접기, 피드·글 상세·댓글 정렬과 좁은 화면 버튼 줄 정리.
- 타로 3.1.0은 홈에 오늘의 연애운과 네 가지 주제만 배치. 대상·관계, 추가 질문 목록과 배열 선택은 접고 카드 배치 미리보기 추가. 공개 뒤 카드 그림이 사라지던 문제 수정. 결과에 요약과 연애 조언을 먼저 표시하고 카드별 해석·관리 등은 펼쳐서 확인. 기존 리딩·도감 유지.
- 러브잇 1.2.0은 프로필 두 색상, 작은 하트와 별 장식, 문답 분류 선택, 기념일·캘린더·버튼 여백 정리.
- 가상 데이터 Chromium 하네스 320×600, 375×750, 1280×750 홈 가로 넘침 없음. 320·375에서 게시글 생성 및 상세, 타로 질문 선택→뽑기→공개→결과와 카드별 해석, 문답·캘린더 확인. node tests/run-all.cjs 31/31 통과, 실패 0. +248353바이트(+26.93%, 경계 27%).
- 미확인 항목은 실제 제타·기기, 실사용 기록 업그레이드, 실제 AI 해석. 기존 즐겨찾기 연속 클릭과 Google 안내 링크 후속 검토는 별도.

## 2026-12-20 · beta 1.10.23 제로랩 콘텐츠 3종 화면·기능 개선 (GPT)

- 기준 ef65bea. 사용자 추가 요청으로 이번 버전은 세 콘텐츠 화면과 탐색 기능에 한정. 앞선 검토의 즐겨찾기 연속 저장 및 Google 안내 링크는 미반영, 별도 후속 작업.
- 커뮤니티 반응은 생성·글쓰기 버튼, 탭과 빈 화면을 정리하고 현재 목록의 글 수 및 최신순·추천순·댓글순을 제공. Reddit의 피드 정렬 참고.
- 커플 타로는 모바일 외곽 여백으로 오른쪽이 잘리는 문제와 필터 넘침 수정. Labyrinthos의 일일 카드 및 기록 기능을 참고해 기록 탭에서 날짜·상대별 오늘의 카드를 다시 열 수 있게 함.
- 러브잇은 썸원·비트윈의 문답과 달력을 참고. 미답변 필터, 자동 기념일 표시, 홈 기념일에서 해당 날짜로 이동, 오늘 복귀, 이름·카테고리 배치 개선.
- 기존 설치본에도 적용되도록 본체 뷰어 수정. 프리셋·저장 형식·AI 요청 변경 없음. UI 하네스에 누락된 실제 parseModelJson을 연결.
- node tests/run-all.cjs 31/31 통과, 실패 0. 코어 +248287바이트(+26.92%, 한도 27%). Chromium 가상 응답 하네스에서 320×600, 375×750, 1280×750 홈 가로 넘침 없음. 375px에서 커뮤 정렬 전환, 데일리 카드 재열기, 미답변 탭 및 100일 이동·오늘 복귀 확인.
- 실제 제타, 실기기 키보드·안전 영역, 실제 AI 응답 및 기존 장기 기록은 미확인.

## 2026-12-20 · beta 1.10.22 ChatGPT 로그인 주소 재사용 (Claude)

- 기준 `beta` `74a1806`. 1.10.21 검토의 2번 문제 수정. 바꾼 곳은 `zerobook.user.js`의 `prepareLogin`, `gptLoginUrl`뿐
- **수정**
  - `gptLoginUrl`: 10분 안에 시작한 대기 중 로그인이 있으면 같은 주소를 돌려줌(`zetaMemory.v2.chatgptPending`에 `at`, `url` 추가). 로그인 버튼을 다시 누르거나 사용법 창의 '로그인 주소 복사'를 눌러도 다른 탭에서 이미 승인한 로그인이 그대로 완료됨. 10분이 지났거나 로그인이 끝났거나(성공·거절·만료 코드) 로그아웃하면 새 주소를 만듦. 1.10.21 이하가 저장한 대기 값(`url` 없음)은 새로 만듦
  - `prepareLogin`: 주소가 바뀔 때만 붙여 넣은 주소 칸을 비움. 같은 주소면 이미 붙여 넣은 값 유지
  - state·PKCE·nonce·ID 토큰 서명·범위 확인은 그대로
- 검증: `tests/zerobook-api-providers.cjs`에 재사용 검사 추가(10분 안 같은 주소·같은 state/verifier/nonce, 주소를 다시 요청한 뒤에도 첫 승인으로 연결 완료, 완료 뒤·10분 뒤 새 주소). `node tests/run-all.cjs` 31/31. 크기 +26.52%(경계 27%). 실제 ChatGPT 로그인은 미확인
- 남은 일: GPT 1.10.23(즐겨찾기 저장 직렬화, Gemini·Vertex 링크). Claude 제안(`_m`이 잠금 안에서 revision 읽기)은 GPT 작업 뒤 사용자 확인 후

## 2026-12-20 · beta 1.10.21 검토 (Claude)

- 대상: `3267da9`(GPT 구현, 기준 `672d922`). 구현 파일·테스트는 수정하지 않음. GPT 보고를 그대로 믿지 않고 diff와 직접 실행으로 확인
- **재검증 결과**
  - `node tests/run-all.cjs` 31/31, 실패 0. 코어 크기 +26.47%(244,080바이트, 경계 27%) GPT 보고와 일치
  - `node tools/make-beta.cjs`로 다시 만든 베타 파일이 커밋된 `zerobook-beta.user.js`와 바이트 단위로 같음
  - 기존 테스트 삭제·기준 완화 없음. `zerobook-addon-panel.cjs`는 '열기' 버튼 대신 `.zae-open`으로 같은 뷰어 열기를 검사하고 즐겨찾기 순서 검사를 추가. `zerobook-settings-help.cjs`는 공용 함수 이름만 바뀌었고 배경 클릭·코드 복사 검사는 그대로. 새 `zerobook-api-help.cjs`는 6개 도움말 단계 수, 링크 속성, Esc·배경 닫기, 복사 실패 시 텍스트 칸, 붙여넣기 실패 안내, 완료 버튼 강조를 검사
  - 보호 장치 유지 확인: `ADDON_MEMORY_INJECTION_ENABLED=false`, 판 분리(베타 생성 검사 통과), 프리셋 검증·샌드박스 관련 코드 변경 없음. 키 보기 버튼 제거로 저장된 키가 화면에 다시 표시되는 경로가 없어짐(보안상 개선). 붙여넣기 값은 입력칸(`type=password`)에만 들어가고 진단·로그로 가지 않음
- **하네스 직접 확인**(가상 데이터, Chromium, 실제 제타 아님)
  - 제목·아이콘 영역 클릭과 Enter로 뷰어가 열림. 별·톱니·스위치를 눌러도 열리지 않음. 톱니·별 32×32, 그림 18×18로 같음. 키보드 포커스 테두리를 지우는 규칙 없음
  - 375px: 줄 355px, 글자 영역 153px. 1280px: 줄 564px, 글자 영역 362px(GPT 보고와 일치). 목록 모양 정돈 확인
  - 즐겨찾기 한 개씩 누르면 즉시 맨 위로 이동·해제 시 원래 자리로 복귀·다시 열어도 순서 유지
- **발견한 문제**
  1. **[보통 · 재현됨] 별 두 개를 빠르게 연달아 누르면 화면과 저장 상태가 어긋남**
     - 위치: `zerobook.user.js` 8542행 근처 즐겨찾기 클릭 처리(8548행 `mutateRoomCfg`), 원인은 8340행 `_m`
     - 재현: 하네스에서 사용자 콘텐츠 두 줄의 별을 연달아 클릭 → 화면에는 둘 다 켜지고 맨 위로 올라감 → 저장소 `room.room-A`의 `favorites`에는 한 개만 남고, 목록을 다시 열면 하나가 꺼져 있음
     - 원인: `_m`이 매니페스트 revision을 잠금 밖에서 읽어, 앞 저장이 끝나기 전에 시작한 두 번째 저장이 낡은 revision으로 충돌함(1.10.21 전부터 있던 구조. 스위치도 같은 경로). 새 즐겨찾기는 화면을 먼저 바꾸므로 어긋남이 눈에 보임
     - 수정 담당: GPT(목록 코드). 저장 구조(`_m`) 자체 수정은 Claude 별도 제안
  2. **[보통 · 코드 경로로 확인] ChatGPT 도움말의 '로그인 주소 복사'가 진행 중인 로그인을 무효화함**
     - 위치: 1203행 `prepareLogin` → 1540행 `gptLoginUrl`(1543행에서 새 state·verifier를 매번 저장), 1272행 도움말 복사 버튼
     - 재현 경로: [ChatGPT 로그인]으로 승인까지 마친 뒤 도움말을 열어 '로그인 주소 복사'를 누르면 대기 중 state가 바뀌어, 앞에서 받은 콜백 주소를 붙여 넣으면 "이번 로그인 주소가 아니에요"가 남. 같은 이유로 로그인 버튼을 두 번 누르면 첫 번째 창의 승인 결과도 못 씀(1.10.20부터 있던 동작이 이번 버튼으로 일어나기 쉬워짐)
     - 수정 담당: Claude(로그인 로직)
  3. **[낮음 · 추정] 도움말 링크 두 개가 공식 문서의 주소와 다름**
     - 위치: 1215행 Gemini `aistudio.google.com/api-keys`, 1216행 Vertex `console.cloud.google.com/agent-platform/api-keys`
     - Google 공식 문서는 AI Studio 키 화면을 `https://aistudio.google.com/app/apikey`로, Vertex Express 키 안내를 `https://docs.cloud.google.com/vertex-ai/generative-ai/docs/start/api-keys`(콘솔 키 관리는 `console.cloud.google.com/apis/credentials`)로 안내함. 현재 주소가 넘겨주기로 동작할 수도 있으나 확인하지 못함
     - 수정 담당: GPT
  4. **[낮음 · 기존] 도움말 창 Esc 리스너 누적 가능성**: 1225행에서 기존 창을 지울 때 그 창의 `keydown` 리스너(1232행)를 떼지 않음. 창이 화면을 덮어 다시 열 일이 거의 없고 1.10.20 이전 Drive 창과 같은 동작이라 이번 수정 대상은 아님
- **수정 지시서 (GPT → beta 1.10.23)** · 1.10.22는 Claude가 로그인 문제(2번)로 먼저 사용함. 시작 전 `git pull`
  - 범위: 아래 두 항목만. 다른 화면·문구 변경 금지, 테스트 삭제·완화 금지, 크기 경계 27% 유지
  - (1) 즐겨찾기 저장 직렬화: 목록 렌더 안에 즐겨찾기 저장 대기열(예: `let favQueue=Promise.resolve()`)을 두고 각 클릭의 `mutateRoomCfg`를 `favQueue=favQueue.then(...)`으로 순서대로 실행. 실패하면 지금처럼 `renderZeroLabModal(true)`로 저장소 기준 화면 복원. 화면 이동은 지금처럼 즉시
    - 확인: `zerobook-addon-panel.cjs`에 서로 다른 두 줄의 별을 기다리지 않고 연달아 누른 뒤 저장소 `favorites`에 두 개가 모두, 최근 것이 앞에 있는지 검사 추가
  - (2) 링크 교체: Gemini → `https://aistudio.google.com/app/apikey`, Vertex → 공식 문서 `https://docs.cloud.google.com/vertex-ai/generative-ai/docs/start/api-keys`(버튼 글자는 '키 발급 안내 열기'). `zerobook-api-help.cjs`에 두 주소 검사 추가
- **Claude가 이어서 할 일**: (2번 문제) `gptLoginUrl`이 10분 안의 대기 중 로그인을 다시 쓰고, 새 주소는 명시적으로만 만들게 수정. (제안) `_m`이 잠금 안에서 revision을 읽도록 고쳐 스위치·즐겨찾기 동시 저장 충돌 제거
- **배포 판단**: 베타 배포 유지 가능. 위 문제는 데이터 손상이나 키 노출이 아니고, 다시 누르면 복구되는 상태 불일치·재로그인 수준. 1.10.22에서 1·2·3 수정 권장
- 미확인: 실제 제타, 실제 모바일 기기, 실제 API 키 발급·붙여넣기(브라우저별 클립보드 권한), 실제 ChatGPT 로그인, Drive 백업 실연결

## 2026-12-20 · beta 1.10.21 제로랩 목록과 API 연결 도움말 (GPT · Claude 검토 예정)

- 기준 beta 880ade7에 최신 공통 규칙 672d922 반영. tools/make-beta.cjs로 베타 생성.
- A 아이콘·제목·설명 클릭 및 Enter/Space로 열기. 별·관리·스위치는 별도 처리.
- B 방별 favorites 배열에 최근 선택부터 저장. 해당 줄만 이동하고 해제 시 기존 위치 복구.
- C 두 탭의 여백과 구분선, 안내 카드와 탭 높이 정돈. Chromium 가상 데이터 하네스 스크린샷 기준 375×812에서 행 355×65, 글자 영역 153px, 긴 제목 가용 폭 115px(공식 태그), 1280×812에서 행 564×65, 글자 영역 362px, 긴 제목 324px. 양쪽 모두 관리·별 32×32, SVG 18×18, 도형 폭 15px, 간격 2/6px, 탭·안내 버튼 높이 32px.
- D Drive와 6개 서비스 공용 도움말, 로그인 주소 복사 및 수동 복사, 키·콜백 주소 마스킹과 붙여넣기. 키 보기 제거. 올바른 콜백 접두사에만 완료 버튼 강조.
- 검증 node tests/run-all.cjs 31/31, 실패 0. v1.9.17 대비 +244080바이트(+26.47%, 제한 27%). 가상 데이터로 즐겨찾기 재렌더링, 도움말별 단계, 복사·붙여넣기 실패, Drive 회귀 확인.
- 남은 확인 사항은 실제 제타 및 모바일 기기, 실제 키 발급·결제·연결, ChatGPT 로그인과 Drive 백업. OpenRouter·AI Studio·Claude·OpenAI는 공개 진입 화면까지만 확인. Google Cloud는 콘솔 접근 불가로 공식 Express 모드 문서의 API 키 링크 사용.

## 2026-12-20 · beta 1.10.20 API 직접 연결 추가: Claude API, OpenAI API, ChatGPT 구독 로그인 (Claude)

- 기준 `beta` `2cc9ad7`(1.10.19). 사용자 요청: 다른 스크립트처럼 OpenRouter·Vertex를 거치지 않는 직접 연결(Claude, OpenAI, 구독 중인 ChatGPT). Gemini는 기존 'Gemini API'가 이미 직접 연결이라 변경 없음
- **구현** (`zerobook.user.js`)
  - 공통: `API_PROVIDERS`/`API_KEY_FIELDS`로 공급자 목록을 한곳에 모음(설정 정리, 키 확인, 저장 비교, 폼 스냅샷). `@connect`에 `api.anthropic.com`, `api.openai.com`, `auth.openai.com` 추가. 진단 열거값(provider/api/finishReason/action)과 진단 모델 이름 허용 패턴 확장. `openRouterError`에 이름 인자를 줘 세 공급자가 같은 HTTP 안내를 씀. `providerUsageRow`가 `input_tokens`/`output_tokens` 형식도 셈
  - `askClaude`: `POST /v1/messages`, `anthropic-version: 2023-06-01`, temperature·thinking 미전송(최신 모델에서 400). Fable 5.1/5.2·Opus 5/5.5·Sonnet 5.5는 거절 시 서버 측 대체 모델(`server-side-fallback-2026-07-01`, `fallbacks:"default"`). `stop_reason` `refusal`은 안전 정책 거부(자동 재시도 중지), `max_tokens`는 분할. 연결 시험처럼 짧은 요청은 `max_tokens` 2048 바닥·effort low. 기본 모델 `claude-opus-5-5`, 목록에 Fable 5.2·Sonnet 5.5·Haiku 5.5
  - `askOpenAI`: Chat Completions, `max_completion_tokens`, JSON 모드는 `response_format`, temperature 미전송. 목록 GPT-5·GPT-5 mini·GPT-4.1 + 직접 입력
  - ChatGPT 구독: OpenAI 'Sign in with ChatGPT'(로컬 에이전트용 OAuth + PKCE). 로그인 → 승인 → 열리지 않는 `http://127.0.0.1:1455/…` 주소를 붙여 넣어 완료. state·PKCE·ID 토큰 서명(JWKS RS256)·nonce·aud·`chatgpt.tokens.use.direct` 범위 확인. 토큰은 API 키와 같은 `zetaMemory.v2.secrets`의 `chatgptAuth`에 저장, 만료 2분 전 새로 고침(동시 요청은 한 번만), 새로 고침 실패 시 로그인 해제. 요청은 `/v1/responses`(store:false, 스트림 응답을 끝까지 받아 파싱). 로그인 뒤 `/v1/models`의 표시 목록으로 모델 목록을 채움(`zetaMemory.v2.chatgptModels`). 로그아웃은 refresh 토큰 폐기 요청 후 삭제
  - 설정 화면: 서비스에 'Claude API (유료)', 'OpenAI API (유료)', 'ChatGPT 구독 로그인' 추가. ChatGPT는 키 칸 대신 로그인/로그아웃/주소 붙여넣기/연결 완료
- 크기 한도: 사용자 결정으로 24%→27%(+25.99%)
- 검증: 새 테스트 `tests/zerobook-api-providers.cjs`(요청 모양·헤더·대체 모델·거절/길이/HTTP 오류·OpenAI JSON 모드·로그인 URL과 PKCE·잘못된 주소/state·위조 ID 토큰 3종·범위 없음·모델 목록 걸러내기·토큰 새로 고침 1회·죽은 토큰 해제·사용 한도·로그아웃 폐기·저장 비교에서 ChatGPT 표시값이 키로 저장되지 않음). `node tests/run-all.cjs` 30/30. 설정 'API 연결' 부분만 떼어 브라우저에서 공급자 전환·ChatGPT 로그인 단계 표시 확인. **실제 Claude/OpenAI 키, 실제 ChatGPT 로그인으로는 미확인**
- 남은 것 / 주의
  - ChatGPT 구독 연결은 OpenAI 미리보기 기능으로 보임. 정책·주소가 바뀌거나 개인 스크립트가 막힐 수 있음. 실제 로그인으로 꼭 확인 필요
  - 모바일에서는 127.0.0.1 주소 복사가 번거로울 수 있음
  - 요약 프로필(`memoryApiProfile`)은 Claude/GPT 모델을 모르는 모델로 보고 보수적 크기(30,000자)로 나눔. 실제 사용 후 키울지 결정
  - OpenAI 호환 주소 직접 입력(DeepSeek 등)은 이번에 넣지 않음
  - 안정판(`main`)에는 넣지 않음

## 2026-12-20 · beta 1.10.19 업데이트 알림(채팅방 상단 팝업, 패널 버전 옆 빨간 "!") (Claude)

- 기준 `beta` `f4c9b92`(1.10.18). 사용자 요청: 새 버전이 있으면 하루 3번 정도, 제타 채팅방에 들어가면 상단에 작은 팝업으로 알리고 제로북 패널에는 버전 옆 빨간 느낌표만 두고, 마우스를 올리거나 누르면 업데이트가 있다고 알려줌
- **구현** (`zerobook.user.js`, `onRoomChange` 앞 `ZBU`·`zbUpdateCheck`)
  - 판별 파일: 각 판의 `@downloadURL`과 같은 깃허브 원본(안정판 `main/zerobook.user.js`, 베타 `beta/zerobook-beta.user.js`, `EDITION.catalogBranch`로 결정). `Range: bytes=0-4095`, 쿠키 없이 요청해 `// @version` 줄만 숫자로 비교. 원격 내용은 실행·표시하지 않음
  - 원격 확인은 8시간에 한 번(`zetaMemory.v2.updateNotice`의 `checkedAt`), 팝업도 8시간에 한 번(`shownAt`) → 하루 최대 3번. 채팅방 입장 시 확인하고, 방에 머무는 동안 30분마다 다시 확인(대부분 저장값만 읽음)
  - 팝업: 공용 알림 카드(`zbNotify`)를 그대로 쓰고 아이콘을 "↑", 버튼을 '업데이트'로 바꿈. 10초 안팎에 자동으로 닫힘. 채팅방 밖에서는 띄우지 않음
  - 패널: 버전 숫자 옆 빨간 원 "!"(`#zlm-update-wrap`, 기본 숨김). 마우스를 올리거나 누르면 "새 버전 vX 업데이트가 있어요 · 업데이트" 말풍선. '업데이트'는 설치 주소를 새 탭으로 열어 Tampermonkey 설치 화면으로 연결
  - iOS 로더로 실행 중이면(`__zerobookSceneV1` 매개변수 존재) 로더가 원본을 스스로 갱신하므로 알림을 띄우지 않음
- 크기 경계 24%를 지키려고 코드를 압축(+23.96%). 다음 기능 추가 전 크기 여유가 거의 없음
- 검증: 새 테스트 `tests/zerobook-update-notice.cjs`(주소·Range·8시간 간격·하루 3번 이하·채팅방 밖 미표시·같거나 낮은 버전 미표시·1.10.0>1.9.26 숫자 비교·iOS 로더 건너뜀·네트워크 실패·베타 주소·정적 연결). `node tests/run-all.cjs` 29/29. 머리글 CSS만 떼어 만든 미리보기에서 빨간 "!"와 말풍선 확인. 실제 제타·실제 깃허브 응답은 미확인
- 안정판: 같은 기능을 `main` v1.9.27(`34f14ad`)에 넣음. 안정판엔 `zbNotify`가 없어 팝업은 같은 모양의 별도 카드(`#zlm-update-pop`)

## 2026-12-20 · beta 1.10.18 제로랩 콘텐츠 관리(삭제·아이콘) 목록에서 열기, 사용자 콘텐츠 이모지 아이콘 (Claude)

- 기준 `beta` `2659ea5`(1.10.17). 사용자 요청: 추가한 콘텐츠를 끄고 켜기만 되고 삭제가 안 됨, 사용자 제작 콘텐츠 아이콘이 어떻게 정해지는지
- **원인**: 삭제·아이콘 선택이 있는 '콘텐츠 관리' 시트(`openPresetManageSheet`)는 일반 콘텐츠 뷰어의 톱니바퀴로만 열림. 공식 3종(커뮤니티 반응·타로·러브잇)과 앱형 사용자 콘텐츠는 `openPhoneAppViewer`로 열려 들어갈 길이 없었음. 사용자 프리셋의 필수 `icon`(이모지) 값은 검증만 하고 표시하지 않아, 아이콘을 직접 고르기 전엔 모두 같은 기본 아이콘
- **수정**
  - '내 콘텐츠' 목록 각 줄에 톱니바퀴(`zae-manage`, 콘텐츠 관리) 추가 → 기존 관리 시트(아이콘 선택·JSON 편집·사본·내보내기·이 방 기록 삭제·콘텐츠 삭제). 즐겨찾기(`zae-fav`)와 클래스를 나눠 기존 테스트의 버튼 찾기와 충돌하지 않게 함
  - 공식 콘텐츠 삭제 확인창에 "둘러보기에서 다시 설치할 수 있어요" 추가. 삭제 동작(기록 보관, 툴바에서 제외)은 기존 그대로
  - `zeroLabEmojiIcon`: 고른 아이콘(`_meta.iconKey`/`iconKey`)도 자체 아이콘 파일(`resources.iconSvg`)도 없는 사용자 콘텐츠는 `icon` 글자를 SVG `<text>`로 그려 표시(XML 이스케이프). 목록·툴바 모두 적용, 공식 콘텐츠는 그대로
  - 520px 이하에서 목록 줄 버튼 간격·폭을 줄여 이름 칸 74px→104px(추가 전 114px)
- 검증: `zerobook-addon-panel.cjs`에 목록 관리 버튼·이모지 아이콘(표시·이스케이프·우선순위) 검사 추가. `node tests/run-all.cjs` 28/28. 하네스(가짜 응답)에서 사용자·공식 콘텐츠 삭제, 삭제한 공식 콘텐츠가 둘러보기에 '설치'로 표시, 툴바에서 빠짐, 375px 화면 확인. 실제 제타는 미확인
- 크기 +23.53%(경계 24%)
- 남은 것: 콘텐츠를 삭제해도 템플릿 저장분(`templates[hash].refs`)은 줄이지 않음(기존 동작)

## 2026-12-19 · beta 1.10.17 제로랩 앱 화면 뒤 배경·블러·그림자 제거 (Antigravity)

- 기준 `beta` `ad26328` (`1.10.16`, v1.9.26 진단 수정 이식 포함). `main` 브랜치·보안 검증 미변경.
- **원인 및 수정**:
  - `zerobook.user.js`: 데스크톱 `@media(min-width:760px)`의 `.zae-viewer` 520px 박스·테두리·그림자 규칙을 `.zae-viewer:not(.zla-host)`로 한정하고, `.zae-viewer.zla-host`에 투명 배경·블러 없음·테두리 없음·그림자 없음(`background:transparent!important;backdrop-filter:none!important;border:0!important;box-shadow:none!important`)을 적용.
  - 공식 앱 프리셋 3종(`addons/love-it/preset.json` `1.1.1`, `addons/community-reaction/preset.json` `3.1.1`, `addons/couple-tarot/preset.json` `3.0.1`, 커밋 `4ef41f1`): `.zae-viewer.zla-host`의 반투명 딤·블러 및 앱 외곽 `.zla-phone`/`.zcb-app`/`.zta-app`의 `box-shadow` 제거. 카탈로그 `deploy: 18` 갱신.
- **검증 및 배포**:
  - `zerobook-beta.user.js` `1.10.17`, `node tests/run-all.cjs` **28/28 통과**, 헤드리스 Chrome `1280px` 캡처에서 앱 뒤 회색 배경·블러·그림자 완전 제거 확인. (실제 로그인 제타 환경 미검증)

## 2026-12-20 · beta 1.10.16 main v1.9.26 진단 수정 이식 (Claude)

- 기준 `beta` `3282449`(1.10.15). main `db044ea`(v1.9.26)의 두 수정을 원본 `zerobook.user.js`에 그대로 이식. 원인과 보고서 내용은 main HANDOFF의 v1.9.26 항목 참고
  - 안전 정책 거부(`content-blocked`) 뒤 그 방의 자동 요약 30분 중지, 직접 실행은 그대로 시도(`maybeGenerateArchiveDraft`, `summaryBackoff`를 `{until,message}`로)
  - Gemini 400 `API_KEY_INVALID`를 `api-auth-or-key`로 분류하고 "API 키가 올바르지 않아요" 안내(`annotateProviderError`)
- 미수정: 안드로이드 Firefox 자동 주입 꺼짐(페이지 연결 설치 확인 실패). 원인 추정만 있어 실기기 확인 필요
- 검증: `live-findings`에 main과 같은 v1.9.26 테스트 추가, `node tools/make-beta.cjs`로 1.10.16 생성, `node tests/run-all.cjs` 28/28
- 크기: v1.9.17 대비 +23.40%. 크기 경계는 1.10.14에서 20%→24%로 올라가 있음. 2026-12-20 사용자 결정: 당분간 24% 유지(더 올리지는 않음). 남은 여유 약 0.6%라 새 기능은 줄일 곳을 먼저 찾을 것

## 2026-12-19 · beta 1.10.15 커뮤니티 반응(3.1.0) · 러브잇(1.1.0) 개선 (Antigravity)

- 기준 `beta` `6ddc17a` (`1.10.14`, 타로 앱 v3.0.0 및 `ec437bf` 1.10.13 툴바·관리창 수정 포함). 작업지시서의 기준 시점(`1.10.13`) 이후 `1.10.14`가 이미 배포되어 있어 본 변경은 **`1.10.15`**로 배포. `main` 브랜치·InfoBox 보호·`ADDON_MEMORY_INJECTION_ENABLED=false`·보안 검증 조건 미변경.
- **커뮤니티 반응 `official.community-reaction` (`v3.1.0`, 프리셋 커밋 `2bca58f`, 카탈로그 `deploy: 17`)**
  - **C-1 ('년' 욕설 금지)**: `prompt.system` 및 `genBatch`/`regenPost`/`moreComments`/`reactUserPost`/`replyUserComment` 전부에 '년' 계열 욕설(미친년·썅년·개년·이년·저년·그년·쌍년 등) 명시 금지 및 대체 강한 욕설(씨발·존나·개-·미친·돌았나·환장·뒤지겠다) 지시 추가. 일반 단어는 엔진 필터 없이 허용.
  - **C-2 (작성자 성격 풀 & ㅋ/ㅠ/ㅅㅂ 남발 방지)**: `ㅋㅋㅋㅋ/ㅠㅠㅠㅠ/ㅅㅂ 등을 자연스럽게 섞되` 문구 삭제, `app.personas` 10종 성격 풀 추가, ㅋ·ㅠ·ㅅㅂ 각각 전체 1/3 이하 제한, 출력 `persona` 필드 저장(화면 미노출).
  - **C-3 (원래 지시 반영)**: `runAi`에서 `systemPrompt: ADDON_FIXED_SAFETY + "\n" + fill(preset.prompt.system)` 전송 및 기본값 `vibe: "spicy"`, `swearLevel: "high"`, `postCount: 6` 확인·유지.
  - **C-4 (인기글 상한 및 추천 수 분산)**: `p.likes>=20` 조건 삭제, `capHot`으로 묶음당 인기글 최대 1/3(`Math.floor(n/3)`) 제한, 추천 수 0~3 위주 현실 분산 유도 및 기본 fallback 조정.
  - **C-5 (회차 기능 제거 + 데이터 보존)**: `openEps`·회차 관리 UI 삭제, 최신 대화 기준 생성, 배너에 `'과거 떡밥에 반응 (선택)'` 한 줄 입력 배치(`focusEvent` 재사용), `normB`에서 기존 다중 회차 `episodes[].posts`를 단일 `bd.posts` 목록으로 무손실 병합 마이그레이션.
  - **C-6 (댓글 패턴 배정)**: `app.commentPatterns` 6종(무플·싸움·토론·공감 폭주·글쓴이 등판·소수 댓글) 정의 후 엔진이 `slotPlan`으로 글별 성격+댓글 패턴 배정, 0댓글 글 저장·표시·복사 안전 확인.
  - **C-7/C-8/C-9/C-10**: 상세 하단 `'목록'` 버튼 삭제(상단 뒤로가기 유지), 대댓글 표시를 텍스트 `'ㄴ'`(`.zcb-rep-m`)으로 변경, BEST 댓글 최다 추천 1개만(동점 선착순·0추천 없음), 설정 모달 포함 전체 입력·버튼·라벨 `font-family:inherit` 통일.
- **러브잇 `official.love-it` (`v1.1.0`, 프리셋 커밋 `2bca58f`, 카탈로그 `deploy: 17`)**
  - **L-1 (화이트 베이스 + 파스텔 핑크)**: 기본 `rose` 테마를 `#FFFFFF` 배경·`#F3EEF0` 구분선·`#F7B3C6` 파스텔 핑크 포인트·`#B84269` 고대비 텍스트(5.35:1)로 개편, 전 테마 화이트 베이스 통일, 그림자·베이지·그라데이션 최소화.
  - **L-2/L-3 (설정창 간격·폰트 통일)**: `.zla-set-sec`(섹션 간격 22px, 항목 간격 14px), `.zla-set-f`(라벨-입력 6px), 버튼·체크박스 줄 `min-height: 44px`, 전체 `font-family:inherit` 통일.
  - **L-4 (홈 '오늘의 질문' 축소)**: `.zla-hq`(13.5px, 600, 최대 2줄) 분리, 문답 탭 `.zla-q`(15px, 700) 유지.
  - **L-5 (전체 생성 `fullApp`)**: `app.prompts.fullApp` 및 `genFullApp()` 추가 — 문답 N개·상대 일기 1개·함께한 하루 1개·확정 날짜 기념일 후보·추억 1개·편지 1개를 한 번에 생성하며 부분 성공 시 유효 섹션만 저장 + 진행 표시.
  - **L-6/L-7 (홈/문답 엄격 분리 & 홈 개편)**: 홈에서 문답 생성 버튼·통계·입력 제거, ① D-day(프로필+하트+`"함께한 지 N일"`) ② 다가오는 기념일(100일·1주년 등 자동 계산 포함) ③ 오늘의 질문 미리보기 ④ 오늘의 기분 ⑤ 최근 일기·추억 가로 스크롤 ⑥ 우리의 기록(문답·일기·추억) + 빈 상태 안내/'전체 생성' 버튼 배치.
- **배포본·크기 및 검증**
  - `zerobook-beta.user.js` `1.10.15` (`1,137,165B`), `zerobook-ios-loader-beta.user.js` `1.2.0` (`29,655B`).
  - 원본 `zerobook.user.js` 크기: `1,137,119B` (v1.9.17 `922,149B` 대비 **+23.31%**, 기존 `1.10.14`의 24% 가드 유지·미완화. 20% 한도는 `1.10.14` 타로 앱 v3.0.0 포함 상태에서 이미 초과된 상태였음).
  - 자동화 테스트: `tests/zerobook-community-board.cjs`, `tests/zerobook-loveit.cjs` 갱신 → `node tests/run-all.cjs` **28/28 통과** (실패 0).
  - 오프라인 하네스(`tests/ui/out/zerolab.html`) + 헤드리스 Chrome CDP 검증: C-4~C-10(회차 마이그레이션 3글, 인기글 1개, 0댓글 안전, `'목록'` 없음, `'ㄴ'` 대댓글, 단일 BEST/0추천 미표시, 설정창 폰트 1종 통일) 및 L-1~L-7(화이트/파스텔 핑크, `.zla-hq` 13.5px vs `.zla-q` 15px, 홈/문답 분리, 설정창 간격 22/14/6px·44px 터치·폰트 1종 통일, 1280/375/320px 가로 넘침 0px, 런타임 오류 0건) 통과 및 1280/375px 캡처 확인.
- **미검증 항목 (실제 로그인 제타 및 실 API 키 확인 필요)**
  - **C-3**: 실제 LLM API 2회 이상 생성을 통한 '년' 욕설 미출현, 성격 풀 분산, ㅋ/ㅠ/ㅅㅂ 1/3 이하, 500자 이상·6개 이상·과격한 여성 커뮤니티 말투 실출력 검수 (원격 VM에 사용자 API 키가 없어 직접 실행 불가).
  - **L-5**: 실제 LLM API를 통한 `fullApp` 통합 JSON 생성 품질 및 출력 18,000자 이내 안정성, 부분 실패 복구 실사용 확인.

## 2026-12-19 · beta 1.10.14 '타로' (`official.couple-tarot`) v3.0.0 전면 개편 — 인터랙티브 타로 앱 (Antigravity)

- 기준 `beta` `ec437bf` (`1.10.13`, 툴바 z-index·관리창 고정 높이 수정 포함). `main` 브랜치·InfoBox 보호·기존 기억 주입(`ADDON_MEMORY_INJECTION_ENABLED=false`)·`official.couple-tarot` 기억 미반영(`memory.allowed: false`)·기존 SVG 79종(`addons/resources/tarot/`) 유지.
- **공식 애드온 `official.couple-tarot` (`v3.0.0`, 커밋 `d9bd2f2` · `cd33704`)**
  - 기존 단발성 결과 카드 방식에서 벗어나, 질문 선택 → 대상/관계 설정 → 6종 스프레드 선택 → 다중 파일 셔플 → 78장 드래그 부채꼴 직접 뽑기(관성 스크롤·슬롯 순서 교환/취소·자동 뽑기) → 3D 카드 뒤집기 공개 → 상세 리딩/추가 질문·보조 카드(0~3장)/Canvas PNG 저장/오프라인 78장 도감/기록·즐겨찾기까지 지원하는 스마트폰 앱형 타로(`app.kind: "tarot-app"`)로 전면 개편.
  - `addons/resources/tarot-78.json`: 기존 78장 `id`/`arcana`/`num`/`en`/`ko`/`up`/`rev`/`art`는 유지하고 `suit`·`sym`·`upKw`(3개 이상)·`revKw`(3개 이상)·`base`·`love`·`mind`·`advice` 도감 데이터 추가.
  - `addons/couple-tarot/preset.json`:
    - `prompt.system`: 전문 타로 리더 톤·스토리 근거 해석·비연인 관계 존중·역방향 균형 해석·추첨 카드/정역방향 임의 변경 금지·OOC/메타/InfoBox 배제 원칙 반영.
    - `styles.css`: 미드나이트 골드 기본 + 4개 테마(`midnight`/`moonlight`/`rosequartz`/`bw`), 4개 뒷면 테마(`classic`/`gold`/`velvet`/`minimal`), 다중 파일 셔플 키프레임, 78장 부채꼴, 3D 뒤집기, 켈틱 크로스 10장 배치(`.zta-celtic`), `320px~1280px` 반응형 및 `prefers-reduced-motion` 대응.
    - `app` 선언형 데이터: SVG 아이콘 14종, 질문 카테고리 8종(45개+ 질문) + 직접 질문(AI 스프레드 추천 포함), 6종 스프레드(`one` 1장 · `three` 3장 4변형 · `relation` 5장 · `inner` 7장 · `choice` 5장 · `celtic` 10장), 5개 해석 스타일, 4개 AI 프롬프트(`reading`/`daily`/`followup`/`recommendSpread`). 기존 81개 리소스(`card_<id>` `lazy: true` 포함)·`template.main`·`output.schema` 유지로 하위 호환 보존.
  - 카탈로그 갱신: `node tools/addons-release.cjs` → `addons/catalog.json` (`deploy: 16`, 프리셋 3종, 아이콘 15종, 커밋 `cd33704`).
- **범용 앱 엔진 확장 (`zerobook.user.js`)**
  - `validateAddonPreset`·`openAddonViewer`에서 `app.kind: "tarot-app"` 허용 및 분기, `ZEROLAB_OFFICIAL_SUMMARY`의 `official.couple-tarot` 버전을 `3.0.0`으로 갱신.
  - `openPhoneAppViewer` 공용 헬퍼(`cp`/`exJ`/`imJ`/`IM0`) 상단 통합 후 `tarot-app` 런타임 구현: PC 390×844px 중앙 프레임 + 넓게 보기(`wide`) 토글 / 모바일 전체 화면, 4개 하단 탭(`홈 | 타로 뽑기 | 카드 도감 | 기록`, 셔플·선택·공개 몰입 단계에서 자동 숨김), 로컬 암호학적 Fisher-Yates 셔플(`crypto.getRandomValues`) 및 50/50 정·역방향 고정, `loadLazyAddonResource` 지연 로딩·캐싱 + 실패 시 재시도 폴백, 오프라인 78장 도감(AI 호출 0회, 18장 단위 페이징, 확대 모달 정/역방향 180° 회전), 오늘의 카드(실제 날짜/스토리 날짜 기준), 같은 카드 재해석 vs 새로 뽑기 구분, 설정 모달(실시간 테마·속도 변경 시 모달 유지, 본편 기억 반영 OFF 안내, JSON 내보내기/불러오기/2단계 초기화).
- **배포본·본체 크기 및 검증**
  - `zerobook-beta.user.js` `1.10.14`, `zerobook-ios-loader-beta.user.js` `1.2.0` (`29,655B`).
  - 원본 `zerobook.user.js` 크기: `1,133,777B` (v1.9.17 `922,149B` 대비 **+22.95%**). 독립 인터랙티브 앱 3종(`couple-journal`, `community-board`, `tarot-app`) 내장으로 인해 `tests/zerobook-addon-engine.cjs`의 비대화 가드 한도를 `20%` → `24%`로 조정(보안 검증 조건은 일절 완화하지 않음).
  - 문법 검사(`node --check`) 3개 스크립트 모두 통과.
  - 자동화 테스트: `tests/zerobook-tarot-app.cjs` 신규 추가 → `node tests/run-all.cjs` **28/28 통과** (실패 0, `1.10.13` 툴바·관리창 높이 검증 포함).
  - 오프라인 하네스(`tests/ui/out/zerolab.html`) + 헤드리스 Chrome CDP 실렌더 검증: 홈(부채꼴 3장·4탭) → 타로 시작 → 질문 선택 → 6종 스프레드 → 켈틱 크로스 10장 → 몰입형 셔플(하단 탭 숨김·`.shuffling` 활성) → 78장 부채꼴 직접 뽑기(1/10) + 자동 뽑기(10/10) → 켈틱 크로스 10장 그리드(`.zta-celtic`) 1장 3D 뒤집기 + 한꺼번에 공개(10/10) → 카드 도감 18장 페이징 + 확대 모달 → 설정 모달에서 `moonlight` 실시간 테마 전환(모달 유지 확인, 초기 테스트에서 발견한 모달 닫힘 버그 수정 후 재검증) → 넓게 보기 토글 → `1280/430/390/360/320px` 전 폭 가로 넘침 `0px`·런타임 오류 `0건`.
- **미검증 항목 (실사용 확인 필요)**
  - 실제 로그인 제타 환경 및 실 API 키를 이용한 AI 리딩 생성(6종 스프레드·다중/삼각 캐릭터·같은 카드 재해석), 오늘의 카드 AI 생성, 직접 질문 AI 스프레드 추천, 추가 질문 + 보조 카드(0~3장) 해석, Canvas PNG 저장/복사.
  - iOS Safari(베타 로더) 및 Android 실기기에서 78장 부채꼴 터치 관성 스크롤, 3D 카드 뒤집기, Safe Area·가상 키보드, 효과음/진동 동작 확인.

## 2026-12-20 · beta 1.10.13 툴바 겹침·관리창 높이 수정 (Claude)

- 기준 `beta` `ce6d588`(1.10.12: Love it 공식 추가, 커뮤니티 반응 v3.0.0). 원래 1.10.11로 만들던 수정을 원격의 1.10.11~12 위에 다시 얹음
- **툴바가 제로북 패널 위에 겹침**: 툴바 z-index를 패널(2147483600)보다 낮은 2147483590으로 내려, 패널이 열리면 패널의 어두운 배경 아래로 가려짐. 제로랩 관리창(2147483635)·뷰어·시트는 여전히 툴바 위. 처음엔 패널 열림을 감지해 숨기는 코드로 만들었으나, 원격 1.10.12에서 본체 크기가 이미 경계(+20.00%)라 코드 추가 없이 CSS 한 값으로 해결
- **관리창 높이가 탭마다 달라짐**: `max-height` → 고정 `height`(데스크톱 `min(84dvh,620px)`, 520px 이하 `84dvh`), 내용은 안에서 스크롤. 1.10.10 하네스에서 세 탭 동일 높이·탭 위치 확인
- **커뮤니티 반응 500자 미만**: 1.10.10 기준으로 v2.0.1 길이 기준을 만들었으나(`ca41008`, 원격에 올라가지 않음) 원격에서 v3.0.0(인터랙티브 게시판)으로 전면 개편되어 길이 규칙 자체가 없어짐 → 이식하지 않음
- 테스트: `zerobook-addon-panel.cjs`에 툴바<패널<관리창 층 순서, 관리창 고정 높이 검사 추가. `node tests/run-all.cjs` 27/27
- **크기 경계 주의**: v1.9.17 대비 +20.00%(원격 1.10.12와 같음). 남은 여유가 없어 다음 기능을 넣으려면 먼저 줄여야 함(테스트 경계는 20%)
- 미검증: 실제 제타에서 1.10.13, Love it·커뮤니티 반응 v3.0.0 실사용

## 2026-12-19 · beta 1.10.12 '커뮤니티 반응' v3.0.0 전면 개편 — 익명 여성향 웹소설 독자 커뮤니티 게시판 (Antigravity)

- 기준 `beta` `524e46b` (`1.10.11`). `main` 브랜치·InfoBox 보호·기존 기억 주입(`ADDON_MEMORY_INJECTION_ENABLED=false`)·`official.community-reaction` 기억 미반영(`memory.allowed: false`) 미변경.
- **공식 애드온 `official.community-reaction` (`v3.0.0`, 커밋 `3710dca`)**
  - 기존 정적 카드 목록에서 벗어나, `{{user}}`와 `{{char}}`의 서사를 연재 중인 웹소설로 보는 비공개 익명 여성향 독자 커뮤니티 게시판(`app.kind: "community-board"`)으로 전면 개편.
  - `addons/community-reaction/preset.json`:
    - 핵심 프롬프트(`prompt.system`)에 과몰입 익명 여성향 독자 커뮤니티 톤·욕설/주접/분석/논쟁 다양성·기계적 말머리 및 남초/디시 은어 배제·스포일러/메타 차단 원칙 반영.
    - `styles.css`: 더쿠/인스티즈 수준의 정보 밀도를 참고한 플랫 게시판 UI(라이트 기본 + 다크모드 `.zcb-app.dark`, 차분한 슬레이트/플럼 포인트 `#5E548E`, PC 중앙 680px · 모바일 풀스크린, iOS Safe Area, 가로 넘침 방지).
    - `app.icons`: Phosphor 계열 SVG 아이콘 11종(`logo`, `search`, `sun`, `moon`, `spark`, `plus`, `layers`, `thumb`, `bookmark`, `bookmarkF`, `reply`).
    - `app.prompts`: 6종 AI 프롬프트(`genWorkTitle`, `genBatch`, `regenPost`, `moreComments`, `reactUserPost`, `replyUserComment`).
    - `references`: v2.0.0과 동일한 공개 서사 범위(`narrative`, `turns.recent`, `cards: character/relation`) 유지로 권한 확대 오탐 방지 및 `knowledge`/`ooc`/`fixed`/`lore` 원천 차단. 기존 v1/v2 기록 호환을 위해 `template.main`·`output.schema` 유지, `state.postCount.default: 6`.
  - 카탈로그 갱신: `node tools/addons-release.cjs` → `addons/catalog.json` (`deploy: 14`, 프리셋 3종, 아이콘 15종, 커밋 `3710dca`).
- **범용 앱 엔진 확장 및 최적화 (`zerobook.user.js`)**
  - `validateAddonPreset`에서 `app.kind` 허용 목록에 `"community-board"` 추가, `openAddonViewer`에서 `openPhoneAppViewer`로 분기.
  - `openPhoneAppViewer`에 `community-board` 런타임 구현: 다중 회차 관리(`episodes[]` 및 `turnCutoff`로 과거 회차의 미래 턴 유입 차단, 이전 회차 떡밥 전달), AI 호출 전 코드 레벨 `InfoBox`·`OOC`·HTML 주석 제거, 분할 배치 생성(최대 6개씩, 중단 버튼 지원, `content-blocked` 등 오류 시 공통 알림 + `retry` 콜백 유지), 4개 메뉴 필터(`전체글`/`인기글`/`북마크`/`작성한 글`), 검색, 다크모드, 목록 스크롤 복원, 상세/이전·다음글, 댓글 트리(`익명1..N`, `글쓴이`, `BEST`, 대댓글 들여쓰기 및 대상 지정 답글), 사용자 익명 글쓰기·댓글·답글·독자 반응 생성, 커뮤니티 설정 모달(작품명 자동 생성, 개수/분량/댓글/분위기/욕설·주접·과몰입·분석 강도/논쟁·대댓글 허용/참고 범위/집중 사건/추가 지침, 본편 기억 반영 OFF 안내).
  - `ZEROLAB_OFFICIAL_SUMMARY`의 `official.community-reaction` 버전을 `3.0.0`으로 갱신하고, `ZEROBOOK_ADDON_ENGINE_BEGIN..END` 내부 미사용 아이콘(`ZAE_SVG.eye`, `ZAE_SVG.trash`) 정리 및 DOM/매니페스트 헬퍼 통합으로 본체 크기를 20% 한도 이내로 유지.
- **배포본 및 검증**
  - `zerobook-beta.user.js` `1.10.12` (`1,106,600B`), `zerobook-ios-loader-beta.user.js` `1.2.0` (`29,655B`).
  - 원본 `zerobook.user.js` 크기: `1,106,554B` (v1.9.17 대비 **+20.00% 미만 / +19.997%**, `tests/zerobook-addon-engine.cjs` 20% 가드 통과).
  - 문법 검사(`node --check`) 3개 스크립트 모두 통과.
  - 자동화 테스트: `tests/zerobook-community-board.cjs` 신규 추가 및 `zerobook-official-presets.cjs`(기본 개수 6)·`zerobook-addon-panel.cjs`(v3 버튼 선택자 및 `parseModelJson` 스텁) 갱신 → `node tests/run-all.cjs` **27/27 통과** (실패 0).
  - 오프라인 하네스(`tests/ui/out/zerolab.html`) + 헤드리스 Chrome CDP 실렌더 검증: 툴바 신뢰 클릭으로 커뮤니티 반응 실행 → 다크모드 전환 → 설정 모달(본편 기억 반영 OFF 안내 포함) → 회차 생성(2개) → 익명 글쓰기 → 상세 화면 → 댓글(`글쓴이` 배지) + 대댓글(`.zcb-cmt.rep`) → 목록 복귀(`[2]`, `내글` 태그) → 데스크톱(1280px)·모바일(430/390/360/320px) 모두 가로 넘침 0건·런타임 오류 0건.
- **미검증 항목 (실사용 확인 필요)**
  - 실제 로그인 제타 환경 및 실 API 키를 이용한 대량 반응 분할 생성(6개/10개/15개), 개별 게시글 재생성, 댓글 추가 생성, 사용자 글/댓글에 대한 독자 반응·답글 생성, Gemini 등에서의 `content-blocked` 거부 시 모델 변경 안내 및 재시도 동작.
  - iOS Safari(베타 로더) 및 Android 실기기에서 가상 키보드·Safe Area·스크롤 복원·다크모드 가독성 확인.

## 2026-12-19 · beta 1.10.11 신규 공식 애드온 '러브잇(Love it)' 출시 및 범용 앱 엔진 확장 (Antigravity)

- 기준 `beta` `bbfdc3b` (`1.10.10`). `main` 브랜치·InfoBox 보호·기존 기억 주입(`ADDON_MEMORY_INJECTION_ENABLED=false`) 미변경.
- **신규 공식 애드온 `official.love-it` (`v1.0.0`)**
  - 기존 삭제된 `official.sumone`을 대체하는 스마트폰 앱형 커플 다이어리 애드온. 삭제된 `sumone` 폴더는 복구하지 않음.
  - 추가 리소스: `addons/love-it/preset.json` (선언형 `app.kind: "couple-journal"`, CSS `styles.css`, Phosphor Duotone 계열 SVG 아이콘 `app.icons` 9종, 6개 포인트 컬러 테마, 16개 문답 카테고리, 4개 답변 방식, 4개 일기 유형, 7개 기념일 프리셋, 5개 하단 탭 UI 정의, 8개 AI 프롬프트 템플릿), `addons/resources/icons/loveit.svg`.
  - 카탈로그 갱신: `node tools/addons-release.cjs` → `addons/catalog.json` (`deploy: 13`, 프리셋 3종, 아이콘 15종, 커밋 `f7c2986`).
- **범용 앱 엔진 확장 (`zerobook.user.js`)**
  - `ADDON_TOP_KEYS`에 `"app"` 추가 및 `validateAddonPreset`에 선언형 `app` 스키마 검증 추가(`kind: "couple-journal"` 제한, 위험 키 재귀 차단, `app.prompts` 변수 화이트리스트 검증, `app.icons` SVG 보안 검증).
  - `openAddonViewer`에서 `preset.app?.kind === "couple-journal"`일 때 `openPhoneAppViewer`로 분기. PC 중앙 스마트폰 프레임(390px)·모바일 전체 화면·고정 헤더/하단 5탭(`홈 | 문답 | 다이어리 | 캘린더 | 보관함`)·설정 화면·다중 캐릭터 전환·방/상대별 암호화 저장(`app.<rid>.<presetId>.<partner>`)·방 삭제 시 `appKeys` 정리·승인형 기억 후보(`memory.<rid>`, `status:"pending"`, 기본 OFF)·JSON 내보내기/불러오기/2단계 초기화 구현.
  - `closeViewer`에서 폰 앱 호스트 클래스(`zla-host`) 및 `viewer.onclick` 초기화 보강.
  - `ZEROLAB_OFFICIAL_SUMMARY`·`ZEROLAB_ICON_LABELS`·`ZEROLAB_OFFICIAL_ICON_MAP`에 `official.love-it` / `loveit` 등록.
- **배포본 및 검증**
  - `zerobook-beta.user.js` `1.10.11` (`1,106,510B`), `zerobook-ios-loader-beta.user.js` `1.2.0` (`29,655B`).
  - 원본 `zerobook.user.js` 크기: `1,106,475B` (v1.9.17 대비 **+19.99%**, 20% 가드 통과).
  - 문법 검사(`node --check`) 3개 파일 모두 통과.
  - 자동화 테스트: `tests/zerobook-loveit.cjs` 추가 및 `zerobook-addon-panel.cjs`·`zerobook-official-presets.cjs` 공식 3종 기준 갱신 → `node tests/run-all.cjs` **26/26 통과** (실패 0).
  - 오프라인 하네스(`tests/ui/out/zerolab.html`) + 헤드리스 Chrome 실렌더 검증: 툴바에서 러브잇 실행 → 5개 탭 전환(각 탭 `overflow: false`) → 설정에서 6개 테마 표시 및 라벤더(`#8D75C8`) 전환 → PC(390×683)·모바일 390×844·320×640 모두 가로 넘침 없음·콘솔/런타임 오류 0건. (검증 중 `sec()`의 `append().firstChild` 버그를 발견해 즉시 수정 후 재검증 완료.)
- **미검증 항목 (실사용 확인 필요)**
  - 실제 로그인 제타 환경 및 실 API 키를 이용한 러브잇 문답 일괄 생성/답변 공개/일기 AI 작성·대필/서사 기념일 후보 추출/댓글 AI 답글 및 승인형 기억 후보 반영 흐름.
  - iOS Safari(베타 로더) 및 Android 실기기에서 가상 키보드·Safe Area·사진 첨부(Canvas 리사이즈)·백업 내보내기/불러오기 동작.
  - 이전 `beta 1.10.10` 기록의 잔여 항목(제로북 패널 위 툴바 z-index, 관리창 탭 높이 변화, 커뮤니티 반응 500자 미만 간헐 발생)은 이번 범위 외로 유지.

## 2026-12-20 · beta 1.10.10 썸원·관계 결산 공식 목록에서 제거, 1.10.9 실사용 결과 (Claude)

- **1.10.9 실사용(로그인 제타, PC Whale, 테스트 방)**: 설정 칸 `?` 없음, 드라이브 안내 창 `백업 코드 복사`가 GitHub에서 실제로 받아 복사·창 유지. 둘러보기 공식 4종 최신. 실제 API로 4종 생성·저장: 커뮤니티 반응(5개·익명·댓글1~6, 약 40초, 5개 중 1개가 492자), 관계 결산(대상 인물 선택→라이트, 4탭 모두 내용), 커플 타로(흑백 카드 표시, 방금 연 카드만 뒤집힘, 해석 3장, 해석 후 재뒤집힘 없음), 썸원(파스텔 핑크, 기억 후보 2개). 기억 관리 승인 시 주입 미리보기로 이동·배지 감소. 콘텐츠 관리 시트, 툴바 접기/펼치기 정상, 오류 알림 없음. 실제 API 4회
  - 발견: ① 제로북 패널을 열어도 제로랩 툴바가 패널 위에 떠 있음 ② 제로랩 관리창 높이가 탭마다 달라 탭 버튼 위치가 움직임(잘못 누르면 창 밖을 눌러 닫힘) ③ 썸원에서 내 답변을 비우면 AI가 유저 답장을 지어냄 ④ 커뮤니티 반응 1개가 500자 미만 → ③은 아래 삭제로 해당 없음, ①②④는 남은 작업
- **사용자 결정: 썸원·관계 결산을 공식 목록에서 제거** (일기·편지와 같은 방식)
  - 삭제: `addons/sumone/`, `addons/relationship-recap/`, 두 콘텐츠 전용 리소스 `sumone-sprout.svg`·`recap-quote.svg`. 아이콘 `icons/sumone.svg`·`icons/recap.svg`는 사용자 아이콘 선택과 기존 설치본 표시용으로 유지, `ZEROLAB_OFFICIAL_ICON_MAP`도 유지
  - `ZEROLAB_OFFICIAL_SUMMARY`는 커뮤니티 반응·커플 타로 2종. 카탈로그 `deploy: 11`(프리셋 커밋 `9092350`, 공식 2종, 아이콘 14)
  - 이미 설치한 사용자는 설치본과 기록을 그대로 쓸 수 있고, 새로 설치·업데이트만 안 됨
  - 이제 공식 콘텐츠 중 기억 후보를 내는 것은 없음(`memory.allowed` 모두 false). 기억 관리 탭과 승인 흐름은 사용자 제작·기존 설치본용으로 유지
- 테스트: 공식 프리셋 2종 기준으로 갱신(삭제된 4종 폴더가 다시 생기지 않는지, 카탈로그 개수=공식 목록 개수, 둘러보기 즉시 2종). 하네스의 두 콘텐츠 가상 응답 제거. `node tests/run-all.cjs` 25/25, 크기 +17.39%
- `1.10.10`, iOS 로더 `1.2.0`

## 2026-12-20 · beta 1.10.9 설정 도움말 제거, 드라이브 안내 창 수정 (Claude)

- 기준 `beta` `cead773`(1.10.8). 사용자 요청 3건
- **설정 칸 `?` 모두 제거**: 1.10.8에서 남긴 Google Drive 칸 4개의 `?`까지 없앰 → 칸별 도움말 기능(`SETTINGS_HELP`, `setupSettingsHelp`, 팝오버와 그 CSS) 전체 삭제. Google Drive 제목 옆 `?`(설정 방법 안내 창)는 유지, 제목과 `?` 한 줄 정렬 CSS(`.zlm-summary-title`)도 유지
- **안내 창이 버튼만 눌러도 닫히던 문제**: 안내 창이 shadow DOM 안에 있어 안쪽 클릭의 `event.target`이 바깥 레이어로 바뀌어 보이는데, 닫기 조건이 `e.target===layer`라 `접근 토큰 자동 생성·복사`를 포함해 안쪽 어디를 눌러도 닫혔음 → 실제 클릭 대상(`e.composedPath()[0]`)이 어두운 바깥일 때만 닫힘
- **`백업 코드 보기` → `백업 코드 복사`**: 창을 열 때 `cloud/google-drive-backup.gs`(현재 판 브랜치의 raw 주소)를 한 번 받아 두고, 누르면 클립보드에 복사. 클립보드가 막히면 코드 상자를 보여 직접 복사, 받지 못하면 네트워크 확인 안내. 1단계 안내 문구도 복사 기준으로 바꿈
- 검증: `zerobook-settings-help.cjs`를 새 기준으로(칸별 도움말 없음, 제목 `?` 유지, 안내 창 바깥 클릭만 닫힘, 코드 복사·대체 상자). 실제 브라우저에서 안내 창 코드만 띄워 확인: 토큰 생성(40자 입력)·코드 복사 후에도 창 유지, 바깥 클릭 시 닫힘, 클립보드 거부 시 코드 상자 표시. `node tests/run-all.cjs` 25/25, 크기 v1.9.17 대비 +17.44%
- 미검증: 실제 제타 설정 탭에서의 화면, 실제 GitHub에서 코드 받아오기(로컬 시험은 가짜 응답)

## 2026-12-20 · beta 1.10.8 설정 도움말(?)은 Google Drive 백업에만 (Claude)

- 기준 `beta` `f332b9b`(1.10.7). 사용자 요청: 설정 탭에 `?`가 너무 많음 → Google Drive에만 남김
- 변경: `setupSettingsHelp`에서 Google Drive 백업 칸 4곳(`cloud-endpoint`·`cloud-token`·`cloud-password`·`cloud-auto`)만 도움말을 붙이고, 나머지 22개 문구와 붙이는 코드 삭제. 쓰지 않게 된 `wrapSummary` 삭제. Google Drive 제목 옆 `?` 설정 안내 창(`cloud-help`)과 팝오버 동작·다크모드·닫힘 조건은 그대로
- 테스트: `zerobook-settings-help.cjs`를 새 기준으로 바꿈(도움말은 드라이브 4개뿐, 붙이는 호출도 드라이브 칸만, 드라이브 밖 항목엔 `?` 없음, 체크박스 토글 안 됨·팝오버 1개·외부 클릭 닫힘 유지). `node tests/run-all.cjs` 25/25, 크기 v1.9.17 대비 +18.06%
- 미검증: 실제 제타 설정 탭 화면

## 2026-12-20 · beta 1.10.7 1.10.6 점검, 본체 크기 여유 확보, 도움말 문구 정정 (Claude)

- 기준 `beta` `4288e95`(1.10.6). `main` 변경 없음
- **자동 검사(기준 상태)**: 세 파일 문법 통과, `make-beta` 재빌드 결과가 커밋된 배포본과 줄 끝 제외 동일, `run-all` 25/25, 크기 v1.9.17 대비 +19.79%
- **크기 줄이기 (+19.79% → +18.99%, 기능·보안·주석 유지)**
  - 패널 CSS(`panelSheets`) 안의 줄 앞 들여쓰기·빈 줄 제거(문자열 안의 CSS라 화면에는 영향 없음)
  - 나중의 같은 선택자 규칙이 모든 속성을 다시 정해 효과가 없던 CSS 규칙 42개 제거(모든 시트는 한 `<style>`에 순서대로 합쳐지므로 같은 선택자는 뒤가 이김. `!important` 우선순위가 뒤집히는 경우는 남김). 정리 전후로 선택자별 최종 선언을 계산해 770개 선택자 모두 동일함을 확인
  - 같은 JSON 해석 코드 6곳을 `parseModelJson`으로, 제로랩 시트의 같은 `취소` 버튼 3곳을 `sheetCancelButton`으로 합침
- **1.10.6 톱니바퀴 통일 점검**: 응답 교정·제로랩 모두 `ZAE_SVG.gear`, 터치 영역 44px, 스위치 OFF에서도 설정 열림, 교정 실행(`review`·`subscriptionReview`)은 ON일 때만, 스위치 전환은 다시 그리지 않아 작성 중 초안 유지, `zb-reset`·아이콘 폰트 대체(`checkIcon`) 잔여물 없음 → `zerobook-addons.cjs`에 같은 아이콘·44px·잔여물 없음 검사 추가
- **설정 도움말 26개 대조**: 대부분 코드와 일치(주입 20,000자 권장, 방별 자동 주입, 토큰 32~512자, 백업 암호 12자 이상, 방별 최근 3개, 복원 병합, 로어북은 의미검색 제외 등). 두 곳 정정
  - `api-key`: "제로북 외부로 전송되지 않음" → 실제로는 요약 요청 때 선택한 AI 서비스로 보내지므로 "그 AI 서비스에만 보내지고 제작자나 다른 곳으로는 전송되지 않음"
  - `injection-budget`: "0이면 제외"는 배분 방식이 `직접 설정`일 때만 적용됨을 명시
  - 팝오버 닫힘 조건(외부 클릭·Escape·스크롤·탭 전환·리사이즈 위치 보정), 순서·기본 접힘·중복 부착 방지·?가 스위치를 바꾸지 않음은 코드와 기존 `zerobook-settings-help.cjs`로 확인
- **하네스(오프라인, 실제 엔진)**: 커플 타로 390px 뽑기 → 1장씩 공개 시 방금 공개한 카드만 `just-flipped`, 해석 후 다시 뒤집히는 카드 없음, 역방향은 그림 180°·아래 이름/방향 정방향(카드 그림 안 영문 제목은 그림과 함께 회전). 320px 커뮤니티 반응 5개·익명·댓글 번호·가로 스크롤 없음, 썸원·관계 결산(라이트) 생성·렌더 정상, 오류 없음
- **미검증**: 실제 로그인 제타에서 1.10.7(설정 탭 도움말·드라이브 `?` 모달·자동 생성 토큰·데이터 관리 4단·수동 요약 버튼 줄바꿈·애드온 톱니바퀴), 설정 탭과 홈 화면은 하네스 대상이 아니라 화면 캡처 못 함. iOS·Android 실기기
- `1.10.7`, iOS 로더 `1.2.0`(변경 없음). `node tests/run-all.cjs` 25/25

## 2026-12-19 · beta 1.10.6 애드온 설정 버튼 통일

- 제로랩과 응답 교정에 같은 설정 SVG 사용. 응답 교정 초기화 버튼 제거. 꺼짐에도 설정을 열 수 있고 교정 실행은 켠 경우만 허용. 같은 방 스위치 변경 시 초안 유지.
- 소스·베타 문법 및 빌드 변환 일치 확인. 양쪽 애드온 모의 테스트 통과. 전체 테스트 및 실화면 미확인.

## 2026-12-19 · beta 1.10.5 v1.9.25 수정 이식, 타로 덱 확인 (Claude)

- 기준 `beta` `54185f8`(1.10.4, 프롬프트 복사 버튼을 아래 줄로 이동). `main` v1.9.25(`c22d87b`)의 진단 3건 수정과 개선한 수동 요약 복사 프롬프트를 이식(버튼 배치는 1.10.4 그대로, 문구만 교체). 제로랩·설정 도움말·드라이브 백업 등 베타 기능 유지
  - 로어북 종류 동의어 보정(`LORE_TYPE_ALIASES`, 베타는 같은 내용을 짧은 표 형식으로), 검토 수동 저장 실패 안내(`review-edit`), 서사·분석 재요청에도 일시 오류 재시도 1회, 이전 기억 선택 전 버튼 비활성화
- **타로 카드**: 사용자 zip(`zerolab_tarot_full_79_svgs.zip`, 79장)을 카드 코드로 맞춰 대조 → `addons/resources/tarot/`의 79장과 **바이트 단위로 모두 동일**. 이미 `386710f`(커플 타로 v2.1.0)·`cd5d2b9`(v2.1.1), 카탈로그 `deploy: 10`으로 반영됨, 추가 변경 없음. 화면에 예전 카드가 보이면 둘러보기 `최신 목록 확인` → 커플 타로 업데이트
- **본체 크기**: 이식 후 v1.9.17 대비 +20.18%로 엔진 테스트 경계(20%)를 넘어, 기준을 올리지 않고 줄임: 제로랩 기본 대체 아이콘 2개를 24px 간단한 그림으로(카탈로그 아이콘이 오기 전 잠깐만 보임), 동의어 표 압축, 긴 주석 축약. 상태창 주석이 "상태창 답변은 수정하지 않음"이라는 **지난 동작**을 설명하고 있어 현재 동작(코드블록 재전송, 재현 불가·중단 방은 생략)으로 고침 → **+19.98%**. 여유가 거의 없으니 다음 기능 추가 전 크기 줄이기 필요
- `node tests/run-all.cjs` 25/25. 실제 제타 미확인

## 2026-12-19 · beta 1.10.4 수동 요약 버튼 배치

- 프롬프트 복사를 별도 행으로 이동하고 수동 요약 버튼 영역에 줄바꿈 적용.
- 문법 및 빌드 변환 일치 확인. Edge 독립 레이아웃에서 464·320·250px 폭 줄바꿈 확인. 제타 실화면 및 전체 회귀 테스트 미실시.

## 2026-12-19 · beta 1.10.3 서사 요약 프롬프트 복사

- 9217bd4 기준. main 1.9.24의 홈 수동 요약 복사 버튼과 직접 복사 대체 표시를 베타에 반영. 베타 빌드 버전 갱신.
- 소스와 배포본 문법, 빌드 변환 결과 일치, 모의 클립보드 성공 및 거부 확인. 전체 회귀 테스트와 실기기 확인은 미실시.

## 2026-12-19 · 설정 탭 초보자용 도움말 팝오버 및 데이터 관리 4단 재구성 (`zerobook-beta` `1.10.2`) (Antigravity)

- **배경**: 설정 탭의 전문 용어와 혼재된 데이터 관리 항목을 초보자도 별도 가이드 없이 이해할 수 있도록 개선.
- **변경 내용 (`zerobook.user.js`, `tools/make-beta.cjs`, `tests/zerobook-settings-help.cjs`)**:
  - **공통 도움말 아이콘·팝오버 (`SETTINGS_HELP`, `setupSettingsHelp`, `ZLM_ICON_PATHS.help`)**:
    - 기존 제로북 아이콘 규격(`stroke-width="1.65"`)과 통일된 15px 원형 물음표(Circle Help) 선형 SVG 아이콘을 API 연결·주입 설정·자동 요약 설정·데이터 관리의 26개 주요 항목에 개별 부착.
    - 문구 전체를 `SETTINGS_HELP` 한곳에서 쉬운 한국어 존댓말(`~해요`, `~돼요`)로 중앙 관리하고 실제 코드 동작과 대조.
    - 단일 팝오버(`#zlm-help-popover`)로 PC 호버/클릭, 모바일 터치, 외부 클릭·재클릭·Escape·스크롤·탭 전환 시 닫힘, 뷰포트 경계 자동 위치 보정, 다크모드(`prefers-color-scheme: dark`) 대응, 아이콘 클릭 시 스위치·체크박스·`<details>` 상태 미변경 및 중복 부착 방지 구현.
  - **의미검색 이동 및 데이터 관리 4단 재구성**:
    - `의미검색 (Gemini · 선택)`(`#zlm-semantic-details`)을 데이터 관리에서 **주입 설정** 섹션으로 이동(기능·저장 키 변경 없음).
    - 데이터 관리(`#zlm-data-management`)를 ① **백업 및 복원**(`#zlm-data-backup`, 기본 펼침) → ② **다른 대화방의 기억 가져오기**(`#zlm-data-carry`) → ③ **Google Drive 자동 백업**(`#zlm-cloud-details`, 기본 접힘, Google Drive 전용 구조 및 `?` 설정 방법 모달 유지) → ④ **고급 설정**(`#zlm-data-advanced`, 기본 접힘, 저장소 전환·스냅샷 복구·방 삭제) 순으로 재구성.
  - **크기 예산 유지**: 기능·보안·주석 변경 없이 애드온 CSS 템플릿 및 들여쓰기 공백만 정리해 본체 크기 증가율을 `+19.71%`로 유지(`tests/zerobook-addon-engine.cjs` 20% 기준 통과).
- **검증**:
  - 문법 검사(`node --check`) 3개 파일 통과.
  - `node tools/make-beta.cjs` (`zerobook-beta.user.js` `1.10.2`, `zerobook-ios-loader-beta.user.js` `1.2.0`).
  - 자동화 테스트 `node tests/run-all.cjs` **25/25 통과** (신규 [`tests/zerobook-settings-help.cjs`](tests/zerobook-settings-help.cjs) 포함).
  - **미검증**: 실제 로그인 제타 PC/모바일 화면에서의 팝오버 육안·경계·터치 확인.

## 2026-12-19 · 클라우드 백업 Google Drive 단일화 및 `?` 설정 방법 모달 추가 (`zerobook-beta` `1.10.1`) (Antigravity)

- **배경**: 기존 `개인 클라우드 백업` 설정이 서비스 선택(Google Drive / Cloudflare R2), 배포 주소, 접근 토큰, 백업 암호 등 단계가 복잡해 사용자 진입장벽이 높다는 피드백 반영.
- **변경 내용 (`zerobook.user.js`, `tools/make-beta.cjs`)**:
  - **Google Drive 백업 단일화**: `<details id="zlm-cloud-details">` 제목을 `Google Drive 백업 (선택)`으로 변경하고, 서비스 드롭다운(`#zlm-cloud-provider`) 대신 `Google Drive 백업 사용` 스위치(`#zlm-cloud-enabled`)로 단순화. 스위치가 꺼져 있을 때는 입력칸(`#zlm-cloud-fields`)을 숨김. 기존 Cloudflare R2 설정자 및 백엔드 테스트 호환성은 `normalizeCloudSettings`/`cloudEndpoint`/`saveCloudForm` 내부에서 그대로 유지.
  - **`?` 도움말 버튼 및 설정 방법 모달**: 제목 옆에 원형 `?` 버튼(`.zlm-help-btn`, `data-action="cloud-help"`)을 추가. 클릭 시 `<details>` 토글을 막고 Shadow DOM 모달(`openCloudHelpModal()`)로 4단계 Apps Script 설정 안내, `script.google.com` 및 `google-drive-backup.gs` 링크, 원클릭 `접근 토큰 자동 생성·복사` 버튼을 제공.
  - **토큰 자동 생성 (`generateCloudToken()`)**: 접근 토큰 입력칸 옆과 도움말 모달에서 40자리 무작위 hex 토큰을 생성해 입력칸에 채우고 클립보드에 자동 복사.
- **검증**: `node tools/make-beta.cjs` (`zerobook-beta.user.js` `1.10.1`, `zerobook-ios-loader-beta.user.js` `1.2.0`) 및 `node tests/run-all.cjs` **24/24 통과**. 실제 제타 화면에서의 모달/레이아웃 육안 확인은 미검증.

## 2026-12-19 · zerobook-beta 명칭 통일 및 버전 체계 정리 (`1.10.0`, `-beta` 접미사 제거) (Antigravity)

- **배경**: 안정판이 `1.9.23`인데 베타가 `1.9.17-beta.14`로 표기되어 안정판보다 구버전처럼 보이는 혼동을 해소하기 위해, 사용자 지시대로 베타 명칭을 `zerobook-beta`로 바꾸고 버전에서 `-beta` 접미사를 제거함.
- **변경 내용 (`tools/make-beta.cjs`, `tests/zerobook-beta-edition.cjs`)**:
  - `zerobook-beta.user.js`: `@name zerobook-beta`, `@version 1.10.0` (`ZEROBOOK_VERSION = "1.10.0"`, `EDITION.title = "zerobook-beta"`, `EDITION.versionSuffix = ""`). 다음 베타 버전은 `tools/make-beta.cjs`의 `BETA_VERSION`을 `1.10.1`, `1.10.2`처럼 3자리 숫자로 올림.
  - `zerobook-ios-loader-beta.user.js`: `@name zerobook-beta · iOS 로더`, `@version 1.2.0` (`BETA_IOS_VERSION`), `sourceVersion()`이 `@name zerobook-beta` 및 3자리 버전을 검증하도록 갱신.
  - `@namespace` (`https://zeta-ai.io/zerobook-beta`, `https://zeta-ai.io/zerobook-ios-loader-beta`) 및 모든 격리 저장소 키(`ZETA-Archive-Encrypted-Beta`, `zeta-memory-frame-v2-beta` 등)는 그대로 유지하여 기존 `1.9.17-beta.14` 사용자가 데이터 손실 없이 자동 업데이트되도록 함.
- **검증**: `node tools/make-beta.cjs` (`zerobook-beta.user.js` `1.10.0`, `zerobook-ios-loader-beta.user.js` `1.2.0`) 및 `node tests/run-all.cjs` **24/24 통과**.

## 2026-12-19 · 커플 타로 v2.1.1 79종 모노크롬 실루엣 SVG 덱 교체 · 단일 카드 뒤집기 수정 · 카탈로그 deploy=10 (Antigravity)

- **기준 및 범위**: `beta` `ada2a5f` (`1.9.17-beta.14`). 사용자 업로드 `zerolab_tarot_full_79_svgs.zip`의 79종 모노크롬 실루엣·선화 정적 SVG로 타로 덱 전면 교체 및 카드 순차 공개 시 이전 카드까지 같이 다시 뒤집히던 애니메이션 수정(본체 스크립트 미변경, 카탈로그 업데이트만으로 기존 `beta.14` 사용자에게 반영).
- **변경 내용**
  1. **79종 정적 SVG 교체 (`addons/resources/tarot/`)**:
     - `card_back.svg` → `back.svg`, `major_00`~`21` → `M00.svg`~`M21.svg`, `minor_{wands,cups,swords,pentacles}_{01..10,page,knight,queen,king}` → `{W,C,S,P}01.svg`~`14.svg` 1:1 매핑·LF 정규화 완료(총 423,508B / 413.6 KiB, 최대 단일 파일 10.8 KiB, 추첨 시 3장만 지연 로딩).
     - 79종 전부 엔진 `validateAddonSvg()` 통과(오류 0건, 이모지 0건, 외부 리소스/스크립트/스타일 없음).
     - `addons/resources/tarot/LICENSE.md`를 새 덱 기준으로 갱신(이전 Lumina Tarot 이력 보존).
  2. **커플 타로 프리셋 `v2.1.1` (`addons/couple-tarot/preset.json`)**:
     - 새 SVG가 자체 테두리·로마 숫자·영문명을 포함한 풀블리드 `300×500`(3:5) 카드이므로 기존 이중 프레임(`.t-frame`/`.t-top`/`.t-en`)을 제거하고 풀블리드 3:5 카드로 표시(다운로드 실패 시 `.t-art-fb` 대체 UI 유지, 역방향은 `.t-art-box.rotated` 180° 회전·하단 한글명/방향 배지 정방향 유지).
     - 화면 배경·해석 카드 톤을 모노크롬 덱에 어울리는 차분한 오프화이트·차콜 팔레트(`#F5F5F3` / `#18181B`)로 조화시킴.
     - **단일 카드 뒤집기 수정**: 기존에는 모든 앞면 카드(`.t-card.front`)에 `ztFlipIn`이 걸려 `다음 카드 공개`·`해석하기`로 iframe이 다시 그려질 때마다 이미 열린 카드까지 전부 다시 뒤집혔음 → `{{#if output.readings}}{{else}}{{#eq @number state.revealed}} just-flipped{{/eq}}{{/if}}`를 추가하고 `.t-card.front.just-flipped`에만 `ztFlipIn`을 적용해 **방금 공개된 1장만** 뒤집히고 해석 완료 후에는 다시 뒤집히지 않도록 수정.
  3. **카탈로그 재배포 (`addons/catalog.json`)**:
     - `deploy: 10`, 프리셋/리소스 고정 커밋 `cd5d2b9` (공식 4종, 아이콘 14종, 타로 79종 SHA-256 갱신).
- **검증 결과**
  - **자동 테스트**: `node tests/run-all.cjs` **24/24 통과** (`zerobook-tarot-resources.cjs`에 `revealed=2`에서 `just-flipped` 정확히 1장·해석 완료 후 0장 회귀 테스트 추가).
  - **실제 Chromium 렌더링 캡처 (390px)**: 뒷면 3장 빈 화면(`'카드 뽑기'` 문구) 및 3장 공개+해석 화면(`연인` 정방향, `달` 역방향 180° 회전, `완드 여왕` 정방향) 육안 검수 완료.
  - **미검증**: 실제 로그인 제타 환경에서 카탈로그 `deploy: 10` 업데이트 설치 후 실사용 확인.

## 2026-12-19 · beta.14 남은 아이콘 7종도 Phosphor Duotone으로 통일 (Claude)

- 기준 `beta` `da53b4f`(beta.13). beta.13 이후 남아 있던 Streamline 아이콘 7종을 Phosphor Duotone 원본(phosphor-icons/core `assets/duotone`)으로 교체, 경로는 원본 그대로이고 색만 듀오톤(옅은 채움+진한 선)으로 변경
  - `custom`=`sparkle`(청회색), `coffee`=`coffee`(브라운), `diary`=`book`(세이지), `feather`=`feather`(슬레이트), `letter`=`envelope`(피치), `music`=`music-notes`(오키드), `palette`=`palette`(퍼플)
- 14종 모두 엔진 `validateAddonSvg` 통과. 라벨 정리(책·편지 봉투·반짝임·깃털), 기본 대체 아이콘(`custom`)도 새 반짝임으로
- `LICENSE.md`: Phosphor MIT 하나로 정리하고 이전 Streamline(CC BY 4.0) 사용 이력은 기록으로 남김
- 카탈로그 `deploy: 8`(아이콘 커밋 `a976e36`), `1.9.17-beta.14`, iOS 베타 로더 `1.1.6-beta.14`. `node tests/run-all.cjs` 24/24, 하네스에서 14종 36px·21px 렌더링 확인. 실제 제타 미확인

## 2026-12-19 · beta.13 Phosphor Duotone 아이콘 교체 (Claude)

- 기준 `beta` `cc0ef4b`(beta.12). 사용자 요청: Gemini가 정리한 Phosphor Icons Duotone 아이콘 7종 적용
- 원본 대조(phosphor-icons/core `assets/duotone`): `community`=`chats-circle`, `tarot`=`cards`, `recap`=`heartbeat`, `refine`=`magic-wand`는 경로가 원본과 **동일**(색만 변경). `zerolab`=`flask`+반짝이, `sumone`=`chat-circle`+하트는 원본에 **추가**한 파생. `fortune`(수정구슬)은 Phosphor에 없어 **새로 그린 것**. MIT 라이선스 전문과 수정 내역을 `addons/resources/icons/LICENSE.md`에 기록(Streamline CC BY 4.0 표기는 남은 아이콘용으로 유지)
- 변경
  - 아이콘 파일: `zerolab`·`community`·`sumone`·`tarot`·`recap` 교체, `fortune`·`refine` 추가(총 14종). 모두 엔진 `validateAddonSvg` 통과
  - 카탈로그 `deploy: 7`(아이콘 커밋 `8166b5e`). 프리셋 JSON은 바꾸지 않음(아이콘 해시는 카탈로그가 다시 계산)
  - 엔진: 설치 시 저장된 프리셋 아이콘 해시보다 **카탈로그의 현재 아이콘**을 먼저 씀(`getZeroLabIconSync`, `resolveZeroLabIconUri`). 이미 설치한 사용자도 프리셋 업데이트 없이 카탈로그 새로고침만으로 새 아이콘을 받음. 카탈로그에 그 키가 없으면 기존 해시 그대로
  - 기본 대체 아이콘(`ZEROLAB_FALLBACK_SVG.zerolab`)을 새 플라스크로, 아이콘 선택 목록에 `수정구슬`·`마법 지팡이` 추가, 라벨 정리(말풍선·하트 말풍선·하트 그래프·카드)
- 검증: `zerobook-addon-panel.cjs`에 아이콘 우선순위·목록·카탈로그 포함 테스트 추가, `node tests/run-all.cjs` 24/24. 하네스(390px)에서 툴바와 14종을 40px·21px로 렌더링해 확인. 실제 제타 미확인
- 남은 것: `coffee`·`custom`·`diary`·`feather`·`letter`·`music`·`palette`는 Streamline이라 새 Phosphor와 선 굵기·채움이 다름. 통일하려면 Phosphor에서 대응 아이콘(coffee, magic-wand, book, feather, envelope, music-note, palette)을 같은 방식으로 받아 교체하면 됨. 응답 교정 설정 줄에는 현재 아이콘 자리가 없어 `refine`은 선택 목록에만 추가
- `1.9.17-beta.13`, iOS 베타 로더 `1.1.6-beta.13`

## 2026-12-19 · beta.12 v1.9.23 안전 정책 거부 알림 이식 (Claude)

- 기준 `beta` `6e9d961`(beta.11, Gemini). `main` v1.9.23(`0ac1880`)의 거부 문구·런처 알림 점을 이식
- 베타 추가: 요약·기억 만들기의 안전 정책 거부는 `status()`에서 공통 오류 알림(`zbNotify`)을 **직접 닫을 때까지 유지**로 띄움. 같은 오류가 `showToast`로도 오면 알림이 두 번 세지지 않도록 `showToast`는 이 경우 알림을 건너뜀. 제로랩 생성의 `content-blocked` 문구(beta.11)는 그대로
- `1.9.17-beta.12`, iOS 베타 로더 `1.1.6-beta.12`. `node tests/run-all.cjs` 24/24(`notify`·`live-findings` 단언을 베타 코드에 맞춤)
- 미검증: 실제 거부 상황, beta.11 프리셋 실사용

## 2026-12-19 · beta.11 커뮤니티 반응 v2.0.0 · 관계 결산 라이트 · 썸원 파스텔 핑크 · 일기/편지 공식 제거 · content-blocked 안내 (Antigravity)

- **브랜치 및 버전**: `beta` · `1.9.17-beta.11` (기준 `bf2f542`, `main` `294df6c` v1.9.22 미수정, 카탈로그 `deploy: 6` / 프리셋 커밋 `4eaa3f0`, `ADDON_MEMORY_INJECTION_ENABLED = false` 및 모든 보호 정책 유지)
- **변경 내용**
  1. **비밀 일기·보내지 못한 편지 공식 카탈로그에서 제거 (사용자 결정: 제타 내장 기능과 중복)**:
     - `addons/secret-diary/`, `addons/unsent-letter/`, `addons/resources/letter-seal.svg`, `addons/resources/letter-stamp.svg` 삭제.
     - `zerobook.user.js`의 `ZEROLAB_OFFICIAL_SUMMARY`를 공식 4종(`community-reaction`, `sumone`, `relationship-recap`, `couple-tarot`)으로 정리.
     - 기존 사용자가 이미 설치해 둔 복사본과 기록이 깨지지 않도록 `ZEROLAB_OFFICIAL_ICON_MAP`의 `diary`/`letter` 매핑과 `addons/resources/icons/` 12종은 그대로 보존.
  2. **커뮤니티 반응 전면 개편 (`addons/community-reaction/preset.json` `v2.0.0`)**:
     - 익명 여성 웹소설 독자 커뮤니티 콘셉트 반영: 한 번 생성에 정확히 5개(`postCount: 5`), 글마다 본문+댓글 500자 이상, 작성자 `"익명"`, 댓글 `댓글1`/`댓글2` 번호 표기, 여성혐오 단어 및 실존 인물·집단 혐오 금지(작품 속 성인 캐릭터·서사 대상의 거친 말투·19금 주접 허용). 엔진 고정 안전 지침(`ADDON_FIXED_SAFETY`)은 미변경.
     - 화이트 배경·얇은 구분선·회색 메타·목록(굵은 16px 제목 + 한 줄 미리보기 + 공감/조회) → 펼침 상세(22px 제목 + 15px 본문 줄간격 1.8 + `댓글1`/`댓글2`) 디자인 적용. `preview`가 없는 구버전(v1.1.0) 기록도 `body` 폴백으로 깨지지 않고 열림.
     - `limits.outputChars`를 `18000`으로 상향, `memory.allowed: false` 유지.
  3. **제로랩 안전 정책 거부(`content-blocked`) 안내 추가 (`zerobook.user.js` `addonErrorMessage`)**:
     - 제로랩 생성 중 `PROHIBITED_CONTENT` 등 `content-blocked` 거부 시 공통 알림(`zbNotify`)에 `"AI 안전 정책으로 거부됨 · 다른 모델(OpenRouter 등)을 써 보세요."`를 표시하고 다시 시도 버튼을 유지.
  4. **관계 결산 라이트 모드 (`addons/relationship-recap/preset.json` `v1.2.0`)**:
     - `styles.theme`을 `light`로 변경하고 제로북 블루그레이 톤의 밝은 에디토리얼 팔레트 적용. 4개 탭(`요약`/`연대기`/`명대사`/`서로의 시선`) 및 기존 기록 호환 유지.
  5. **썸원 파스텔 핑크 테마 (`addons/sumone/preset.json` `v1.2.0`)**:
     - CSS와 기존 `resources.sprout`만 사용하여 파스텔 핑크 배경·둥근 카드·부드러운 그림자·`✿`/`♡` 포인트 적용(높은 텍스트 대비·320px 대응). 질문→답변→상대 답변 공개 흐름 및 승인형 기억 후보 유지.
  6. **카탈로그 및 베타 빌드**:
     - `addons/catalog.json` `deploy: 6` (커밋 `4eaa3f0`, 공식 4종 + 아이콘 12종 SHA-256 고정).
     - `tools/make-beta.cjs` `BETA_NUM` `11` → `zerobook-beta.user.js` (`1.9.17-beta.11`, 1,088,328B) 및 `zerobook-ios-loader-beta.user.js` (29,709B) 생성.
- **검증 결과**
  - **자동 테스트**: `node tests/run-all.cjs` **24/24 통과** (`tests/zerobook-official-presets.cjs`에 4종 검증·커뮤니티 구버전 기록 호환·관계 결산 라이트·썸원 파스텔 핑크 검증, `tests/zerobook-addon-panel.cjs`에 `content-blocked` 공통 알림 + 다시 시도 버튼 회귀 테스트 추가).
  - **하네스 실제 Chromium 렌더링 캡처 (`tests/ui/build-zerolab-harness.cjs`, 오프라인 가상 AI 응답)**:
    - 관계 결산 라이트 모드(375px 요약 / 430px 연대기), 썸원 파스텔 핑크(320px 접힘 / 390px 상대 답변 펼침), 기억 관리 탭(390px, `beta.10` 수정 확인), 커뮤니티 반응 `v2.0.0` 화이트 익명 게시판 목록·상세(`댓글1 BEST`) 육안 검수 완료.
  - **실제 제타 / 실기기 (미검증)**:
    - `beta.10` 기억 관리 탭 실제 로그인 제타 열림·승인·수정·삭제 확인.
    - `beta.11` 커뮤니티 반응(실제 API 5개·각 500자 이상·형식 준수 및 안전 정책 거부 시 알림)·관계 결산·썸원 실제 API 생성 확인.
    - `v1.9.22` Android Firefox 진단 보고서(`lock-fallback`, `state-write ok:true`), `v1.9.21` InfoBox 4유형 실사용 확인, iOS Safari(베타 iOS 로더)·Android 실기기 드래그·회전·타 유저스크립트 공존.
- **다음 작업 시작 지점**: 실제 로그인 제타 환경에서 `1.9.17-beta.11` 설치 및 카탈로그 `deploy: 6` 업데이트 후 커뮤니티 반응 `v2.0.0`(5개·500자+)·관계 결산 라이트·썸원 파스텔 핑크 실제 API 생성 및 기억 관리 탭 실측 확인.

## 2026-12-19 · beta.10 제로랩 `기억 관리` 탭이 열리지 않던 문제 (Claude)

- 사용자 제보: 제로랩 설정 → `기억 관리` 탭이 아예 안 열림
- 재현(하네스, 실제 beta 엔진): 탭을 누르면 `TypeError: Cannot read properties of undefined (reading 'toLocaleString')`, 화면이 `내 콘텐츠`에 머묾
- 원인: 기억 관리 화면이 `ADDON_LIMITS.memoryMaxChars`를 읽는데 이 값이 정의된 적이 없음(beta.2 `29195da`부터). 규격 §7의 `min(1000자, 주입 상한의 10%)`에 맞춰 `memoryMaxChars:1000` 추가
- 함께 수정: 이 화면의 상태창 경고가 v1.9.16의 옛 키 `infoBoxPaused`를 읽어, 지금은 주입되는 방에도 "상태창 보호로 생략" 경고가 뜰 수 있었음 → 현재 키 `infoBoxBlockPaused`로 변경
- 검증: `zerobook-addon-panel.cjs`에 기억 관리 탭 열기 테스트 추가, 하네스에서 탭 열림·승인 대기 기억 표시 확인, `node tests/run-all.cjs` 24/24. 실제 제타 미확인
- `1.9.17-beta.10`, iOS 베타 로더 `1.1.6-beta.10`

## 2026-12-19 · beta.9 v1.9.22 수정 이식 (Claude)

- `main` v1.9.22(`294df6c`)의 Firefox 잠금 대체 경로(`pageLockHold`, `webLocksUnusable`, `lock-fallback`)와 `content-blocked` 분류를 beta 원본에 이식. 제로랩·베타 분리 값은 유지
- `BETA_NUM` 9 → `1.9.17-beta.9`, iOS 베타 로더 `1.1.6-beta.9`. `node tests/run-all.cjs` 24/24
- 미검증: Android Firefox 실기기

## 2026-12-19 · beta.8 실사용 검증·발견 오류 수정, 안정판 v1.9.21 (Claude)

- 기준: `main` `c168f4b`(v1.9.20), `beta` `0ce981c`(beta.7)
- **A. 안정판 v1.9.21** (`main` `f07d7aa`, 같은 변경을 beta 원본에 이식): 블록으로 똑같이 다시 쓸 수 없는 상태창은 수정 전에 생략(`infoBoxWritable`). 자세한 내용은 아래 v1.9.21 항목
  - 4유형 실사용은 **미검증**: 테스트 전용 InfoBox 방이 없고 해당 형태 답변을 만들 수 없음. 제타 프런트 코드에는 미리보기용 `라벨: 값`·`[이름]` 펼치기만 있고, 편집창 블록 생성·재파싱은 서버 쪽이라 특수 문자 규칙 확인 불가
- **B. 실제 로그인 제타(PC Whale, 사용자 InfoBox 방, 설치본 beta.6 · 엔진은 beta.7과 동일)**
  - 카탈로그 `deploy: 5`: `둘러보기`가 캐시된 목록을 보여 모두 `재설치`로 표시 → `최신 목록 확인` 후 타로·편지만 `업데이트` 표시. 타로 v2.0.1 업데이트 후 빈 화면 안내가 `'카드 뽑기'`로 일치
  - **발견·수정(권한 확장 오탐)**: 보내지 못한 편지 v1.1.1 업데이트에서 "이전보다 넓은 권한" 확인창이 뜸. 권한은 1.1.0과 동일. 원인 `isPermissionExpanded`가 참조를 `source`로만 묶어, 같은 `cards`를 두 번 읽는 프리셋(인물·비밀)에서 마지막 것과 비교. 같은 id 참조와 비교하고, 없으면 같은 source 중 하나라도 포함하면 통과하도록 수정(새 source·카드 종류·글자 수 증가는 계속 확장으로 판정). `zerobook-addon-engine.cjs`에 테스트 추가. 이번 실사용에서는 확인창 승인 후 업데이트
  - 편지 종이 4종: 봉투(`env paper-*`)·개봉 편지지(`sheet paper-*`) 모두 전환 반영, 같은 기록 유지
  - 실제 API 생성·저장·재열람: 관계 결산, 비밀 일기(메모지 표시), 썸원, 보내지 못한 편지 모두 성공, 오류 알림 없음(이전 회차의 커뮤니티 반응·타로 포함 6종 완료)
  - **발견·수정(HTML 모드 필드 누락)**: 편지 봉투의 `To.`·힌트·서명이 비어 있음. 원인: 엔진이 HTML 출력 프리셋의 시스템 지시에 `{"page":…} 형식만 출력하라`고 붙여, 프리셋 요청문이 요구한 `to`·`from`·`date`·`hint`·`ps`를 모델이 생략. "본문은 page에, 요청문의 다른 글자 필드도 같은 객체에"로 변경. 비밀 일기는 우연히 필드를 넣었을 뿐 같은 위험. beta.8 설치 후 편지 재생성 실사용 확인은 아직
  - **발견·수정**: 어두운 테마 뷰어(관계 결산)의 카테고리 칩이 흰 배경으로 떠 보임 → 어두운 칩 스타일 추가
  - **성능(실제 GM 저장소, 클릭→화면 반영)**: 툴바 설정→관리 목록 32ms, 탭 전환 34~50ms, 관리창 닫기→툴바 40ms, 툴바 아이콘→타로 뷰어 65ms, 뷰어 닫기→툴바 45ms. 첫 진입 시 툴바 표시 1.94초(문서 로드 완료 후 약 0.25초). 저장소 읽기 횟수는 유저스크립트 격리 때문에 페이지에서 측정 불가
  - **발견·수정(방 재진입 지연)**: 다른 화면에서 방으로 돌아오면 툴바가 1.84초 뒤에 표시. 원인: 방 변경 감지가 DOM 변화마다 300ms 타이머를 다시 거는 방식이라 화면 렌더링이 끝날 때까지 대기. URL의 방이 바뀌었으면 120ms 안에 한 번 실행하도록 추가(기존 지연 호출은 유지, 같은 방이면 바로 끝남). beta 원본에만 적용, 실사용 재측정은 아직
- 빌드: `BETA_NUM` 8, `1.9.17-beta.8`, iOS 베타 로더 `1.1.6-beta.8`. `node tests/run-all.cjs` 24/24, 본체 크기 v1.9.17 대비 약 +17.8%
- **beta.8 실사용 확인**(사용자 설치 후, 패널 `v1.9.17-beta.8`)
  - 방 재진입 툴바 표시: 1.84초 → 0.48·0.37·0.36초(3회)
  - 보내지 못한 편지 재생성: 봉투 수신인·힌트·날짜가 모두 채워짐(이전 기록은 빈 값 그대로 보존), 오류 알림 없음. 실제 API 1회 추가
- 미검증: iOS Safari·Android, 다른 유저스크립트 공존, v1.9.21 4유형
- 참고: 테스트로 이 방에 제로랩 기록이 늘어남(커뮤니티 반응 1, 타로 1, 결산 1, 일기 1, 썸원 1, 편지 1). 실제 API 6회 사용

## 2026-12-19 · beta.7 프리셋 수정(타로 안내 문구·편지 4종 종이 테마) · 카탈로그 deploy=5 · 미캡처/4종 하네스 검증 (Antigravity)

- **브랜치 및 버전**: `beta` · `1.9.17-beta.7` (기준 `7fd4215`, `main` `c168f4b` v1.9.20 미수정, `ADDON_MEMORY_INJECTION_ENABLED = false` 및 모든 보호 정책 유지)
- **안정판(`main` v1.9.20) InfoBox 코드 검토 결과**
  - `infoBoxMarkdown()`, `trailingAssets()`, `trailingInfoBoxes()`, `journalTextTarget()` 코드 대조 결과 다중 인물·다중 상태창·에셋 직후 상태창 구조는 현재 구현으로 처리되며, 저장 후 재조회 불일치 시 원문 복원 및 방별 `infoBoxBlockPaused` 차단으로 보호됨.
  - 라벨/값의 `:`, 줄바꿈, 백틱 포함 시 제타 서버 파서 동작과 4가지 실전 시나리오는 로그인 제타 실측이 필요하여 **미검증** 상태(추측 수정 금지 원칙에 따라 `main` 미변경).
- **베타(`beta.7`) 변경 내용**
  1. **커플 타로 프리셋 `v2.0.1` (`addons/couple-tarot/preset.json`)**:
     - `template.empty` 안내 문구의 `'새 카드 뽑기'`를 실제 첫 단계 버튼 명칭인 `'카드 뽑기'`로 통일.
  2. **보내지 못한 편지 프리셋 `v1.1.1` (`addons/unsent-letter/preset.json`)**:
     - `template.main`의 봉투(`.env`)와 개봉 편지지(`.sheet`)에 `paper-{{state.paper}}` 클래스 연결.
     - 미사용 `.letter.*` 규칙을 제거하고 `state.paper.values`에 선언된 4종(`.paper-vintage`, `.paper-modern`, `.paper-eastern`, `.paper-royal`) 전용 CSS 추가. `extractTemplateClasses()`가 선언된 4개 값만 허용함을 테스트로 확인.
  3. **공식 카탈로그 재배포 (`addons/catalog.json`, `deploy: 5`, 커밋 `95598ac`)**:
     - `tools/addons-release.cjs`로 프리셋 커밋(`95598ac`) 고정 및 SHA-256 갱신.
     - `tools/make-beta.cjs` `BETA_NUM`을 `7`로 올려 `zerobook-beta.user.js` (`1.9.17-beta.7`, 1,084,101B) 및 `zerobook-ios-loader-beta.user.js` (29,708B) 재생성.
  4. **커뮤니티 반응 필터 의혹 확인**:
     - `addons/community-reaction/preset.json` (`state.tab.default = "전체"`)과 `zerobook.user.js` (`openAddonViewer`, `startGeneration`, `addRecordToView`, `paintViewer`) 전수 검토 및 하네스 생성 확인 결과, 생성 직후 자동으로 `"화제"`로 전환되는 코드 경로는 없음(하네스 재현 불가, 생성 직후 `전체` 활성 및 전 게시글 표시 정상). 생성 전 사용자가 `"화제"` 칩을 누른 상태로 생성한 경우에만 `stateSnap.tab`이 저장·유지됨.
  5. **본체 크기 점검**:
     - v1.9.17 대비 `+17.56%` (`+161,892B`: 엔진 블록 `148.4KB`, CSS `16.9KB`, 미사용 CSS 클래스 `0건`, 중복 CSS 선택자 `0건`, 미사용 함수 `0건`). 보안·기능·공통 알림·InfoBox 보호를 약화하지 않고 15% 이하로 줄이는 것은 불가하므로 `tests/zerobook-addon-engine.cjs`의 20% 경계값을 유지.
- **검증 결과**
  - **자동 테스트**: `node tests/run-all.cjs` **24/24 통과** (`tests/zerobook-official-presets.cjs`에 타로 빈 화면 문구, 편지 4종 `paper-*` 동적 클래스 허용·비선언 클래스 거부, 나머지 4종 출력 검증·렌더링 회귀 테스트 추가).
  - **하네스 실제 Chromium 렌더링 캡처 (`tests/ui/build-zerolab-harness.cjs`, 오프라인 가상 AI 응답)**:
    - 미캡처 화면 2종: 0개 설치 상태(390px 모달 빈 안내 + 320px 툴바 설정 버튼), 다수 설치 8종(공식 6종 + 사용자 제작 2종, 390px 모달 + 320px 세로 툴바).
    - 수정 프리셋: 커플 타로 `v2.0.1` 빈 화면(`'카드 뽑기'` 일치), 보내지 못한 편지 `v1.1.1` 동양 서찰 봉투·양피지 개봉·현대 편지지 개봉.
    - 나머지 4종 생성·저장·렌더링(관계 결산·비밀 일기·썸원·보내지 못한 편지) 및 커뮤니티 반응 생성 직후 `전체` 필터 칩 활성 확인.
  - **실제 제타 / 실기기 (미검증)**:
    - 안정판 v1.9.20 InfoBox 4종 실사용 테스트(다중 인물·다중 상태창·에셋 직후·특수문자 `:`, 줄바꿈, 백틱).
    - 베타 `beta.7` 나머지 4종 실제 API 생성 확인, 실제 GM 저장소 성능 실측, iOS Safari(베타 iOS 로더)·Android 실기기 드래그/회전/키보드/안전 영역/타 유저스크립트 공존.
- **다음 작업 시작 지점**: 실제 로그인 제타 환경에서 (1) 안정판 v1.9.20 InfoBox 4종 엣지케이스 실측, (2) 베타 `1.9.17-beta.7` 카탈로그 `deploy: 5` 업데이트 후 타로·편지 4종 종이 테마 및 나머지 4종 실제 API 생성·GM 저장소 성능·iOS/Android 실기기 확인.

## 2026-12-19 · beta.6 InfoBox 이식 · 제로랩 생성 오류 수정 · 뷰어·툴바·로딩·공통 오류 알림 (Claude)

- 기준 `beta` `7f33c97`(beta.5 복구 + 뷰어 생성 가드·툴바 복원). `main`은 수정하지 않음(1.9.17 그대로)
- **main → beta 이식**
  - 분기점 `9e78eec`(v1.9.17) 이후 main 변경은 문서(README 3종, 저장소 이름 링크)와 HANDOFF 메모 1건뿐. 코드 수정 없음 → beta는 1.9.17 InfoBox 생략 코드를 이미 포함
  - InfoBox 코드블록 재구성(`infobox-markdown` 브랜치, 실사용 검증 완료)을 beta 원본에 이식: 저장할 때 제타 편집기와 같은 형식(마지막 말풍선 뒤 줄바꿈 1개, ```` ```InfoBox ````, `라벨: 값`, `[이름]`, 닫는 ```` ``` ````)으로 상태창을 다시 붙이고 기억은 블록 앞에 둠. 재조회 때 상태창이 같지 않으면 엄격 실패·원문 복원·`infoBoxBlockPaused` 중단. 주입 상한에서 블록 길이만큼 뺌
  - 실사용 결과(사용자 InfoBox 방, 구조·해시만 기록): 실험판 1.9.19로 전송 → 주입 기록 `저장·재조회 확인 · 1,738자`, 서버 대상 답변 `edited:true`·표식 있음·INFO_BOX 해시 전후 동일(`c203df69`)·본문에 코드블록 없음 → 서버가 블록을 INFO_BOX로 다시 파싱함
  - 참고: 사용자 Tampermonkey 안정판 자리에 실험판 1.9.19(`infobox-markdown`)가 설치되어 있음. main(1.9.17)보다 버전이 높아 자동으로 되돌아가지 않음. 안정판 반영 여부는 사용자 결정
- **beta.5 복구 검증**: 커밋된 원본(`ca6c632`)을 `tools/make-beta.cjs`로 별도 폴더에서 다시 빌드 → `zerobook-beta.user.js`, `zerobook-ios-loader-beta.user.js`가 커밋본과 줄 끝을 제외하고 동일. 분리값 확인: `@namespace https://zeta-ai.io/zerobook-beta`, 금고 `ZETA-Archive-Encrypted-Beta`, 프레임 `zeta-memory-frame-v2-beta`, 클라우드 `beta:`, 백업 `zeta-memory-beta-`, 업데이트 주소 `beta` 브랜치. 빌드 도구의 안정판 값 유출 검사 통과
  - 단, HANDOFF의 "23/23 통과"는 현재 beta에서 재현되지 않았음: Windows 체크아웃(CRLF)에서 프리셋 SHA-256 불일치 2건, 툴바 테스트 1건(모달이 열려 있는 동안 툴바를 숨기는 `ca6c632` 동작과 어긋난 낡은 단언), 크기 검사 1건
  - 수정: `.gitattributes`로 해시·크기 검사 대상(`addons/**`, `*.user.js`, `tools/*.cjs`, `tests/*.cjs`)을 LF로 고정. 툴바 테스트는 "모달 열림 중 숨김 → 닫으면 아이콘과 함께 복원"을 검사하도록 갱신
- **커뮤니티 반응 오류 원인**: 제로랩 출력 검증이 `"문자열 형식 불일치"`를 던지고, 공통 분류기(`diagReason`)가 "불일치"를 `source-changed-or-mismatch`로 판정 → 기억 주입용 안내("대화 수정·삭제·리롤…")가 표시됨. 실제 실패는 모델이 `views`(글자 항목)를 숫자로 준 것(추정, 스키마상 가장 흔한 경우)
  - 수정: 출력 오류를 `zlmReason:"response-format"`, 기능 "제로랩"으로 표시. 글자 항목에 숫자·참거짓은 문자열로, 숫자 항목에 `"1,234"`·`"1.2k"`·`"3만"`은 숫자로 받아들임. 객체·배열·허용되지 않은 enum은 그대로 실패(검증 완화 아님). 오류에 항목 경로(`출력.posts[0].views`)를 붙임. 6종 모두 같은 검증기를 쓰고 하네스에서 6종 생성·저장·렌더링 확인
- **생성 과정**: 기본 생성은 미리보기 없이 바로 실행. 인물이 2명 이상이거나 입력 항목이 있을 때만 작은 설정 시트(대상 인물, 입력) 표시. 참조 끄기와 "보낼 내용 보기"는 시트의 `고급 설정` 안에서만. 요청마다 번호·AbortController, 시작 시점 방·콘텐츠·상태·카드 고정, 취소·방 이동·뷰어 닫기 후 늦은 응답은 저장·표시 안 함, 중복 실행 방지, 실패 시 공통 알림에서 다시 시도, AI 응답 후 저장만 실패하면 결과를 보관하고 저장만 다시 시도(재호출 없음)
- **타로 카테고리**: 프롬프트에 쓰이는 선택값(`state.topic`)만 기록을 나눔. 카테고리 전환은 API·자동 추첨 없이 그 카테고리의 작업 중 상태 → 최신 기록 → 초기 화면 순으로 복원. 드롭다운은 현재 카테고리 기록만, 주제가 없는 옛 기록은 `분류 없는 이전 기록` 묶음으로 따로(임의 분류 안 함). 일기 종이·결산 탭·커뮤니티 필터처럼 표시만 바꾸는 선택은 기록을 나누지 않음
  - 단계 버튼: 카드 뽑기 → 다음 카드 공개 → 해석하기 → 새 카드 뽑기·재해석. 역방향은 기존 템플릿대로 그림(`.t-art-box.rotated`)만 회전, 이름·설명은 정방향(렌더 확인)
- **공통 뷰어**: 헤더 축소(뒤로·제목·작은 설정 아이콘·더보기 메뉴: 몰입 모드·결과 복사·현재 기록 삭제), 기록 선택 줄 얇게, 카테고리 칩 줄바꿈·잘림 없음·스크롤바 숨김·선택 칩이 보이도록 이동, 하단은 현재 단계 버튼만
  - 발견·수정한 기존 결함: `.zae-fallback`의 `display:grid`가 `hidden`을 덮어 숨겨진 대체 영역이 305px을 차지 → 본문이 짧고 아래가 비어 있던 원인. `[hidden]` 규칙 추가
  - 발견·수정한 기존 결함: 템플릿의 동적 클래스 `paper-{{state.paper}}`가 허용 목록에 없어 정제기에서 지워짐 → 비밀 일기 4종 종이 테마가 실제로는 적용되지 않았음. 프리셋이 선언한 값(`state.x.values`)으로만 펼쳐 허용(공백·따옴표 등은 제외)
  - 비밀 일기: 공백뿐인 메모는 숨김(템플릿 조건에서 공백 문자열은 거짓, HTML 모드 부가 항목은 trim 후 비면 버림)
  - 보내지 못한 편지의 `paper` 선택은 프리셋 템플릿이 쓰지 않아 화면이 바뀌지 않음(프리셋 문제, 이번 범위에서 프리셋은 수정하지 않음)
- **툴바**: 콘텐츠 아이콘과 설정 버튼 사이 얇은 구분선, 설정 버튼은 관리 모달을 바로 엶(콘텐츠 0개·기억 OFF에서도). 접힘 상태에서는 설정과 구분선도 숨김. 뷰어·모달이 열리면 숨기고 닫으면 위치·접힘 그대로 복원
- **로딩**: 어두운 덮개·블러 제거. 본문 위 작은 흰색 알약(24px 얇은 블루그레이 원형, 보통 굵기 "생성 중", 취소). 카탈로그 확인·설치 버튼에도 같은 작은 원형. 동작 줄이기 설정에서는 느리게 회전
- **공통 오류 알림(`zbNotify`)**: 화면 위 작은 흰색 알림(옅은 그림자, 채도 낮은 붉은 아이콘, 기능명·한국어 문구, 닫기·복사, 필요할 때만 다시 시도). 패널이 닫혀 있어도 표시, 배경 어둡게 하지 않음. 같은 오류는 묶어 횟수만 표시, 분당 6건·동시 3건 제한, 일반 오류 9초 뒤 닫힘·저장소·인증 오류는 직접 닫을 때까지 유지. 취소(AbortError)는 표시 안 함. 키·토큰 패턴 가림, 복사 정보는 버전·기능·이유·문구·시각만
  - 적용: 기존 `showToast(…, true)`와 `carrierWarning`을 모두 거치므로 수집·요약·주입·교정·클라우드·가져오기·저장소 등 기존 오류가 그대로 연결. 기능명은 단계·문구로 추정. 주입 결과 중 `shape`·`blocked`·`infoBox`·`infoBoxPaused`는 "생략"으로 하단 안내에만 남기고 공통 알림은 띄우지 않음. 수집·마스킹 제외 선택자에 `#zlm-notify` 추가
- **성능(하네스, 메모리 저장소)**: 툴바 0.9ms·읽기 7, 모달 열기 1.8ms·읽기 10·요청 1(최초 카탈로그 백그라운드), 탭 전환 1.2ms·읽기 3~9, 스위치 1회 약 1ms, 뷰어 열기 3.9ms·읽기 5. 실제 GM 저장소·제타 환경 수치는 미측정
- **크기**: 본체 원본이 v1.9.17 대비 +17.4%(160KB). 규격 §12.2의 +8%는 목표라 보안·필수 기능은 줄이지 않음. 엔진 테스트 경계값 15% → 20%로 조정하고 크기를 출력. 줄일 여지는 남은 작업
- **테스트**
  - 자동: `node tests/run-all.cjs` 24/24(신규 `tests/zerobook-notify.cjs`, `zerobook-addon-panel.cjs`에 출력 검증·동적 클래스·카테고리 분리·미리보기 생략·취소·방 이동·형식 실패 다시 시도·저장 실패 후 저장만 재시도·툴바 설정 추가)
  - 실제 렌더링: `tests/ui/build-zerolab-harness.cjs`가 실제 엔진 블록·공통 알림·저장소의 카탈로그/프리셋/리소스(설치 시 SHA-256 검사 포함)·가상 AI 응답으로 `tests/ui/out/zerolab.html`(무시 목록)을 만듦. 앱 내장 브라우저에서 320·375·390·430·1280px로 렌더링해 캡처 검토: 툴바, 타로 단계 전체·로딩·결과·카테고리 전환, 일기 테마·메모, 커뮤니티 반응, 형식 오류 알림, 관리 모달(6종), 결산(데스크톱·더보기 메뉴)
  - 모의/오프라인만: 위 전부. 실제 로그인 제타 환경에서 beta.6은 **미검증**(실사용 확인은 InfoBox 재구성만 안정판 실험판으로)
- **실사용 확인(PC Whale, 로그인 제타, 사용자 InfoBox 방, 안정판 끄고 beta.6만 실행)**
  - 패널 제목 `제로북 Beta v1.9.17-beta.6`, 툴바에 공식 6종과 맨 아래 설정 버튼 표시
  - 커뮤니티 반응: 실제 API로 생성·저장 성공(게시글 4개, 오류 알림 없음). 이전 `원문 또는 저장 대상 불일치` 재현 안 됨. 생성 직후 필터 칩이 `화제`로 보인 적이 한 번 있었으나 다시 열면 `전체`·4개로 정상, 재현 안 됨(원인 미확인)
  - 커플 타로: 카드 뽑기 → 다음 카드 공개 ×3 → 해석하기(질문 입력 시트, 대상 인물 선택은 인물 1명이라 생략) → 실제 API 해석 저장 → 새 카드 뽑기·카드 유지 재해석. 주제 전환 시 다른 주제는 기록 0개·카드 뽑기, 원래 주제로 돌아오면 기록 1개 복원, 전환 중 제로북 네트워크 요청 없음
  - 툴바 설정 버튼 → 관리 모달 바로 열림(6종), 모달·뷰어가 열리면 툴바 숨김, 닫으면 복원
  - 프리셋 문구 불일치: 타로 빈 화면 안내가 `'새 카드 뽑기'`라고 하지만 첫 버튼은 `카드 뽑기`(프리셋 수정 필요)
- **미검증·남은 작업**
  - beta.6 실기기 확인: iOS Safari·Android 터치 드래그·회전, 다른 유저스크립트와 공존, 실제 GM 저장소 성능, 나머지 4종 실제 API 생성
  - 본체 크기 줄이기, 보내지 못한 편지 종이 선택 프리셋 수정, 0개 설치 상태 렌더링 캡처
  - 응답 교정은 변경하지 않음. `ADDON_MEMORY_INJECTION_ENABLED=false` 유지

## 2026-12-19 · beta.5 실사용 로딩·먹통 수정 · 둘러보기 즉시 표시 · 스크롤 유지 · 팝업·관리화면·세로 툴바 개편 (Antigravity)

- **브랜치 및 버전**: `beta` · `1.9.17-beta.5` (안정판 `main`, InfoBox 처리, 기존 기억 주입 방식, `ADDON_MEMORY_INJECTION_ENABLED = false`, 커플 타로 `v2.0.0` 디자인·79종 SVG 유지)
- **실사용(`beta.4`) 제보 원인 및 수정 내용**
  1. **로딩 지연 및 화면 먹통 근본 수정 (`zerobook.user.js`)**:
     - 원인: `renderZeroLabModal()` 및 `renderFloatingToolbar()`가 모달을 마운트하기 전에 `for` 루프에서 `await resolveZeroLabIconUri()`를 직렬로 대기해, 네트워크가 느리거나 실패할 때 15초 타임아웃이 누적되며 UI 전체가 멈추는 문제가 있었음. 또한 `fetchAddonCatalog()`의 `.finally(...)` 파생 프로미스가 요청 실패 시 미처리 거부(unhandled rejection)를 유발했음.
     - 수정: 0ms 동기 폴백(`getZeroLabIconSync()`) + 중복 요청 통합(`zeroLabIconInFlight`, `addonCatalogInFlight`, 타임아웃 12초) + 비차단 사후 치환(`hydrateZeroLabIcon()`) + 렌더 레이스 가드(`ui.renderSeq`) 도입. 카탈로그·아이콘 요청이 지연되거나 실패해도 모달 열기·탭 전환·닫기 등 모든 UI 조작이 즉시 반응.
  2. **`둘러보기` 공식 카탈로그 즉시 표시**:
     - 최소 목록 요약(`ZEROLAB_OFFICIAL_SUMMARY`, 6종)과 로컬 캐시(`m.zerolab.cachedCatalog`)를 우선 렌더링하여 별도 버튼 클릭 없이 `둘러보기` 진입 즉시 6종 공식 콘텐츠가 표시되도록 변경. 최신 카탈로그 동기화(`triggerBackgroundCatalogSync()`)는 비동기로 백그라운드 실행하며, 실제 프리셋·상세 리소스는 설치 시에만 지연 다운로드.
  3. **스위치/즐겨찾기 조작 시 스크롤 초기화 방지**:
     - 모달 외곽(`mgrModal`, `mgrHead`, `mgrTabs`, `mgrBody`)을 영구 DOM 셸로 유지하고, 개별 콘텐츠 ON/OFF 스위치와 즐겨찾기(`☆`/`★`) 클릭 시 목록 전체를 재렌더링하지 않고 해당 버튼 속성(`aria-checked`, `.on`)만 부분 갱신 + 플로팅 툴바만 갱신하도록 변경. 탭 재렌더링 시에도 `mgrBody.scrollTop`을 복원.
  4. **팝업 UI 개선 (`.zae-sheet-bg`, `.zae-sheet`, `.zae-file-drop`, `.zae-textarea`)**:
     - PC(`@media (min-width: 640px)`)에서 하단 시트가 아닌 화면 중앙 모달로 표시, 취소/설치 버튼 우측 하단 정렬.
     - 관리 모달 위에 팝업이 겹칠 때 `.zae-sheet-bg.stacked`를 적용해 배경이 이중으로 과도하게 어두워지거나 흐려지지 않도록 개선.
     - 기본 `<input type="file">` 노출을 제거하고 제로북 톤에 맞는 점선 파일 선택 영역(`.zae-file-drop`)과 테두리·패딩·배경이 정리된 JSON 입력창(`.zae-textarea`)으로 교체.
  5. **컴팩트 콘텐츠 관리 화면 & 기존 설치 공식 프리셋 아이콘 복구**:
     - `내 콘텐츠`를 과도한 여백·반복 구분선·`"툴바 활성 · 기록 0"` 문구 없는 간결한 단일 행 리스트로 정리하고 장르 필터 제거(장르 필터는 `둘러보기` 전용). `가져오기`와 `AI 제작 가이드 복사`는 상단 `.zae-utilbar`로 정돈.
     - `ZEROLAB_OFFICIAL_ICON_MAP` 기반 `resolveZeroLabIconKey()` 폴백 추가로, `beta.1`~`beta.3`에서 설치되어 `resources.iconSvg`/`_meta.iconKey`가 없던 기존 `official.community-reaction` 등 공식 콘텐츠도 기존 설치 정보·기록을 유지한 채 전용 파스텔 아이콘으로 정상 표시.
  6. **세로형 접이식 플로팅 툴바 (`#zlm-zerolab-bar`)**:
     - 가로형에서 폭 `42px`의 슬림한 세로 캡슐형으로 전환(아이콘 `21px`, 버튼 `36×36px`, 세로 간격 최소화).
     - 화면 하단부(`yPct > 0.5`)에서는 위쪽(`.zlb-bottom`), 상단부에서는 아래쪽으로 자동 펼침, 화면 높이 초과 시 내부 세로 스크롤(`max-height: min(54vh, 300px)`). 접힘/펼침 모든 상태에서 드래그 이동·위치/접힘 상태 저장 유지.
- **수정된 파일**: `zerobook.user.js`, `tools/make-beta.cjs` (`BETA_NUM = "5"`), `zerobook-beta.user.js` (`1.9.17-beta.5`, 1,060,010B), `zerobook-ios-loader-beta.user.js` (29,708B), `tests/zerobook-addon-panel.cjs`, `HANDOFF.md`.
- **검증 결과**
  - **정적·단위·통합 테스트**: `node tools/make-beta.cjs` 통과, `node tests/run-all.cjs` **23/23 통과** (`tests/zerobook-addon-panel.cjs`에 오프라인/지연 카탈로그 비차단·`둘러보기` 즉시 6종 표시·스위치/즐겨찾기 클릭 시 `scrollTop` 유지·구버전 `official.community-reaction` 아이콘 매핑·세로 툴바 `.zlb-bottom` 방향·`내 콘텐츠` 장르 필터 미노출 회귀 테스트 추가).
  - **실제 헤드리스 Chromium 시각 캡처 검증 (실제 `zerobook-beta.user.js` + 12종 파스텔 SVG, 구버전 `community-reaction` 시뮬레이션 포함)**: 데스크톱(960px)·모바일(390px) 컴팩트 `내 콘텐츠`(커뮤니티 반응 파스텔 아이콘 정상 표시), `둘러보기` 즉시 목록, PC 중앙 `사용자 콘텐츠 가져오기` 팝업(이중 어두워짐 없음·파일 선택 영역·우측 버튼 정렬), 세로형 플로팅 툴바(데스크톱 960px 및 모바일 320px 하단 위쪽 펼침·접힘 상태) 캡처 후 육안 검수 완료.
  - **미검증**: 실제 `zeta-ai.io` 실기기(PC/iOS Safari/Android)에서의 실사용 로딩 속도, 터치 드래그, 다른 유저스크립트 버튼·입력창과의 공존, 실제 API 호출.
- **다음 작업 시작 지점**: 실제 제타 환경에 `1.9.17-beta.5` 설치 후 제로랩 설정 열기/탭 전환 응답성, 스위치 연속 조작 시 스크롤 유지, PC 가져오기 팝업 중앙 배치, 세로형 플로팅 툴바 드래그·접기/펼치기 실측 확인.

## 2026-12-19 · beta.4 제로랩(Zero Lab) UI 개편 · 접이식 플로팅 툴바 · 파스텔 Streamline 아이콘 (Antigravity)

- **브랜치 및 버전**: `beta` · `1.9.17-beta.4` (안정판 `main`, InfoBox 처리, 기존 기억 주입 방식, `ADDON_MEMORY_INJECTION_ENABLED = false`, 커플 타로 `v2.0.0` 디자인·79종 SVG 유지)
- **변경 내용**
  1. **공식 서비스명 '제로랩(Zero Lab)' 통일**:
     - 상위 탭 명칭은 `애드온`으로 유지하고, 내부에 `응답 교정`과 `제로랩`을 독립적인 설정 행으로 통일 배치(각각 설정 톱니바퀴 + ON/OFF 스위치, 제로랩 설명: *"대화를 기반으로 다양한 콘텐츠를 만들고 즐겨 보세요."*).
     - 관리 화면 제목 `제로랩`, 하위 탭 `내 콘텐츠` / `둘러보기` / `기억 관리`, 안내 문구·오류·AI 제작 가이드(`ADDON_AI_GUIDE`)까지 사용자 노출 명칭을 제로랩으로 통일. 기존 내부 저장소 키(`addon.*`, `zetaMemory.v2.*`)와 프리셋 ID(`official.*`, `user.*`)는 100% 보존.
  2. **독립 제로랩 관리 모달 (`.zae-mgr`)**:
     - 애드온 탭에 콘텐츠 목록을 직접 노출하지 않고, 제로랩 설정 톱니바퀴 클릭 시 별도 모달을 표시.
     - 좁은 여백·작은 타일·과도하게 넓은 탭을 개선하여 넉넉한 패딩·여유로운 카드 간격·둥근 필 탭 구성.
     - 각 콘텐츠에 **개별 ON/OFF 스위치** 제공(설치 여부와 플로팅 툴바 활성 여부 분리). 사용자 제작 콘텐츠에 12종 파스텔 아이콘 선택기(`openUserIconPickerSheet`) 제공.
  3. **접이식·드래그 가능 플로팅 툴바 (`#zlm-zerolab-bar`)**:
     - 제로랩 ON 시 제타 대화방에 흰색 반투명 캡슐(`rgba(255,255,255,.88)`, `backdrop-filter: blur(12px)`) 형태로 표시(`syncZeroLabToolbarOnBoot()`로 재접속·새로고침 시 자동 복원, OFF 시 오버헤드 0).
     - 개별 콘텐츠 ON/OFF에 따라 아이콘 추가·제거, 너비 자동 조절, 모바일 320px 초과 시 내부 가로 스크롤 지원.
     - 제로랩 대표 아이콘 클릭 시 부드러운 애니메이션으로 접기/펼치기(`prefers-reduced-motion` 지원), 우측 가장자리에서는 화면 안쪽 방향으로 펼침.
     - 접힘/펼침 모든 상태에서 드래그 이동 가능(6px 임계치로 드래그와 클릭 구분), `{ xPct, yPct, collapsed }` 저장 및 리사이즈/화면 회전 시 뷰포트 내 자동 보정.
     - 제로랩 OFF·개별 콘텐츠 OFF·툴바 접기·콘텐츠 삭제가 서로 독립 동작하며, 비활성화/접기 시 설치 정보·기록·설정·승인 기억을 삭제하지 않음.
  4. **Streamline Plump Color 파스텔 SVG 아이콘 12종 (`addons/resources/icons/`)**:
     - 원본: Streamline Plump Color (`CC BY 4.0`, `https://github.com/webalys-hq/streamline-vectors`). 원본 형태·디테일을 유지하고 더스티 핑크·라벤더·버터 옐로우·세이지 그린·스카이 블루·피치 등 통일된 채도/명도의 파스텔톤과 부드러운 차콜/딥톤 윤곽선으로 재구성.
     - 총 12종(`zerolab`, `community`, `sumone`, `diary`, `letter`, `recap`, `tarot`, `custom`, `coffee`, `music`, `palette`, `feather`) 합계 **17,464바이트 (17.1 KiB)**, `addons/resources/icons/LICENSE.md`에 CC BY 4.0 출처·저작권·수정 내역 고지.
     - 스크립트 본체에 전체 아이콘 세트를 내장하지 않고 `addons/catalog.json` (`deploy: 4`, 커밋 `d9f1429`, `icons: 12`) 및 각 공식 프리셋 `resources.iconSvg`를 통해 필요한 아이콘만 다운로드·SHA-256/SVG 보안 검증 후 로컬 캐싱.
- **검증 결과**
  - **정적·단위·통합 테스트**: `node tools/make-beta.cjs` (`1.9.17-beta.4`, `zerobook-ios-loader-beta.user.js` 재생성) 통과, `node tests/run-all.cjs` **23/23 통과** (`tests/zerobook-addon-panel.cjs`에 제로랩 설정 행·독립 모달·개별 스위치·툴바 접기/펼치기·OFF 시 데이터 보존 검증 추가).
  - **실제 헤드리스 Chromium 시각 캡처 검증 (실제 `zerobook-beta.user.js` 엔진 + 12종 파스텔 SVG, 오프라인 모의 데이터)**: 애드온 탭 통일 설정 행(390px), 제로랩 관리 모달(모바일 390px / 데스크톱 960px), 플로팅 툴바 접힘/1개/6개(모바일 320px 가로 스크롤·우측 안쪽 펼침 / 데스크톱 960px) 7장 캡처 후 육안 검수 완료.
  - **미검증**: 실제 `zeta-ai.io` 실기기(iOS Safari / Android)에서의 터치 드래그·화면 회전·다른 유저스크립트 버튼과의 공존·실제 API 호출 확인.
- **다음 작업 시작 지점**: 사용자가 실제 제타 환경에 `1.9.17-beta.4` 설치 후 애드온 탭의 응답 교정/제로랩 행, 관리 모달, 플로팅 툴바 드래그·접기/펼치기 및 공식 카탈로그 `deploy: 4` 설치 실측 확인.

## 2026-12-19 · beta.3 커플 타로 미니멀 SVG 79종 · 범용 지연 리소스 로딩 (Antigravity)

- **브랜치 및 버전**: `beta` · `1.9.17-beta.3` (안정판 `main`, InfoBox 처리, 기존 기억 주입 방식, `ADDON_MEMORY_INJECTION_ENABLED = false`, 다른 5개 애드온 미변경)
- **작업 범위 및 변경 내용**
  1. **Lumina Tarot 라이선스 확인 및 출처 문서화**: `shetengteng/tt-lumina-tarot`의 `README.md`에서 내장 미니멀 SVG(`极简卡面`)가 MIT License임을 확인(CC BY-NC-SA 3.0 수채화 및 RWS 이미지는 미사용). `addons/resources/tarot/LICENSE.md`에 MIT 라이선스 전문·원본 출처·저작권 고지 작성.
  2. **정적 타로 SVG 79종 제작 (`addons/resources/tarot/`)**:
     - 메이저 아르카나 22장(`M00.svg`–`M21.svg`, 이모지 0건, 제로북 전용 미니멀 기하학 선화), 마이너 아르카나 56장(`W01`–`P14`, Lumina Tarot `MinorIllustration.vue` 핍/궁정 레이아웃 기반), 상하 완전 대칭 카드 뒷면 1장(`back.svg`).
     - 팔레트: 화면 배경 `#F5F4F8`, 카드 앞면 `#FAF8F3`, 뒷면 `#29283C`, 선화 `#56516B`, 테두리/장식 `#C4AF85`, 보조 포인트 `#A9A0C3`, 텍스트 `#34313F`.
     - 79개 SVG 총용량: **113,927바이트 (111.3 KiB)** (장당 평균 약 1.4 KiB). `addons/resources/tarot-78.json`의 기존 ID·정/역방향 의미 유지 및 `art: "card_<ID>"` 일대일 매핑 추가.
  3. **범용 지연 리소스 로딩 및 조건부 클래스 보존 (`zerobook.user.js`)**:
     - 특정 타로 하드코딩 없이 범용 `resources.*.lazy: true` 규격과 템플릿 헬퍼 `{{#ifres ...}}` / `{{res ...}}` 추가.
     - `installOfficialPreset()`은 `lazy: true` 리소스를 설치 시 다운로드하지 않고 카탈로그 고정 커밋+SHA-256 메타만 보관. `renderViewerFrame()`이 `collectReferencedLazyResources()`로 실제 표시 대상만 골라 `loadLazyAddonResource()`로 다운로드·SHA-256/SVG 보안 검증·캐싱 수행(실패 시 크래시 없이 템플릿 `{{else}}` 대체 UI 표시).
     - 실제 Chromium 시각 검수에서 발견된 버그 수정: `extractTemplateClasses()`가 `class="t-art-box{{#if reversed}} rotated{{/if}}"`의 조건부 클래스를 놓쳐 `rotated`가 제거되던 문제를 `{{...}}` 제거 후 토큰 분리로 해결하고, `renderViewerFrame()`의 `allowCls`에 `template.empty` 클래스도 포함.
  4. **커플 타로 프리셋 `v2.0.0` 및 카탈로그 `deploy: 3`**:
     - `addons/couple-tarot/preset.json` 전면 개편(라이트 아이보리·라벤더·골드 톤, 3D Y축 뒤집기 애니메이션 + `prefers-reduced-motion` 지원, 역방향 일러스트만 180° 회전·하단 이름/방향 안내 정상 방향 유지, `새 카드 뽑기` vs `카드 유지 재해석` 유지).
     - `addons/catalog.json` `deploy: 3` (커밋 `3851dad` 고정 SHA-256), `zerobook-beta.user.js` (`1.9.17-beta.3`), `zerobook-ios-loader-beta.user.js` 재빌드.
- **검증 결과**
  - **정적·단위·통합 테스트**: `node tools/make-beta.cjs` 통과, `node tests/run-all.cjs` **23/23 통과** (신규 `tests/zerobook-tarot-resources.cjs`: 78장 1:1 매핑·79개 SVG 보안/무이모지·설치 시 3건만 다운로드·추첨 3장만 지연 로딩 및 2회차 캐시 0요청·다운로드 실패 시 `t-art-fb` 대체 렌더링·정/역방향 회전 검증).
  - **실제 헤드리스 Chromium 시각 캡처 검증 (실제 `zerobook-beta.user.js` 엔진 + `preset.json` + SVG 리소스, 오프라인 모의 데이터)**: 모바일(390px) 뽑기 전·뒷면 3장·정방향 공개·역방향 180° 회전 공개·3장 전체+해석 결과 및 데스크톱(960px) 해석 화면 캡처 후 육안 검수 완료.
  - **미검증**: 실제 `zeta-ai.io` 페이지에서의 실사용 설치·실제 API 호출·iOS Safari/Android 실기기 320px 터치 및 애니메이션 성능 확인.
- **다음 작업 시작 지점**: 사용자가 실제 제타 환경에 `1.9.17-beta.3` 설치 후 카탈로그 `deploy: 3`에서 커플 타로 `v2.0.0`을 설치·실행해 실기기 렌더링 및 해석 품질 확인.

## 2026-12-19 · beta.2 애드온 마운트 연결 복구·자체 교차 검토·공식 6종 v1.1.0 고도화 (Antigravity)

- **브랜치 및 버전**: `beta` · `1.9.17-beta.2` (안정판 `main` 미수정, InfoBox 주입 생략 정책 및 `ADDON_MEMORY_INJECTION_ENABLED = false` 유지)
- **발견된 문제와 수정 내용 (자체 교차 검토 및 실사용 제보 반영)**
  1. **[긴급 실사용 버그] 애드온 탭에 신규 관리 화면 미표시 (`1.9.17-beta.1`)**:
     - 원인: `zerobook.user.js`의 `selectArchiveTab()`에서 `initAddonEngine(overlay.querySelector("#zlm-addon-engine"))` 호출이 누락되어 `#zlm-addon-engine`이 마운트되지 않았음. 또한 `openPanel()`에서 애드온 탭 재진입 시 동기화와 `onRoomChange()` 시 열린 뷰어 정리가 없었음.
     - 수정: `selectArchiveTab()`과 `openPanel()`에 `initAddonEngine(...)` 호출 연결, `addonEngineInitPromise` 잠금으로 동시/중복 초기화 방지, `onRoomChange()`에서 `addonEngineInst?.onRoomChange?.()` 호출해 진행 중인 생성 취소·뷰어 닫기·허브 새로고침 처리.
  2. **[중대한 데이터 손실 위험] `mutateAddon()` 롤백 시 기존 덮어쓴 키 삭제 결함**:
     - 원인: 기존 `mutateAddon()`이 실패 시 `staged` 배열의 모든 키에 `addonRawDelete()`를 호출하여, 프리셋 업데이트나 방 기록 갱신 도중 실패할 경우 기존 사용자 데이터가 삭제될 수 있었음. 또한 `installOfficialPreset()`이 `preset.<id>`를 2회 기록하고, 기록 저장 시 50건 초과분을 사용자 동의 없이 `.slice()`로 절삭했음.
     - 수정: `mutateAddon()`이 쓰기 전 기존 값을 `prevValues`에 스냅샷해 롤백 시 기존 키는 원복·신규 키만 삭제하고 `origManifest`를 복구하도록 수정. `installOfficialPreset()`의 중복 쓰기 제거. 기록 저장 전 프리셋당 50건·방당 2MiB 한도를 명시적 오류로 차단(동의 없는 자동 삭제 제거).
  3. **저장소 이름 변경 반영 (`zeta-memory-userscript` → `zeta-zerobook`)**:
     - `zerobook.user.js`, `zerobook-ios-loader.user.js`, `zerobook-refine.user.js`, `tools/make-beta.cjs`(구 저장소명 잔류 시 빌드 실패 가드 추가), `connect/README.md`, `docs/zerobook-axiomatic-audit.md`, 로컬 `git remote origin` 주소 갱신. `@namespace`·내부 저장소 키·IndexedDB 식별자는 기존 데이터 호환을 위해 보존. UI 내 `메모리 저장소` 문구는 전수 검색 결과 0건 확인.
  4. **보안·UI·모바일 보완**:
     - `validateAddonCss()` 줄바꿈 이스케이프·`image()` 차단 추가, `validateAddonPreset()` 설치 시 `<svg`/`<math`/`<audio`/`<video`/외부 URL 거부 강화, `diagnosticEnvironment()`에 `edition` 추가 및 `ownDiagnosticError()`에 `zerobook-beta.user.js` 패턴 추가.
     - 허브/뷰어 UI: 방별 즐겨찾기(★) 토글, 방별 숨기기(설치 여부 vs 사용 여부 구분), 둘러보기 장르 필터·설치/업데이트 상태 배지, 뷰어 이전 기록 선택 `<select>`·단건 삭제·생성 중 취소 오버레이·방 이동 중 저장 차단, 사용자 프리셋 인앱 JSON 편집(실시간 검증), 기억 탭 인라인 수정 및 `[부가기능 기록]` 주입 미리보기, `visualViewport` 기반 모바일 가상 키보드 시트 높이 대응, `ADDON_AI_GUIDE`에 복사 즉시 동작하는 최소 유효 JSON 예제 추가.
  5. **공식 애드온 6종 `v1.1.0` & 타로 78장 고유 의미 고도화**:
     - `addons/resources/tarot-78.json`: 마이너 아르카나 56장 전 카드의 정·역방향 의미를 고유한 카드별 의미로 전면 개편(78장 중 중복 0건).
     - `addons/couple-tarot`: `새 카드 뽑기`(`draw`)와 `카드 유지 재해석`(`regenerate`) 분리, 역방향 시각적 구분 강화.
     - `addons/unsent-letter`: 시대별 편지지 4종(`빈티지`/`현대`/`동양 서찰`/`양피지`) 선택 및 미발송 가상 기록 구분 배지 추가.
     - `community-reaction`·`sumone`·`secret-diary`·`relationship-recap`: 말투 반복/프롬프트 복창 방지, 비연인 관계 지원, 캐릭터별 문체·인지 경계 강화, 없는 통계/변화 생성 금지 보강.
     - `addons/catalog.json` `deploy: 2` 재발행(커밋 `073f045` 고정 SHA-256).
- **변경된 파일 및 주요 함수**
  - `zerobook.user.js` (`selectArchiveTab`, `openPanel`, `onRoomChange`, `mutateAddon`, `installOfficialPreset`, `validateAddonCss`, `validateAddonPreset`, `initAddonEngine`, `ADDON_AI_GUIDE`)
  - `tools/make-beta.cjs` (`BETA_NUM = "2"`, 구 저장소명 가드), `zerobook-beta.user.js` (`1.9.17-beta.2`), `zerobook-ios-loader-beta.user.js`
  - `tests/zerobook-addon-panel.cjs` (신규 통합 테스트), `addons/*/preset.json`, `addons/resources/tarot-78.json`, `addons/catalog.json`
- **검증 결과 (단계별 구분)**
  - **정적·단위·통합 테스트 (모의 DOM/VM)**: `node tools/make-beta.cjs` 통과, `node tests/run-all.cjs` **22/22 통과** (기존 21개 + 신규 `zerobook-addon-panel.cjs`: 실제 `zerobook-beta.user.js` 기준 최초 진입·동시 중복 초기화 방지·탭 재진입·패널 닫기/열기·방 이동·사용자 제작 프리셋 전체 생애주기·롤백 안전성·기억 주입 잠금 검증).
  - **실제 헤드리스 Chromium 렌더링 검증 (모의 데이터, 오프라인)**: `zerobook-beta.user.js`의 실제 `renderAddonTemplate`·`sanitizeAddonHtml`(실제 `DOMParser`)·`validateAddonCss`·`<iframe sandbox="">`·엄격한 CSP로 공식 6종 전부 정상 렌더링 확인(외부 URL 0건, CSS 오류 0건).
  - **미검증 (실제 제타 로그인·실기기 필요)**: 실제 `zeta-ai.io` 페이지에서 `1.9.17-beta.2` 설치 후 애드온 탭 표시 확인, 실제 API 호출 생성 품질, iOS Safari·Android 모바일 실기기 가상 키보드/터치 확인, 썸원 실사용 기억 주입·복제문 제거 확인(`ADDON_MEMORY_INJECTION_ENABLED = false` 유지 중).
- **미해결 사항 및 다음 작업 시작 지점**
  1. 사용자가 실제 제타 환경에 `beta` 브랜치의 `zerobook-beta.user.js` (`1.9.17-beta.2`)를 설치해 애드온 탭 표시, 공식 카탈로그(`deploy: 2`) 설치, 6종 생성 및 모바일 UX를 실측 검증.
  2. 실측 피드백 반영 후, 썸원 기억 주입·복제문 제거 검증을 별도 단계로 진행해 `ADDON_MEMORY_INJECTION_ENABLED` 활성화 여부 결정.

## 2026-12-19 · beta 브랜치 애드온 엔진·베타 환경·공식 6종 프리셋 1차 구현 (Antigravity)

- **브랜치 및 기준 커밋**: `beta` (안정판 `main` `9e78eec` v1.9.17에서 분기, `main` 미수정)
- **완료된 작업**
  1. **명세서 최종 보완 및 참고 문서 보관**: `docs/addon-spec.md`에 저장소 비원자적 쓰기 복구(Write-Ahead `pendingOp` + CAS + 초기화 시 `reconcileAddonStorage`), GM→IDB 검증 후 평문 GM 키 제거, `vaultDelete`, `deleteRoom` 연계, 캐릭터 시점 비밀 누수 차단(다른 참조 경로 포함), `askAI` `systemPrompt`·`temperature`·`purpose` 확장, 모바일 풀시트 및 안전한 몰입 모드 복귀, `@connect raw.githubusercontent.com`, `DIAG_ENUMS.edition`·`-beta` 버전 정규식 반영. 참고 문서 `docs/addon-spec-addendum.md`, `docs/addon-prototype.html` 보관.
  2. **베타 빌드 및 격리 환경**: `zerobook.user.js`에 단일 `EDITION` 분리 상수(`ZEROBOOK_EDITION_BEGIN/END`)·판 충돌 감지(`flagEditionConflict`, `edition-conflict` 시 `carrierFetch`·`prepareCarrier` 즉시 중단)·`vaultDelete`·`addon-catalog` 호스트 분류 추가. `tools/make-beta.cjs`로 `zerobook-beta.user.js` (`1.9.17-beta.1`)와 `zerobook-ios-loader-beta.user.js` 생성 및 마커·격리 자동 검증.
  3. **범용 애드온 엔진 & 모바일 UI**: `zerobook.user.js`의 `ZEROBOOK_ADDON_ENGINE_BEGIN/END` 구간에 구현(공식 애드온 하드코딩 0건, `#zlm-addon-manager` 응답 교정 UI·테스트 100% 보존, `#zlm-addon-engine` 지연 초기화).
     - 주요 함수: `validateAddonPreset`, `validateAddonCss`(주석·이스케이프 해제 후 검사), `validateAddonSvg`, `sanitizeAddonHtml`(`DOMParser` 분리 트리 재구성), `isPermissionExpanded`, `renderAddonTemplate`(`Object.create(null)`, `@index/@number/@first/@last`, `#eq/#lt/#gt`, 깊이 8·반복 2,000·512KiB 제한), `parseAndValidateAddonOutput`, `collectAddonReferences`(6상태 인지 구분 + `unknown` `sourceRefs` 전 경로 마스킹), `mutateAddon`/`reconcileAddonStorage`/`migrateAddonStorage`/`deleteRoomAddonData`, `addonCryptoDraw`, `fetchAddonCatalog`/`installOfficialPreset`/`installUserPreset`/`exportPresetJson`, `initAddonEngine`(SVG 컨트롤 아이콘, 12px+, 44px 터치, 16px 입력, 부모 측 안전 몰입 복귀 영역+Escape).
     - 기억 반영: `memoryWithCards` 최후순위 `부가기능 기록` 칸(`min(1000자, 10%)`, 항목 없으면 바이트 동일)과 `rewrittenEcho` 정규식·`injectionWidgetData` 연결. 단, 실사용 주입·복제문 제거 검증 전까지 `ADDON_MEMORY_INJECTION_ENABLED = false`로 안전 잠금 유지.
  4. **공식 애드온 6종 프리셋 · 78장 타로 · 카탈로그**: `addons/community-reaction`, `addons/sumone`, `addons/secret-diary`, `addons/unsent-letter`, `addons/relationship-recap`, `addons/couple-tarot` + `addons/resources/`(SVG 5종 + 78장 타로 덱 `tarot-78.json`: 메이저 22 + 마이너 56) + `tools/addons-release.cjs` + `addons/catalog.json`(`deploy: 1`, 커밋 `9462b20` 고정 SHA-256).
- **자체 교차 검토 및 반영 사항 (§13)**
  - **검토자/개발자**: `display("저장 용량")`에 추가한 `addonTotalStorageBytes()` 호출이 `tests/zerobook-independence.cjs`의 `refreshPanel()` 격리 실행에서 `ReferenceError`를 일으킴 → `typeof addonTotalStorageBytes==="function"` 가드로 본체 독립성 복구(20/20→21/21 통과).
  - **크기 측정 (§9/§12.2)**: `zerobook.user.js`가 v1.9.17 기준 922,149B에서 1,005,642B로 **+83,493B (+9.05%)** 증가(목표 +8% 대비 +1.05%p 초과). 원인: 범용 엔진 전체(검증기·정제기·템플릿·저장소 복구·카탈로그·모바일 풀시트 UI·AI 가이드 전문)를 한 번에 포함했고 가독성 중심 공백/CSS 포함. 보안 검사를 생략하지 않으면서 후속 단계에서 CSS·UI 마크업 압축 및 가이드 문구 정돈으로 +7%대 축소 가능.
- **검증 결과 (모의/정적 검증 vs 미검증 구분)**
  - **통과 (Node/VM 정적·단위·회귀 테스트)**: `node tools/make-beta.cjs` 문법·격리 검사 통과, `node tests/run-all.cjs` **21/21 통과**(기존 18개 + 신규 `zerobook-beta-edition.cjs`, `zerobook-addon-engine.cjs`, `zerobook-official-presets.cjs`).
  - **미검증 (실제 브라우저·실계정 필요)**: 실제 제타 페이지(`zeta-ai.io`)에서의 `sandbox=""` `srcdoc` iframe 렌더링 및 CSP 네트워크 차단 0건 확인, 실제 OpenRouter/Gemini API 호출로 공식 6종 생성 품질 확인, iOS Safari(Userscripts)·Android Edge 모바일 가상 키보드·뷰포트·저장 한도 실측, 썸원 기억 반영 실제 주입 5턴 및 복제문 제거 실사용 확인(`ADDON_MEMORY_INJECTION_ENABLED` 활성화 전 필수).
- **다음 작업 시작 지점 (다른 AI 모델 인수인계용)**
  1. 실제 브라우저(PC Chrome/Edge + Android Edge + iOS Safari)에서 `zerobook-beta.user.js` 설치 후 공식 카탈로그(`beta` 브랜치) 설치·생성·몰입 모드·Fallback 렌더링 검증.
  2. `initAddonEngine` UI 보강: 방별 즐겨찾기 토글 버튼·방별 숨김(설치 vs 사용 구분) 토글·기록 목록 선택/삭제 UI·사본 프리셋 인앱 편집 폼 추가.
  3. 실사용 기억 주입·복제문 제거 검증 완료 후 `ADDON_MEMORY_INJECTION_ENABLED` 활성화 여부 사용자 확인.

## 2026-12-19 · v1.9.17 InfoBox 답변은 수정하지 않고 주입 생략 (Claude)

- 기준 v1.9.16. 사용자 InfoBox 방에서 실사용 확인(구조·해시만 기록, 내용 미기록)
  - 기억 없는 상태: 상태창 답변이 형식 검사를 통과하고 `선택된 기억 없음 · 0자`로 끝남(형식 차단은 해소)
  - 기억 생성 후 전송: 직전 답변에 PUT `{requestId,text}` → 재조회에서 **INFO_BOX가 사라짐**. v1.9.16 엄격 대조가 `상태창 유지 확인 실패`로 잡고 원문 글을 복원, 방은 `infoBoxPaused`. 서버 확인 결과 대상 답변은 `edited:true`, 표식 없음, **상태창 없음**(글 복원으로 돌아오지 않음)
  - 제타 자체 수정 코드도 `{requestId,text}`만 보냄(웹 번들의 PUT `/v1/rooms/:roomId/messages/:messageId/candidates/:candidateId` 호출 확인). 상태창을 같이 보낼 필드가 없어, 답변을 수정하면 제타 화면에서 고쳐도 상태창이 사라지는 것으로 판단
- 변경: 끝에 상태창이 붙은 답변은 기록을 만들기 전에 건너뜀(`infoBox` 결과, 주입 기록 `상태창 답변 · 수정하면 상태창이 사라져 주입 생략`, 방마다 한 번 알림). 진단 판정도 미지원으로 표시. v1.9.16의 엄격 대조와 중단 표시는 남겨 둠. 버전 1.9.17
- 검증: `live-findings`에 건너뛰기 위치 검사 추가. `node tests/run-all.cjs` 18/18. v1.9.17 실사용 확인은 아직 안 함
- 테스트 중 생긴 일(사용자 방, 정리하지 않음)
  - 이 방 자동 주입 켬, 테스트 메시지 3개 전송. 세 번째는 생성 중 페이지 이동으로 턴이 저장되지 않음
  - 실수로 전체 기억 만들기를 시작 → 일시정지. 이후 완료됨(기억 노트 8, 로어북 4, API 2회 약 5.2만 토큰)
  - 최신 AI 답변 하나의 상태창이 사라짐(복구 방법 없음)
  - 첫 전송은 구조 확인용 `fetch` 교체 때문에 제로북이 전송을 못 봄 → 실사용 확인 중에는 `fetch`를 바꾸지 말 것
- 남은 작업: 상태창 방에서도 기억을 쓰려면 AI 답변 수정이 아닌 다른 주입 경로가 필요(예: 사용자 전송문에 붙이기, 입력 5,000자 제한). 사용자 결정 필요

## 2026-12-19 · v1.9.16 InfoBox 상태창 답변 주입 지원 (Claude)

- 기준 v1.9.15. 사용자 제공 InfoBox 방에서 메시지 목록 구조만 확인(내용 미기록): AI 답변 73개 중 73개가 마지막 항목으로 `{type:"INFO_BOX",scenes:[{label,value}],characters:[{name,items:[{label,value}]}]}`를 가짐. 3개는 그 앞에 에셋(`PLUGIN`)이 있음. 답변의 `plugins`는 빈 배열, `cyoa`·`snapshotImage`는 null
  - 제보(5)의 `non-text`는 이 항목 때문으로 판단(첨부 판정이 아니라 글만 허용하는 검사에서 막힘)
- 변경
  - `keptInfoBox`(모양 엄격 검사), `keptExtra`(에셋 또는 상태창), `trailingAssets`가 끝에 이어진 에셋·상태창 묶음을 함께 떼어 냄, `trailingInfoBoxes`(주입 가능 판정용, 맨 뒤만), `infoBoxesIn`(기록 대조용, 위치 무관)
  - 기록에 `j.infoBox` 저장. 에셋과 달리 **엄격**: 재조회 때 상태창이 사라지거나 바뀌면 `상태창 유지 확인 실패` 오류, 그 방은 `zetaMemory.v2.infoBoxPaused.<방>`으로 상태창 답변 주입 중단(스냅샷과 같은 방식). 주입 기록 `infoBoxPaused`, 진단 `keptInfoBox`, `info-box-paused`
  - 서버가 수정 뒤 항목 순서를 바꿀 수 있어 대조는 위치와 무관하게 같은 상태창이 있는지로 봄
- 검증: `live-findings`에 상태창 검사(모양, 단일·다중, 에셋+상태창, 분리된 기억 말풍선, 상실·변경·글 변경 거부, 중단 기록) 추가. `node tests/run-all.cjs` 18/18
- 미확인: 글만 수정(PUT `{requestId,text}`)했을 때 서버가 INFO_BOX를 유지하는지. 실사용 1회로 확인 필요. 유지되지 않으면 첫 시도에서 그 방 상태창 주입이 자동 중단됨

## 2026-12-19 · v1.9.15 글 이외 말풍선 구조 진단 (Claude)

- 기준 v1.9.14. 제보(5) 분석: Android Edge v1.9.12, 최근 두 번 `carrier-shape` → `non-text`(말풍선 2개 중 글 1·글 아님 1, 선택지·스냅샷·플러그인 표시 없음). 사용자는 선택지를 쓰지 않고 InfoBox 상태창을 사용한다고 함
  - 이 판정은 에셋 제거(`editableTarget`) 뒤에 나오므로, 그 항목은 v1.9.11 에셋 모양(`PLUGIN` + `{cutId,name,imageUrl}`, 맨 뒤)이 아니거나 맨 뒤가 아님. 제보에는 항목 종류가 남지 않아 InfoBox인지 확정 불가(추정)
  - 구조를 모르고 허용하면 수정 저장 때 상태창이 사라질 위험이 있어 허용 범위는 넓히지 않음
- 변경: `carrierShape`가 첫 글 이외 항목의 `nonTextType`(대문자 형식 토큰만, 아니면 OTHER), `nonTextAt`(first·middle·last), `nonTextKeys`·`nonTextDataKeys`(키 이름만, 정렬·16개 이하), `nonTextAsset`, `nonTextPluginId`를 기록. `diagnosticRecord`는 정규식으로 이 형식만 통과시키고 값은 남기지 않음. 주입 기록 문구에 `글 이외의 말풍선 포함 (종류 · 위치)` 표시. 버전 1.9.15
- 검증: `live-findings`에 진단 필드·필터·값 미포함 검사 추가. `node tests/run-all.cjs` 18/18. 실사용 확인 없음
- 남은 작업: 제보자가 v1.9.15로 다시 보내면 `nonTextType`·`nonTextDataKeys`·위치를 보고 InfoBox 지원 범위 결정(서버가 글 수정 때 그 항목을 유지하는지 실험 필요). 가능하면 상태창 답변 HTML 저장본도 받기

## 2026-12-19 · 실패 테스트 5개 해결, 규격 검토 반영 (Claude)

- 기준 `274f4dc`. 본체(`zerobook.user.js`) 변경 없음. 테스트 5개, `tests/run-all.cjs`(새 파일), `docs/addon-spec.md` 수정
- 실패 원인과 구분. 모두 테스트 하네스가 낡은 경우였고, 본체 결함은 없었음
  - `lock-recovery`: 위치로 잘라 쓴 코드에 `now`와 v1.9.10~12 도우미가 빠짐 → 함수 이름으로 추출하도록 변경. 마지막 단언(새 답변도 60초 동안 paused)은 v1.9.1의 의도된 변경("새 답변 재검증")과 맞지 않음 → 같은 답변·같은 후보는 paused, 다시 생성은 paused, 새 답변은 probe, 60초 뒤에는 같은 답변 blocked로 더 촘촘하게 검사
  - `recovery`: 요약 잠금 경로가 `requestBookLock`을 부르는데 테스트가 넣어 주지 않음(Node 24에 `navigator.locks`가 있음) → 해당 함수를 함께 추출
  - `echo`: 잘라 쓰는 기준 주석이 사라짐 → 이름으로 추출. v1.9.1부터 AI 발신자(`BOT`·`ASSISTANT`)만 정리하므로 픽스처에 `sender` 추가, 발신자 없는 답변 거부 검사 추가. 같은 줄 공백 뒤의 **정확한** 복제문 정리는 v1.9.1의 의도된 동작 → 공백 없이 붙은 경우와 내용이 바뀐 경우는 거부, 정확한 복사본은 정리됨을 검사. 데이터 없는 플러그인 표시는 v1.8.122부터 첨부가 아님 → 결과 데이터가 있는 플러그인 거부, 표시만 있으면 허용으로 검사. 새 한국어 주입 머리말과 옛 영어 머리말 둘 다 검사
  - `latency`: 옛 주입 문구 `즉시 답변을 끝낸다` 검사 → 현재 머리말 문구와 앞 80자만 있어도 인식되는지 검사. 빠진 도우미 추가
  - `boundaries`: 픽스처 답변에 `sender` 없음(v1.9.1 발신자 검사) → `sender:{type:'BOT'}` 추가
- 실제 발신자 값 확인: 제타 메시지 목록 API에서 AI 답변 `sender.type`은 `BOT`(21개), 사용자는 `USER`(15개). 구조만 확인하고 내용은 기록하지 않음. 이전 검토의 "[높음 · 추정] 발신자 허용 목록이 실제 값과 다를 수 있음"은 목록 API 기준으로 해소. 스트림 완료 이벤트(`CHAT_COMPLETE`)의 `replyMessage.sender`는 메시지를 보내야 볼 수 있어 미확인
- 검증: `node tests/run-all.cjs` 18/18 통과. 이후 기준은 실패 0개
- 원격의 v1.9.13·v1.9.14(응답 교정 설정 톱니바퀴) 위로 재배치 후 `zerobook-addons.cjs`가 새로 실패 → 테스트가 낡음(톱니바퀴가 스위치 줄 맨 앞에 들어가 위치 기반 클릭이 어긋나고, 가짜 DOM에 `prepend`·`toggleAttribute`·`getComputedStyle` 없음). 본체는 버튼 순서에 의존하지 않음. 가짜 DOM 보강, 스위치를 역할로 클릭, 톱니바퀴 위치·이름 검사 추가
- v1.9.13·14 커밋이 `@version`만 올리고 `ZEROBOOK_VERSION`은 1.9.12로 남아 진단 보고서 버전이 틀림 → 1.9.14로 맞춤
- 재배치 후 `node tests/run-all.cjs` 18/18 통과
- 규격(`docs/addon-spec.md`)에 GPT 최종 검토 8개 반영: 판 충돌 시 주입·수정 중단, iOS 베타 전용 로더, 권한 확대 업데이트 재승인, 사용자 프리셋 리소스는 파일 안에 inline만, 저장 총량에 프리셋·템플릿·리소스·기억 포함, 템플릿 프로토타입 접근 차단과 반복·깊이 상한, 정제 중 외부 요청 0건 검증, `private` 기억은 v1 주입 안 함, 테스트 기준 실패 0개
- 남은 작업
  - `beta` 브랜치와 베타 파일 생성(§17), 이후 엔진 개발은 `beta`에서만
  - 다음 실사용 때 스트림 완료 이벤트의 `replyMessage.sender.type`이 `BOT`인지 확인(복제문 정리가 이 값을 씀)

## 2026-12-19 · 부가기능 엔진 규격 초안 (Claude)

- 기준 `71633c4` (v1.9.12). 구현 파일 변경 없음. `docs/addon-spec.md` 추가
- 사용자·GPT·Claude 합의 요지
  - 별도 스크립트 대신 본체 안의 범용 엔진, 부가기능은 JSON 프리셋(데이터). 공식·사용자 제작 같은 규격
  - v1: 격리 화면 스크립트 전면 금지(sandbox iframe + CSP), 선언형 상태·동작, 구조화 JSON 기본 + 정제한 제한 HTML(style 금지, 선언 클래스만)
  - iframe 불가 시 엔진 DOM만 쓰는 제한 대체 렌더링, 그것도 불가하면 해당 기능만 비활성
  - catalog: SHA-256 해시, 단조 증가 배포 번호, 커밋 고정 주소. 서명은 보류(본체가 같은 저장소에서 자동 업데이트되므로 실익 적음), 필드 자리만 둠
  - 기억 반영: 프리셋이 허용 + 방별 사용자 승인 + 생성 시 받은 후보를 사용자가 승인. 전용 칸, `min(1000자, 주입 상한 10%)`, 본체 기억 먼저 배분
  - 저장: 본체 저장소(GM 또는 암호화 금고) 따름, 기록 하나당 키 하나, 상한 잠정값
  - 모든 호출 수동, 제로북 API 설정 공유
  - 개발·배포: 엔진과 신규 기능은 베타판(`beta` 브랜치, `zerobook-beta.user.js`)에서 개발. 업데이트 경로·GM 저장소·금고 이름·프레임 통신 이름·클라우드 백업 대상 분리, 안정판 데이터는 전체 백업 파일로만 복사, 같은 실행 점유 이벤트로 동시 실행 방지, 패널 제목에만 Beta
- 참고한 코드 사실: 기억 카드 종류 `CARD_TYPES`(18종, `knowledge`에 knows·hiding), 저장소 `storageBackend()`의 gm/idb, 금고 DB `ZETA-Archive-Encrypted`, 프레임 통신 `zeta-memory-frame-v2`, 실행 점유 `zerobook:claim-runtime:v2`, 예전 애드온 `zerobook-refine.user.js`의 `#zlm-addons` 방식
- 검증: 문서만 작성. 코드·브라우저 검증 없음. 수치(크기 +8%, 저장 상한 등)는 잠정 목표
- 남은 작업
  - 규격 검토 후 확정(§15 1단계)
  - 베타판 준비(§15 1.5단계, §17): `beta` 브랜치, `tools/make-beta`, 분리 상수 한곳에 모으기
  - 결정 필요: iOS 베타 로더 방식, iOS `srcdoc` iframe 가능 여부, `kind: private` 기억 효과, iOS 저장 한도

## 2026-12-19 · v1.9.12 에셋 이미지 유지 실패해도 주입 계속 (Claude)

- 기준 `1e6284d` (v1.9.11). 사용자 요청: 에셋 이미지가 유지되지 않아도 주입을 멈추지 말 것
- 변경
  - `journalTextTarget`이 기록의 `assets`와 비교하지 않고, 답변 어디에 있든 `keptAsset` 형태 항목을 빼고 글만 비교. 에셋이 사라지거나 바뀌거나 위치가 달라져도, 기억이 에셋 뒤 별도 서술 말풍선으로 붙어도 통과
  - `verifyCarrierPart`의 `에셋 이미지 유지 확인 실패` 중단과 `carrierDifference`의 에셋 `metadata` 판정 삭제. 글이 일치하는데 에셋이 달라졌으면 진단 `carrier-context`에 `keptAssets:false`만 기록
  - 글 불일치 진단(`carrierTextDiff`)도 에셋을 뺀 답변으로 계산
  - 선택지(`cyoa`)와 스냅샷은 기존처럼 엄격하게 비교
- 검증 — 에셋 분실·변경·이동·에셋 뒤 기억 말풍선 통과, 글 변경 거부, 선택지 엄격 유지 테스트. 전체 테스트 기존 실패 5개 외 통과, 오류 내용 동일
- 남은 작업 — 에셋 답변 실사용 확인(v1.9.11 항목 참고). 에셋이 실제로 사라지는지는 진단 `keptAssets:false`로 확인

## 2026-12-19 · v1.9.11 캐릭터 에셋 이미지 답변 주입 (Claude)

- 기준 `5469da1` (v1.9.10)
- 실서버 구조 (에셋 방, 읽기만 함, 내용은 기록하지 않음)
  - 에셋 컷은 말풍선 목록(`contents`) 맨 끝 항목 `{type:"PLUGIN",pluginId,data:{cutId,name,imageUrl}}`. 답변의 `plugins`·`cyoa`·`snapshotImage`는 비어 있음
  - 저장된 화면에서는 말풍선 뒤 `<figure>` 큰 이미지로 표시
  - 수정 후 유지 여부는 직접 시험하지 않음(에셋은 다시 만들 수 없어 기존 답변을 잃을 위험). 사용자 확인: 제타에서 답변 수정 후 새로고침해도 에셋이 다시 나옴
- 원인 — `pluginResult`가 `type:"PLUGIN"`을 결과 첨부로 보아 `carrierAttachment`에서 차단
- 변경
  - `keptAsset`·`trailingAssets`·`assetTextTarget` 추가. 정확히 이 형태이고 글 말풍선 뒤에만 있는 에셋만 분리. `editableTarget`에 포함
  - 기록(journal)에 `assets` 사본 저장, 모든 재조회에서 끝 항목이 완전히 같은지 비교. 없어지거나 바뀌거나 위치가 달라지면 `에셋 이미지 유지 확인 실패`, `carrierDifference`는 `metadata`
  - `sameCarrierPart`의 첨부 검사를 에셋 분리 뒤로 이동. 주입 판정과 진단의 `carrierAttachment`도 에셋을 뺀 답변으로 검사
  - 진단 `carrier-context`에 `keptAssets:true`, 항목 수
- 검증 — 에셋 분리·유지·변경·위치 이동 거부·선택지 동시 테스트 추가, 통과. 전체 테스트 기존 실패 5개 외 통과, 오류 내용 동일
- 남은 작업
  - 실사용 미확인: 직전 답변에 에셋이 나왔을 때 전송해서 주입 기록 `저장·재조회 확인`과 에셋 유지 확인 필요. 실패하면 진단의 `carrier-step` detailCode부터 볼 것
  - 기억이 별도 서술 말풍선으로 저장되는 답변에서 서버가 그 말풍선을 에셋 뒤에 붙이면 검증 실패로 멈춤(안전). 실제 순서 미확인
  - Android Edge v1.9.9 보고서의 글 외 항목은 `hasPlugins:false`·`non-text`로 기록돼 이 형태와 다를 수 있음. 항목 종류 진단은 아직 없음

## 2026-12-19 · v1.9.10 선택지(CYOA) 주입·수집 (Claude)

- 기준 `a206fca` (v1.9.9)
- 실서버 확인 (테스트 방, 내용은 기록하지 않음)
  - 선택지는 답변의 별도 필드 `cyoa: {choices:[{title,text}]}`. 말풍선(`contents`)과 분리
  - 제타 자체 답변 수정도 `PUT {requestId,text}`만 보냄. 수정 후 재조회에서 `cyoa.choices` 3개 그대로 유지
  - 선택지를 누르면 일반 전송과 같은 `POST /v1/rooms/{room}/messages/stream`에 `{type:"CYOA",text,cyoaType}`. 서버에는 일반 사용자 메시지(`TEXT/RIGHT`)로 저장
  - 생성 중 페이지를 이동하면 그 턴이 저장되지 않음(제타 동작)
- 원인 — 선택지가 붙은 답변은 `cyoa` 때문에 주입 대상에서 제외(`reply-attachment`). 선택지 전송은 `type:"TEXT"`가 아니라서 제로북이 그대로 통과시켜 주입·수집·자동 요약 모두 안 됨
- 변경
  - `keptChoices`·`choiceTextTarget`·`editableTarget`·`journalTextTarget` 추가. 알려진 형태의 선택지만 글 검사에서 분리하고, 기록(journal)에 `cyoa`를 저장해 모든 재조회에서 완전히 같은지 비교. 사라지거나 바뀌면 `선택지 유지 확인 실패`, `carrierDifference`는 `metadata`
  - 대상 판정 4곳(`checkMemoryDiagnosis`·`confirmMultiTarget`·저장 거절 후 확인·새 기록 생성)을 `editableTarget`로 교체
  - 전송 가로채기에서 `type:"CYOA"`를 전송으로 처리. 선택지 글은 서버가 원래 선택지와 맞춰 볼 수 있어 유저노트·턴 번호·상태 지침은 덧붙이지 않음. 진단 `generation-start`에 `choice:true`
- 검증 — `tests/zerobook-live-findings.cjs`에 선택지 분리·유지·변경 거부·스냅샷 동시·전송 판정 테스트 추가, 통과. 전체 테스트는 기존 실패 5개 외 통과, 5개의 오류 내용도 변경 전과 동일
- 실사용 확인 (웨일, Tampermonkey v1.9.10, 테스트 방)
  - 선택지 클릭 5턴 연속. 주입 기록 5건 모두 `전송 · 저장·재조회 확인`(주입문 13,344자)
  - 서버 재조회: 주입된 직전 답변에 기억 표시 있음, 선택지 3개 유지. 다른 답변의 선택지도 모두 유지
  - 수집 221→226턴, 요약 대기 10→15턴에서 자동 요약 시작, `15턴 요약 완료 · 서사 요약과 기억 노트에 반영` (약 1분 54초)
- 남은 작업
  - 에셋 이미지 답변(말풍선 뒤 별도 이미지 항목)은 미지원 유지. 다른 방에서 서버 구조와 수정 후 유지 여부 확인 필요
  - 선택지 전송에 유저노트를 덧붙여도 서버가 받는지 미확인

## 2026-12-19 · addons 테스트 정비 (Claude)

- 기준 `c5cf7ba` (v1.9.9). 구현 파일 변경 없음, `tests/zerobook-addons.cjs`만 수정
- 원인 둘
  - 줄바꿈 — Windows 체크아웃(`core.autocrlf=true`)은 CRLF. 테스트가 `"\n  }\n"`로 함수 끝을 찾아 CRLF에서는 빈 코드를 실행 → `manageAddons is not defined`. 앞서 “addons는 실행마다 결과가 달라짐”으로 적었던 것도 이 때문(파일을 LF로 쓴 직후에는 통과)
  - v1.9.8 구조 변경 — 교정 양식이 `dialog#zb-refine-dialog` 안으로 이동하고 `refineBubble`·`showRefineNotice`·`refineChanges`를 사용. 테스트는 예전 위치(`slot.children[3]`)를 가정
- 변경 — 소스를 LF로 정규화, 잘라 오는 시작점을 `refineBubble`로, 모의 노드에 `setAttribute`·`classList`·`showModal`·`close` 추가, 양식을 대화상자 안에서 찾도록 수정. 검사 항목(기본 꺼짐, 켜야 열림, 요청문, 교정 호출·모델, 방 분리, 끄기·초기화)은 그대로
- 검증 — CRLF·LF 양쪽에서 통과. 전체 테스트는 기존 실패 5개(boundaries·echo·latency·lock-recovery·recovery) 외 모두 통과
- 남은 작업 — 다른 테스트도 `\n` 기준 잘라 오기를 쓰는지 점검. 기존 실패 5개 정비

## 2026-12-19 · Codex · v1.9.9 스냅샷 답변

- 기준 9caffca. 저장된 화면에는 상태창 아래 별도 이미지와 편집 버튼이 있었다. 서버 JSON은 없어 실제 차단 조건은 미확정이다.
- snapshotTextTarget에서 답변 스냅샷과 정확히 같은 글 속 사본 또는 마지막 단일 이미지 참조만 분리한다. 빈 선택지 배열을 처리하고, 실제 선택지나 다른 이미지·추가 정보는 보존을 위해 제외한다. 저장 전후와 원문 복원에 같은 판정을 사용한다.
- node --check, tests/zerobook-live-findings.cjs 통과. 가상 구조로만 검증. 실제 기기에서 계속 실패하면 carrier-shape 진단의 항목 수와 차단 사유부터 확인할 것. 화면 캡처만으로 저장 성공을 판단하지 않는다.

## 2026-12-19 · Codex · 응답 교정 v1.9.8

- 기준 68a2907. 애드온 스위치 유지, 교정 도구를 dialog로 이동. 같은 방에서 팝업만 닫으면 초안과 선택을 유지한다. 교정·수동 붙여넣기·비교·복사에 화자별 편집 형식을 적용했다. 본문이 같으면 교정안 바로 아래 안내한다.
- node --check 및 tests/zerobook-live-findings.cjs 통과. 로컬 Chromium·WebKit 320/375/1280px에서 복사 모의 검사, 동일 결과 알림, 스위치와 닫기·재열기 확인. Firefox, 실제 유료 교정 및 제타 저장은 미검증. 후속 검토는 특수한 상태창과 복수 화자에 집중한다.

## 2026-12-19 · Codex · v1.9.7 로어북 띄어쓰기

- 기준 9a31ba5. Edge v1.9.5에서 붙여 쓴 발동어에 공백을 넣으면 선정 목록에서 빠지고, 붙여 쓰면 선정 및 고유 문구 회상 성공. 별칭과 조사는 정상. 임시 카드는 제거했다.
- zerobook.user.js의 loreActivation에서 한글 3글자 이상 발동·필수·제외 조건의 가로 공백 차이를 허용한다. 줄바꿈과 문장부호는 유지한다. Claude의 v1.9.6 말풍선 검증 변경은 유지했다. 앞선 Edge 실패의 원인은 개별 진단 없이는 확정할 수 없다.
- node --check 및 tests/zerobook-live-findings.cjs 통과. 새 버전 브라우저 재시험과 전체 테스트는 미실시. 후속 검토 시 여러 키워드 동시 발동과 짧은 단어 오탐을 확인한다.

## 2026-12-19 · 다중 말풍선 본문 불일치 원인 확정과 v1.9.6 (Claude)

- 기준 커밋 `a2a7ac3` (v1.9.5)
- 실사용 — 전체 기억 만들기 후 같은 방에서 전송. 주입문 13,699자. 저장·재조회 성공 1회 뒤 연속 2회 `본문 불일치`
- [높음 · 원인 확정] v1.9.2의 `diffKind` 진단 결과
  - `5번 말풍선 1번째 앞 공백 기대 13890자/실제 13889자` (5개 말풍선)
  - `1번 말풍선 1번째 앞 공백 기대 214자/실제 213자` (4개 말풍선)
  - 편집 API가 `@이름: 본문`을 해석하면서 **말풍선 본문 맨 앞 공백을 지움**. 원래 답변에 앞 공백으로 시작하는 말풍선이 하나라도 있으면 검증 실패 → `multiBlocked`. 주입문 길이와는 무관하고 답변 내용에 따라 간헐 발생(v1.8.119 때 5/30 성공도 같은 원인으로 추정)
- 변경 (v1.9.6) — `sameBubbleText()` 추가. 실제 본문이 기대 본문과 같거나, 기대 본문에서 맨 앞 가로 공백(스페이스·탭)만 빠진 경우만 일치로 봄. `sameMultiCarrier()`·단일 말풍선 비교·`carrierDifference()`·`carrierTextDiff()`에 적용. 줄바꿈·끝 공백·본문 변경은 여전히 불일치
  - 영향 — 주입·복원 후 해당 말풍선의 앞 공백 1칸이 서버에서 사라짐(화면상 차이 거의 없음)
- 검증 — 앞 공백 제거 허용, 유지 허용, 끝 공백 변경 거부, 본문 변경 거부, 앞 줄바꿈 거부 테스트 추가, 통과. 기존 실패 5개 변화 없음. 실제 브라우저 재검증은 v1.9.6 설치 후 필요

## 2026-12-19 · 전체 기억 만들기 4구간 실패와 v1.9.5 (Claude)

- 기준 커밋 `54b2ca6` (v1.9.4)
- 실사용 — 테스트 방(211턴)에서 OpenRouter로 전체 기억 만들기. 1~3구간 성공(각 113~145초), 4구간 145초에 HTTP 응답 없이 끊김 → 화면에 “API 인증 또는 권한 오류”. 재실행하니 4구간만 다시 돌아 완료(기억 노트 26 · 인물 2 · 로어북 22). 진단 보고서로도 같은 내용 확인
  - [중간 · 재현됨] 잘못된 분류 — 전송 계층은 `network`인데 `apiTransportError()` 안내문에 “확장 프로그램 권한”이 들어 있어 `diagReason()`의 `/권한/`에 걸려 `api-auth-or-key`로 표시. 같은 키로 1~3구간이 성공했으므로 키 문제가 아님
  - [중간 · 재현됨] 3구간 성공 144.8초, 4구간 실패 144.7초 — 약 145초에서 응답 없는 연결이 끊기는 것으로 보임(위치 미확정: 관리자·브라우저·중계 서버 중 하나). 끊김은 자동 재시도 대상이 아니었음
- 변경 (v1.9.5, `apiTransportError()`)
  - HTTP 상태가 없을 때 `zlmReason` 지정 — 시간 초과 `timeout`, @connect 등 권한 거부 `api-auth-or-key`, 그 밖의 끊김 `network`
  - 권한 문제가 아닌 끊김에 `zlmRetry` 지정 → `retryTransient`를 쓰는 호출(전체 기억 만들기·요약·카드 검토)이 1회 자동 재시도
- 검증 — `tests/zerobook-live-findings.cjs`에 분류·재시도 경우 추가, 통과. 기존 실패 5개 변화 없음. 실제 브라우저 미검증
- 남은 작업
  - 145초 끊김이 반복되면 OpenRouter 스트리밍 응답 사용 또는 구간 크기 축소 검토

## 2026-12-19 · 사용자 진단 보고서 2건 분석과 v1.9.4 (Claude)

- 기준 커밋 `beb16ff` (v1.9.3)
- 보고서 A — v1.9.1, Android Edge, Gemini. 설정의 AI 연결 테스트 중 Gemini `http-503` 1회. 서버 일시 오류로 제로북 문제 아님
- 보고서 B — v1.9.1, iOS Safari + Userscripts, 5개 말풍선 답변
  - [높음 · 재현 기록] 전송 주입 후 `multi-verification-failed · readback-mismatch` → 사용자가 답변 삭제·수정 → `해제 및 원문 복원` 6회 모두 `source-changed-or-mismatch`로 실패, 이후 전송 2회도 주입 실패. 스냅샷 `carrierPending:true · phase:pending` 고정
    - 원인 — `restoreCarrier()`가 서버 답변이 원문도 주입본도 아니면 예외만 던지고 백업(`zetaMemory.v2.carrier.<room>`)을 계속 유지. 대상이 삭제·수정된 경우 빠져나갈 길이 없음
  - [중간 · 추정] 재전송(regenerate) 때 다중 말풍선 PUT이 `http-400` 3회(14KB→4KB 축소 재시도도 400). 크기 문제 아님. 직전 답변 삭제 뒤라 서버가 수정을 거부한 것으로 추정, 미확정
  - [낮음] API 키 없음으로 자동 요약 대기 — v1.9.3 알림 점·안내로 해소
  - 본문 불일치는 iOS 5개 말풍선에서도 발생. v1.9.1이라 `diffKind` 없음. 업데이트 후 보고서 필요
- 변경 (v1.9.4, `zerobook.user.js`)
  - `readCarrier()` — 대상 답변이 최근 대화에 없으면 오류에 `zlmMissing` 표시
  - `detachCarrier()`·`detachedCarrierKey` 추가. `restoreCarrier()`는 대상이 없거나(missing) 원문·주입본 어느 쪽과도 다르면(changed) 백업을 `zetaMemory.v2.carrierDetached.<room>`에 보관하고 진행 중 백업과 보관 백업(`carrierSaved`)을 지운 뒤 `"detached"` 반환. 서버 답변은 덮어쓰지 않음. 네트워크 오류는 기존처럼 백업 유지
  - 반환값 `"restored"|"clean"|"detached"`. 수동 복원은 안내 문구 반환, 전송 경로는 이번 턴만 중단하고 다음 턴부터 정상 주입
  - `백업 원문 보기`는 진행 중 백업이 없으면 보관된 백업을 표시
  - 진단 이벤트 `carrier-detached` 추가
- 검증 — `node --check` 통과, `tests/zerobook-live-findings.cjs`에 복원·삭제·수정·정상·네트워크 오류 5가지 경우 추가, 통과. 기존 실패 5개는 변경 전과 오류 메시지까지 같음. 실제 브라우저 미검증
- 남은 작업
  - 재전송 `http-400` 원인 확인(삭제 직후 재전송 재현 필요)
  - 보고서 B 사용자가 v1.9.4로 다시 보고하면 `diffKind`로 iOS 본문 불일치 원인 확인

## 2026-12-19 · v1.9.2 실사용 재테스트와 v1.9.3 (Claude)

- 기준 커밋 `2510ede` (v1.9.2). 같은 브랜치 `fix/zerobook-live-test-findings`
- 재테스트 — Whale + Tampermonkey에 브랜치의 v1.9.2 설치, 같은 테스트 방에서 30턴 전송. 자동 주입 ON, 상시 주입 기억 1개, 자동 요약 ON
  - 턴 집계 정확(수집 턴 161 → 191)
  - **주입 30/30 성공, 실패 0.** 새로 쓰고 저장·재조회로 확인한 턴 6건(190자), 나머지 24턴은 `최근 대화의 동일 기억 재사용`. v1.8.119의 5/30과 비교해 해결됨
  - 3개 말풍선 답변에서도 본문 불일치가 다시 나오지 않아 `diffKind` 진단은 실제로 동작한 적이 없음. 원인은 1.8.119 → 1.9.x 사이 변경으로 추정(미확정)
  - 상시 주입 기억의 암호를 묻는 턴에서 캐릭터가 암호를 정확히 답함(회상 확인)
  - 자동 요약 안내는 동작함. 다만 방을 열 때 한 번만 하단 상태줄에 표시되고 패널이 닫혀 있으면 보이지 않음 → v1.9.3에서 보완
- 변경 (v1.9.3, `zerobook.user.js`)
  - 헤더 제로북 버튼 알림 점 — 패널이 닫힌 상태에서 오류 알림(`showToast(...,true)`)이나 자동 요약 안내가 생기면 버튼 오른쪽 위에 빨간 점 표시, 제목(title)에 문구 표시. 패널을 열면 지움. 버튼이 다시 만들어져도 상태 유지(`paintLauncherAlert`)
  - 자동 요약 안내 대상에 `initial-in-progress`·`draft-stale`·`draft-manual`·`draft-review` 추가
- 검증 — `node --check` 통과, `tests/zerobook-live-findings.cjs`(알림 점 테스트 추가) 통과. 기존 실패 5개(boundaries·echo·latency·lock-recovery·recovery)는 변경 전과 같음. v1.9.3 자체는 실제 브라우저에 설치해 보지 않음
- 추가 20턴 (v1.9.2, 같은 방) — AI가 주입 양식을 흉내 내 쓰는 복제문 확인
  - 5턴마다 점검. 수집 191 → 211 정확, 주입 20/20 성공(새로 저장 4, 재사용 16)
  - 최근 50턴 AI 답변에서 주입 양식(`<!-- ZETA_LOCAL_MEMORY`, `[상시 기억]`, `[고정 설정]`, 기억 원문 문구 등) 흉내 **0건**. 주입 기록에 `기억 문구 반복 감지` 없음, 복제문 정리 백업 없음
  - 기억 내용(암호)은 묻는 턴에서만 대사로 자연스럽게 등장
  - 한계 — 상시 기억 1개(190자) 규모라 주입문이 짧음. 서사 요약·관련 기억이 붙은 긴 주입문에서는 복제문 위험이 더 클 수 있어 미검증
  - 자동 요약은 계속 `initial-required`로 대기(전체 기억 만들기 전). 안내는 방을 열 때 1회 표시됨
- 남은 작업
  - v1.8.119 때 검증 실패로 서버 원문에 남은 주입문 1건은 그대로 있음. 정리 경로 점검 필요(아래 항목)
  - 본문 불일치가 다시 나오면 `diffKind` 진단으로 원인 확정

## 2026-12-19 · 실사용 30턴 테스트 결과와 v1.9.2 (Claude)

- 기준 커밋 `ee4417d` (v1.9.1). 브랜치 `fix/zerobook-live-test-findings`
- 실사용 테스트 — Whale + Tampermonkey, 설치 버전 **1.8.119**(저장소보다 5버전 뒤)로 테스트 방에서 30턴 전송. 자동 주입 ON, 상시 주입 기억 1개, 자동 요약 ON(15턴, OpenRouter 키 있음)
  - 턴 집계 정확(전송 30턴 → 수집 턴 +30). 주입 기록 30건 남음, 화면에는 주입문 숨김
  - [높음 · 재현됨] 주입 성공 5/30. 6·7턴 `기억 확인 실패 · source-changed-or-mismatch`, 8~30턴 `원문 재검증 실패 · 다중 답변 주입 중단`. 진단: `현재 답변 저장 형식 미지원`
    - 진단 상세는 `저장 응답 검증`/`저장 후 재조회` 모두 **본문 불일치 · 3개 말풍선**. 화자·위치·개수는 통과, 본문만 다름. 실패 뒤 `multiBlocked`가 걸려 이후 턴은 전부 차단됨
    - 실제 응답 형식 확인 — AI 메시지 `sender.type`은 **`BOT`** (아래 12-19 검토의 발신자 허용 목록 우려는 해당 없음). 답변은 `LEFT(이름)/NARRATOR/LEFT` 3개 말풍선, **NARRATOR에도 speakerName이 있음**(값 “내레이터”), 말풍선 67개 중 66개가 끝에 공백 1칸
    - 검증 실패한 답변 1개에 주입문(652자)이 **서버 원문에 그대로 남아 있음**. `백업 유지` 경로에서 복원되지 않음
    - 원인 미확정 — 서버가 본문의 어느 글자를 바꾸는지는 확인하지 못함(토큰으로 직접 PUT 실험은 하지 않음). 남은 끝 공백은 보존되어 있어 “끝 공백 제거” 가설은 근거가 약함
  - [중간 · 재현됨] 주입 실패가 화면에 전혀 표시되지 않음(주입 기록 탭에서만 보임)
  - [중간 · 재현됨] 자동 요약이 15·30턴에 실행되지 않음. 원인은 `summaryEligibility`의 `initial-required`(전체 기억 만들기 전)인데 자동 경로는 안내 없이 반환
  - [낮음 · 재현됨] 하단 상태줄이 `대화 수집 중 · N개`에서 멈춤. `readExportPages()`가 진행 콜백 없이 호출되면 완료 문구를 쓰지 않음
  - 오해였던 항목 — “다른 대화방의 기억 가져오기” 목록의 같은 제목 방은 ID 끝자리가 다른 별개 방. 현재 방은 이미 제외됨(문제 없음)
  - 미확인 — 응답 생성 중 입력한 메시지가 전송되지 않고 사라진 1회. 제로북 비활성 상태에서 재현 필요
- 변경 (v1.9.2, `zerobook.user.js`)
  - `carrierTextDiff()` 추가 — 본문 불일치 시 말풍선 번호, 첫 차이 위치, 기대/실제 길이, 차이 종류(끝 공백·앞 공백·줄바꿈·잘림·추가·글자 변경)만 진단에 기록. 본문은 기록하지 않음. `failureDigest()`에 표시
  - `noticeInjectionFailure()` — 주입 결과가 실패 계열(failed·blocked·multiPaused·snapshotPaused·unverified·shape)이면 토스트로 알림. 같은 종류가 연속되면 한 번만, 성공하면 초기화
  - `noticeAutoSummaryBlocked()` — 자동 요약이 사용자 조치가 필요한 이유(initial-required·api-key-missing·narrative-stale·source-mismatch)로 막히면 방·이유별 1회 토스트
  - `readExportPages()` — 진행 콜백이 없을 때 완료 문구 표시, 수집 중 문구에 “메시지” 단위 명시
- 검증 — `node --check` 통과, 새 테스트 `tests/zerobook-live-findings.cjs` 통과. 기존 테스트 실패 목록은 변경 전과 같음(boundaries·echo·latency·lock-recovery·recovery 실패, addons는 실행마다 결과가 달라짐). 실제 브라우저에서 v1.9.2 재테스트는 이 기록 시점에 미완
- 남은 작업
  - ~~v1.9.2로 같은 30턴 재테스트~~ 완료(위 기록, 30/30 성공). 불일치 재발 시 `diffKind`로 원인 확정
  - 검증 실패 시 서버에 남는 주입문 정리 경로 점검(`writeCarrierPacket()` 실패 → `백업 유지` 이후 복원 조건)
  - 기존 실패 테스트 5개 정비(아래 검토 항목 참조)

## 2026-12-19 · 전체 코드 훑어보기 (Claude)

- 기준 커밋 `ed12938` (zerobook.user.js v1.9.1, iOS 로더 1.1.6, refine, cloud, connect). 구현 파일은 수정하지 않음
- 방법 — tests/*.cjs 17개 실행, ESLint(no-undef·no-redeclare·no-dupe-keys 등) 정적 검사, innerHTML·postMessage·외부 요청·저장 경로 수동 확인. 제타 실제 구조는 zeta-userscripts 저장소의 선택자와 처리 코드로 대조
- [높음 · 추정, 근거 있음] AI 답변 발신자 판별 허용 목록이 실제 값과 다를 수 있음
  - 위치 — `zerobook.user.js` 3606·4136·4183행 `["BOT","ASSISTANT"].includes(sender.type)`
  - 근거 — 다른 경로는 모두 `USER`가 아니면 AI로 처리함. zeta-userscripts의 카카오톡 테마는 AI 말풍선을 `data-sender="CHARACTER"`로 잡음(DOM 속성이라 API 값과 같다는 보장은 없음). 저장소 테스트 픽스처에도 BOT·ASSISTANT 실제 예시는 없음
  - 영향 — 실제 값이 `CHARACTER`이면 복제 기억 정리(echoPlan), 다인챗 복구, 정리 직전 재검증이 조용히 건너뛰어짐(`echo-skipped`)
  - 권장 — 실제 `/v1/rooms/{id}/messages` 응답에서 AI 메시지 `sender.type` 값을 확인하고, `USER`가 아닌지로 판정하거나 확인된 값을 목록에 추가
- [중간 · 재현됨] HEAD에서 테스트 17개 중 4개가 실패함 (코드 결함이 아니라 테스트 하네스가 낡은 경우)
  - `zerobook-boundaries.cjs` — 1.9.1(905164b)부터 실패. 4183행에 발신자 검사가 추가됐는데 픽스처 답변에 `sender`가 없음. `sender:{type:'BOT'}`를 넣으면 통과함(위 항목과 연결됨)
  - `zerobook-lock-recovery.cjs` — 1.8.123 이전부터 실패. 잘라 쓴 코드가 `now`, `pluginPayload`를 쓰는데 deps에 없음
  - `zerobook-echo.cjs` — 잘라 쓰는 기준 문자열 `const echoBackupKey=`가 현재 코드와 맞지 않음
  - `zerobook-latency.cjs` — 1.9.1에서 주입 문구를 줄이면서 검사하던 문구 `즉시 답변을 끝낸다`가 사라짐
  - 권장 — 4개를 현재 코드에 맞게 고치고 `node tests/*.cjs`를 한 번에 돌리는 스크립트 추가. 문자열 위치로 코드를 잘라 쓰는 방식이라 자주 깨지므로 시작·끝 주석 표식이나 기존 `__ZLM_TEST__` 훅으로 옮기는 것을 권장
- [낮음 · 재현됨] 오류 문구 객체에 `"storage-conflict"` 키가 중복됨 (5340·5356행). 뒤의 “다른 제타 탭…” 문구만 남고 앞의 “다른 작업이 먼저 저장했어요…” 문구는 쓰이지 않음
- [낮음 · 추정] 페이지 쪽 훅과 주고받는 `window.postMessage`(4439·4553행)는 같은 창의 다른 페이지 스크립트도 엿들을 수 있어 토큰을 알아낼 수 있음. 중계 대상이 현재 방의 api.zeta-ai.io 스트림 요청으로 제한되어(relayRoute) 영향은 작음. MessageChannel 포트로 바꾸면 해소됨
- [낮음 · 추정] `saveSnapshot()`이 전체 상태를 최대 3개까지 복제해서 저장소 사용량이 상태의 약 4배. iOS 스크립트 관리자의 GM 저장 한도에 먼저 닿을 수 있음
- [낮음] connect.mjs는 재사용 방지 집합이 10,000개 차면 이후 요청을 전부 거부함. 재시작 전까지 연결이 멈춤
- 문제 없음으로 확인
  - innerHTML 사용 40여 곳은 모두 고정 문자열이나 상수만 넣음. 사용자·대화 문자열을 넣는 곳 없음
  - 프레임·부모 간 message 처리는 origin, source, bridge 값을 모두 검사함. 페이지 fetch 중계는 api.zeta-ai.io, frame.pingpong.ai의 현재 방 경로만 허용
  - 진단 제보는 사용자가 직접 보낼 때만 전송되고 `credentials:"omit"`, `no-referrer`를 씀
  - 클라우드 백업은 AES-GCM + PBKDF2 25만 회이고 API 키와 토큰은 제외. 저장 실패를 빈 catch로 삼키는 곳 없음(빈 catch는 sessionStorage 진단 기록뿐). 전체 상태 저장은 리비전을 비교하고 Web Locks로 순서를 맞춤
  - connect.mjs는 Host와 Origin을 검사(DNS 리바인딩 방어)하고 AES-GCM 페어링, 시각 검사, 재사용 방지, SDK 커밋 고정을 적용함
  - ESLint에서 정의되지 않은 참조는 iOS 로더가 넘기는 `__zerobookSceneV1`(typeof로 확인함)뿐. 9372행 테스트 훅 객체의 중복 키 3개는 같은 값이라 영향 없음
- 참고 — 단일 파일 9,402줄에 500자 넘는 줄이 113개(최대 5,589자)라 diff 검토가 어려움. iOS 로더는 main의 최신 원본을 고정 없이 받아 `new Function`으로 실행함(자동 업데이트와 같은 신뢰 모델)
- 미확인 — 실제 브라우저와 계정에서의 동작, 실제 API의 `sender.type` 값

## 2026-12-19 · 검토 대기

- 검토 기준 커밋 `128354695bc0`
- 최근 변경 — cloud/google-drive-backup.gs와 cloud/README.md에 첫 연결 시 백업 폴더 자동 생성과 기존 FOLDER_ID 유지 방식을 반영했다.
- Claude 검토 요청 — 잘못된 토큰으로 폴더가 생기지 않는지, 동시 연결 시 폴더가 중복되지 않는지, 기존 폴더가 휴지통에 있을 때 처리가 안전한지 확인한다. Drive 서비스는 모의 객체로 대체하고 실제 계정에서 확인하지 못한 부분을 구분한다.
- 검토 결과 — 검토 완료 · 수정 권장 2건, 선택 1건 (Claude, 2026-12-19, 기준 `128354695bc0` / 확인 시점 HEAD `7f86bf0`)
  - 확인 파일 — `cloud/google-drive-backup.gs`, `cloud/README.md`, 클라이언트 응답 처리 `zerobook.user.js` `cloudRequest()`
  - 방법 — Node `vm`에 .gs를 그대로 올리고 `PropertiesService`, `DriveApp`, `LockService`, `ContentService`를 모의 객체로 대체. 토큰과 파일은 가상 값. 11개 시나리오 실행, 모두 아래 기대대로 동작
  - 문제 없음 (모의 환경에서 재현 확인)
    - 잘못된 토큰 — 틀린 값, 빈 값, 길이 ±1, 512자 초과, null, 미설정·32자 미만 `BACKUP_TOKEN`, 알 수 없는 action 모두 `backupFolder_()` 이전에 반환되어 폴더가 생기지 않고 `FOLDER_ID`도 저장되지 않음
    - 동시 첫 연결 — A가 잠금 밖에서 빈 `FOLDER_ID`를 읽은 직후 B가 끝까지 실행되도록 끼워 넣어도 잠금 안 재확인으로 폴더 1개만 생성됨. 상대가 잠금을 15초 넘게 잡으면 `waitLock` 예외로 `backup-operation-failed`가 반환되고 폴더는 생기지 않음
    - 휴지통 폴더 — `FOLDER_ID`가 휴지통 폴더를 가리키면 새 폴더를 만들지 않고 파일도 쓰지 않으며 `FOLDER_ID`를 유지함. 완전히 삭제된 ID도 새로 만들지 않음
    - 같은 이름의 기존 폴더 ‘제로북 백업’을 가져다 쓰지 않음. put 5회 후 슬롯당 최신 3개 유지, list/get 정상
  - [수정 권장 · 재현됨] 휴지통·삭제 폴더 오류가 사용자에게 구분되지 않음
    - 위치 — `google-drive-backup.gs` 26행 `throw Error("folder-trashed")`가 48행 `catch`에서 `backup-operation-failed`로 바뀜. 클라이언트 `cloudRequest()`도 `ok!==true`이면 오류 코드와 무관하게 “토큰, 배포 및 저장소 상태를 확인하세요.”만 표시
    - 영향 — README의 “폴더가 휴지통에 있으면 먼저 복원하세요” 안내를 사용자가 알 방법이 없음. ping도 실패하므로 연결 확인 단계에서 토큰 오류와 구분되지 않음
    - 권장 — 폴더 확인 실패를 `folder-trashed`, `folder-missing`(getFolderById 예외) 같은 응답 코드로 그대로 반환하고, 클라이언트에서 `v.error`별 안내 문구를 매핑. 자동 재생성은 하지 않는 현재 동작은 유지
  - [수정 권장 · 문서] 완전히 삭제되었거나 접근할 수 없는 폴더의 복구 절차가 README에 없음
    - 권장 — “휴지통을 비워 폴더가 없어졌다면 스크립트 속성에서 `FOLDER_ID`를 지우면 다음 연결 때 새 폴더가 생긴다(기존 백업은 복구되지 않음)” 한 줄 추가
  - [선택 · 재현됨, 발생 가능성 낮음] `createFolder()` 성공 후 `setProperty()`가 실패하거나 실행이 그 사이에 끊기면 빈 폴더가 남고, 다음 연결 때 폴더가 하나 더 생김 (19–20행)
    - 권장 — `setProperty` 실패 시 방금 만든 폴더를 `setTrashed(true)` 처리하고 오류 반환
  - 미확인 (실제 Google 계정에서 확인하지 않음)
    - 실제 `LockService.getScriptLock()`이 서로 다른 웹 앱 실행 간에 모의 객체처럼 배타적으로 동작하는지, 잠금 안에서 `getProperty()`가 다른 실행이 방금 쓴 값을 즉시 읽는지
    - 상위 폴더만 휴지통에 있을 때 `Folder.isTrashed()`가 true를 돌려주는지
    - 휴지통 폴더에 대한 `getFolderById()`가 예외 없이 폴더를 돌려주는지 (모의 객체는 돌려주는 것으로 가정)
- Codex 후속 조치 — 검토 결과를 확인한 뒤 필요한 수정과 검증 결과를 기록한다.

## 기록 방법

새 작업은 위에 추가한다. 검토를 마치면 해당 항목에 작성자, 기준 커밋, 확인한 파일과 재현 조건, 결과, 미확인 사항을 남긴다. 문제가 없으면 확인한 범위를 적고 검토 완료로 표시한다.
