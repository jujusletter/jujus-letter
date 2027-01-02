# 로그인·내 정보 저장·결제 (12/28)

키를 넣기 전에는 전부 꺼져 있다. 로그인 버튼과 저장 버튼이 안 보이고, 편지는 이름과 가격만 보인다. 일간 확인은 계속 로그인 없이 된다.

## 켜는 순서
키는 전부 Cloudflare → jujus-letter → Settings → Variables and Secrets에 종류 **Secret**으로 넣는다. 저장소·채팅에 적지 않는다.

| 무엇이 켜지나 | 이름 | 어디서 |
|---|---|---|
| 저장(모두의 바탕) | `SUPABASE_SECRET_KEY` (`SUPABASE_URL`은 있음) | Supabase → Project Settings → API Keys |
| 카카오 로그인 | `KAKAO_REST_KEY`, `KAKAO_CLIENT_SECRET` | developers.kakao.com → 앱 → 플랫폼 키 → REST API 키 |
| 네이버 로그인 | `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET` | developers.naver.com → Application |
| 사이트 아래 사업자 정보 | `BIZ_INFO` = `{"name":"상호","owner":"대표자","no":"사업자등록번호","addr":"주소","tel":"전화","mail":"이메일"}` | 사업자등록증 그대로 |
| 산 편지의 AI 깊은 풀이 | `ANTHROPIC_API_KEY` + 표 `supabase/migrations/20261228120000_deep_letter.sql` | console.anthropic.com (충전 필요, 돈이 드는 건 이것뿐) |
| 결제 테스트 | `KAKAOPAY_SECRET_KEY` = **Secret key(dev)** + `PAY_MODE` = `test` | developers.kakaopay.com → 애플리케이션 |
| 진짜 결제 | `KAKAOPAY_SECRET_KEY` = **Secret key**, `KAKAOPAY_CID` = 심사 뒤 받은 가맹점 코드 + `PAY_MODE` = `live` | 가맹 심사 통과 메일 |

- `PAY_MODE`는 비밀이 아니라 `wrangler.jsonc`의 vars에서 바꾼다. `live`인데 `KAKAOPAY_CID`가 없으면 꺼진 것으로 친다.
- `BIZ_INFO`를 저장소에 적지 않는 까닭: 공개 저장소 기록에 주소와 전화가 영영 남는다.

### 등록할 주소
- 카카오 리다이렉트 URI: `https://jujus-letter.jujusletter.workers.dev/api/login/kakao/callback`. 카카오 로그인 사용 설정 ON, 동의항목은 닉네임만.
- 네이버 서비스 URL: `https://jujus-letter.jujusletter.workers.dev`, Callback URL: `https://jujus-letter.jujusletter.workers.dev/api/login/naver/callback`. 제공 정보는 별명만. 검수 전에는 등록한 멤버만 로그인돼서, 그동안 손님에게는 버튼을 숨긴다(`wrangler.jsonc`의 `LOGIN_HIDE`). 확인은 `/my/?login=naver`. 통과하면 `LOGIN_HIDE`를 비우고 다시 배포한다.
- 카카오페이 플랫폼(웹 도메인): `https://jujus-letter.jujusletter.workers.dev`
- 도메인을 바꾸면 세 곳을 다 고친다.

### 테스트 결제
`PAY_MODE=test`에서는 `member.tester`가 true인 사람에게만 결제가 열린다(손님이 가짜 결제로 편지를 받지 않게). 로그인을 한 번 한 다음 Supabase에서 그 줄의 `tester`를 켠다. 돈은 나가지 않는다.

## 동작
- 로그인: `/api/login/kakao|naver?agree=1` → 동의 화면 → `/callback` → `/my/`. 카카오·네이버 토큰은 저장하지 않는다. 로그인 쿠키는 30일, 데이터베이스에는 그 값의 sha256만.
- 저장: 한 사람당 10명. `member_person.info`.
- 결제: `/api/pay/ready` → 카카오페이 → `/api/pay/done`(승인) → `/my/`의 산 편지. 금액은 서버의 `worker/items.js`만 본다.
- 승인·환불 답을 못 받으면 실패로 적지 않고 `approving`·`refunding`으로 둔 뒤, 1분이 지나면 카카오페이 주문 조회로 맞춘다(내 보관함을 열 때 + 6시간마다).
- 깊은 풀이(12/28 영은 선택 "지금 편지 + AI 깊은 풀이"): 산 편지 아래 단추를 누르면 `/api/pay/deep`이 글을 흘려보내고, 다 받으면 `/api/pay/deep/save`로 저장해 다시 열어도 그대로 보인다. 이름과 생년월일은 보내지 않는다. 실패하면 받은 횟수를 되돌린다. 키가 없으면 단추도, 결제 창 안내도 안 보인다.
- 환불: 열기 전 7일은 손님이 직접. 연 뒤에 환불해 줄 일이 생기면 카카오페이 파트너센터에서 취소하고, Supabase `pay_order`의 `status`를 `canceled`로 바꾼다.
- 탈퇴: 저장한 정보는 바로 지우고, 결제 기록은 누구 것인지와 생일만 지운 채 5년 둔다(전자상거래법).

## 알아 둘 것
- 지금 산 뒤에 열리는 편지는 `src/long/`의 긴 편지(7,000~15,400자) + AI 깊은 풀이다. 편지 내용을 바꿀 땐 `worker/items.js`의 `kind`와 `src/my/view.js`의 `letterView`를 바꾼다.
- 글이 브라우저에서 계산되므로, 코드를 읽을 줄 아는 사람은 사지 않고도 글을 만들 수 있다. 막으려면 글을 서버에서 써야 한다.
- 예전 GitHub Pages 주소에서는 로그인이 안 된다(서버가 없음). 아래 링크가 새 주소로 보낸다.
- 카카오페이 로고 버튼은 가맹 심사 통과 메일의 디자인 가이드를 받은 뒤 바꾼다.

## 점검
`npm run build && PGURL=… node tests/pay.mjs` (준비는 파일 맨 위). 진짜 Postgres와 가짜 카카오·네이버·카카오페이로 전체 흐름을 돌린다. 진짜 키로는 아직 못 해 봤다(깊은 풀이의 글 질, 걸리는 시간, 한 통 값도 아직 못 쟀다).
