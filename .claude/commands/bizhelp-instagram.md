---
description: 비즈헬프 인스타 전용 발행 (@bizhelp.kr, 카드 이미지+캡션). 인자로 "지금 1건", "상태", "문구 추가" 등을 준다.
argument-hint: [지금 1건 | 상태 | 카드 추가]
---

`bizhelp-threads` 에이전트에게 **인스타그램만** 맡겨라. 스레드는 건드리지 않는다. 에이전트 정의의 규칙(계정 확인, 4시간 간격, 01~06시 제외, 중복 캡션 제외, 이미지 200 확인)을 그대로 따르게 하고, 끝나면 결과(올린 이미지·캡션, 건너뛴 이유, 확인하지 못한 것)를 보고하게 하라.

- 클라우드: `node scripts/sns-post.mjs --only instagram` (먼저 `--dry-run`)
- 로컬: `instagram_autoposting` 스킬로 `igImage`·`igCaption` 업로드

요청: $ARGUMENTS

인자가 비어 있으면 "dry-run으로 다음 인스타 글 확인 후 발행 준비"로 해석한다.
