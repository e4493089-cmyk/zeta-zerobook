# Zero Lab SVG Icons · License & Attribution

`addons/resources/icons/`의 아이콘은 대부분 Phosphor Icons Duotone 기반이고, 제로랩 대표 아이콘과 공식 앱 3종(`zerolab`·`community`·`tarot`·`loveit`)은 1.11.1부터 아래 "제로랩·공식 앱 아이콘"의 출처를 씁니다. 모든 파일은 외부 리소스·스크립트·필터 없이 `<path>`/`<circle>`만 쓰며, 제로랩 SVG 검증을 통과합니다.

## Phosphor Icons · Duotone

- **아이콘 세트**: Phosphor Icons, Duotone weight (`256×256` 그리드)
- **저작권자**: Copyright (c) 2023 Phosphor Icons
- **원본 저장소**: https://github.com/phosphor-icons/core (`assets/duotone/`)
- **라이선스**: MIT License (전문 아래)

원본은 `fill="currentColor"`에 옅은 면을 `opacity="0.2"`로 그립니다. 여기서는 기능별 듀오톤 색(옅은 채움 + 진한 선)으로 바꿨습니다.

| 파일 | 용도 | 원본 아이콘 | 수정 |
|---|---|---|---|
| `sumone.svg` | 썸원 | `chat-circle` | 색상 변경, 말풍선 안 하트 추가 |
| `recap.svg` | 관계 결산 | `heartbeat` | 색상만 변경 |
| `refine.svg` | 사용자 선택(응답 교정 느낌) | `magic-wand` | 색상만 변경 |
| `fortune.svg` | 사용자 선택(운세) | 없음 · Phosphor 형식(256 그리드, 16px 선)에 맞춰 새로 그린 수정구슬 | 새 작업 |
| `custom.svg` | 사용자 제작 콘텐츠 기본 | `sparkle` | 색상만 변경 |
| `coffee.svg` | 사용자 선택 | `coffee` | 색상만 변경 |
| `diary.svg` | 비밀 일기(기존 설치 호환) | `book` | 색상만 변경 |
| `letter.svg` | 미발송 편지(기존 설치 호환) | `envelope` | 색상만 변경 |
| `music.svg` | 사용자 선택 | `music-notes` | 색상만 변경 |
| `palette.svg` | 사용자 선택 | `palette` | 색상만 변경 |
| `feather.svg` | 사용자 선택 | `feather` | 색상만 변경 |

### MIT License

Copyright (c) 2023 Phosphor Icons

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## 제로랩·공식 앱 아이콘 (1.11.1부터)

도형은 원본 그대로이고, 색만 이전 아이콘의 두 색(옅은 채움 + 진한 색)으로 바꿨습니다.

| 파일 | 용도 | 원본 | 라이선스 |
|---|---|---|---|
| `zerolab.svg`, 툴바·설정 창 플라스크(코드 안) | 제로랩 대표 | Basil Icons `flask-solid` (Craftwork, https://www.figma.com/community/file/931906394678748246) | CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) · 색 변경 |
| 톱니바퀴(코드 안) | 설정 버튼 | Tabler Icons `settings` (Paweł Kuna) | MIT License |
| `loveit.svg` | 러브잇 | Material Symbols `heart-smile-rounded` (Google) | Apache License 2.0 (https://www.apache.org/licenses/LICENSE-2.0) |
| `tarot.svg` | 커플 타로 | css.gg `card-diamonds` (Astrit) | MIT License |
| `community.svg` | 커뮤니티 반응 | Tabler Icons `message` (Paweł Kuna) | MIT License |

css.gg와 Tabler Icons에는 위 MIT License 전문이 각 저작권자(Copyright (c) Astrit, Copyright (c) Paweł Kuna) 이름으로 적용됩니다.

## 이전 아이콘

beta.4~beta.13에서 쓰던 Streamline Plump Color(CC BY 4.0, Streamline/Webalys) 파생 아이콘은 beta.14에서 모두 교체되어 이 디렉터리에 남아 있지 않습니다. 이전 커밋에 고정된 카탈로그를 쓰는 설치본은 그 커밋의 파일을 계속 받을 수 있으며, 해당 파일의 출처는 그 커밋의 이 문서에 적혀 있습니다.
