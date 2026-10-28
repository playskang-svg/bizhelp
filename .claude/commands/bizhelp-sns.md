---
description: 비즈헬프 인스타&스레드 동시발행 (@bizhelp.kr). 기본 명령. 인자로 "지금", "상태", "예약 25건", "문구 추가" 등을 준다.
argument-hint: [지금 | 상태 | 예약 N건 | 문구 추가]
---

`bizhelp-threads` 에이전트에게 **스레드와 인스타를 한 번에** 맡겨라. 에이전트 정의의 규칙(계정 확인, 스레드 72분·인스타 4시간 간격, 01~06시 제외, 중복 문구 제외, 링크·이미지 200 확인)을 그대로 따르게 하고, 끝나면 스레드·인스타 각각의 결과(올린 글, 링크, 건너뛴 이유, 확인하지 못한 것)를 보고하게 하라.

- 클라우드: `node scripts/sns-post.mjs --dry-run` 확인 후 `node scripts/sns-post.mjs`
- 로컬: 스레드는 ego-browser 예약, 인스타는 `instagram_autoposting` 스킬

요청: $ARGUMENTS

인자가 비어 있으면 "dry-run으로 둘 다 다음 글 확인 후 발행 준비"로 해석한다.
