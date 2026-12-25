# 배포: Cloudflare Pages 한 곳

화면(앱·일간 찾기)과 편지 서버(`functions/letter.js` → `/letter`)가 한 사이트에 같이 올라간다.
GitHub은 코드 보관용. `main`에 푸시하면 Cloudflare가 알아서 다시 배포한다.

## 처음 한 번 (영은)
1. **Cloudflare 연결**: Cloudflare 무료 가입 → Workers & Pages → 만들기 → Pages → *Git에 연결* → `jujusletter/jujus-letter` 선택
   - 프레임워크: 없음 / 빌드 명령: `npm run build` / 출력 디렉터리: `dist` / 브랜치: `main`
2. **편지 키**: Anthropic Console에서 API 키 만들기 + 월 사용 한도 걸기(예: $20)
   → Pages 프로젝트 설정 → 변수 및 비밀 → `ANTHROPIC_API_KEY` (암호화)로 붙여넣기
3. **하루 무료 횟수**: 설정 → 바인딩 → KV 네임스페이스 새로 만들기 → 변수 이름 `LIMITS`로 연결 → 다시 배포
   - 하루 몇 통까지 무료로 줄지는 변수 `FREE_PER_DAY` (안 넣으면 3)
4. **콘텐츠별 유입 측정**: Mixpanel 프로젝트 토큰을 변수 `MIXPANEL_TOKEN`으로 (방법은 `TRACKING.md`). 안 넣으면 측정만 꺼진 채 배포됨

끝나면 `https://<프로젝트>.pages.dev` 주소가 생긴다. 내 도메인은 설정 → 사용자 지정 도메인에서 붙이면 됨.

## 동작
- `GET /letter` → `{ok:true}`면 서버 켜짐. 앱은 이걸 보고 서버가 있으면 바로 편지, 없으면 예전 '질문 복사 → Claude 붙여넣기' 방식.
- `POST /letter` `{prompt | messages, tier}` → 편지를 SSE로 흘려보냄
  - `quick` 오늘 운세(Haiku 5.5) / `default` 상담(Sonnet 5.5) / `complex` 편지·궁합(Sonnet 5.5)
- 같은 사이트에서 온 요청만 받고, IP당 하루 `FREE_PER_DAY`통. 사주와 관계없는 부탁은 거절.
- API 키는 Cloudflare 비밀 변수에만 있고 브라우저로 안 나감.

## 비용 감 (Sonnet 5.5: 입력 $2 / 출력 $10, 100만 토큰당)
- 긴 편지 1통 약 $0.04~0.08 (60~110원), 오늘 운세 1원 안팎
- 하루 무료 3통 × 100명이면 최대 하루 $15~25 → 처음엔 Console 월 한도로 막아두기

## 로컬에서 돌려보기
`.dev.vars`에 `ANTHROPIC_API_KEY=...` 넣고 `npm install && npm run dev`

## 나중에 유료 붙일 때
결제(PG) 확인 후 서버가 이용권 토큰을 발급하고, `/letter` 요청에 토큰이 있으면 하루 무료 대신 잔량에서 차감하는 식으로 확장.
