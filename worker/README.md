# 편지 서버 (Cloudflare Worker)

방문자가 Claude에 붙여넣거나 API 키를 넣지 않아도, 웹페이지 안에서 편지가 바로 써지게 해주는 작은 서버.
API 키는 이 서버에만 있고 브라우저에는 절대 안 나간다.

## 하는 일
- `POST /letter` `{prompt | messages, tier}` → 편지를 글자 단위로 흘려보냄 (SSE)
- `tier`: `quick`(오늘 운세, Haiku 5.5) / `default`(상담, Sonnet 5.5) / `complex`(편지·궁합, Sonnet 5.5)
- 정해진 사이트(`ALLOWED_ORIGINS`)에서 온 요청만 받음
- 한 사람(IP)당 하루 `FREE_PER_DAY`통까지 (KV를 연결했을 때)
- 사주와 관계없는 부탁은 정중히 거절하도록 서버 쪽 시스템 프롬프트 고정

## 처음 한 번 설정 (맥 터미널)
1. Anthropic Console에서 API 키 만들기 + **월 사용 한도** 걸기 (예: $20)
2. Cloudflare 무료 계정 만들기
3. 터미널:
```
cd jujus-letter/worker
npm install
npx wrangler login
npx wrangler kv namespace create LIMITS     # 나온 id를 wrangler.toml의 [[kv_namespaces]]에 넣고 주석 풀기
npx wrangler secret put ANTHROPIC_API_KEY   # 키 붙여넣기
npx wrangler deploy                          # https://jujus-letter.<계정>.workers.dev 주소가 나옴
```
4. 나온 주소 + `/letter`를 `src/buildweb.py` 맨 위 `LETTER_API`에 넣고 평소처럼 빌드·배포

## 비용 감 (Sonnet 5.5 기준 $2 입력 / $10 출력, 100만 토큰당)
- 긴 편지 1통: 대략 $0.04~0.08 (60~110원)
- 오늘 운세(Haiku 5.5): 1원 안팎
- 하루 무료 3통 × 방문자 100명이면 최대 하루 $15~25 → 처음엔 Console 월 한도로 막아두기

## 나중에 유료 붙일 때
결제(PG) 확인 후 서버가 발급하는 이용권 토큰을 `/letter` 요청에 같이 보내게 하고,
토큰이 있으면 하루 무료 횟수 대신 토큰 잔량에서 차감하는 식으로 확장한다.
