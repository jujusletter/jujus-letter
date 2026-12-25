# 유입·행동 측정

도구 두 개를 같이 쓴다. 둘 다 무료.
- **GoatCounter** (이미 있음): 방문 수를 빠르게 보는 용도.
- **Mixpanel** (`track.js`): 콘텐츠별 유입, 퍼널, 재방문. `MIXPANEL_TOKEN`이 있을 때만 켜진다.

## 켜는 법 (영은)
1. mixpanel.com 무료 가입 → 프로젝트 `jujus-letter` 만들기 (시간대 Asia/Seoul)
2. Settings → Project Settings → **Project Token** 복사 (API Secret 아님)
3. Cloudflare → jujus-letter → Settings → Build → Build variables에 `MIXPANEL_TOKEN`으로 붙여넣기 → 다시 배포
4. 내 폰과 노트북에서 `주소/?me=1`을 한 번씩 열기 (내 방문은 빠짐, 되돌리기 `?me=0`). 인스타 앱 안의 브라우저와 사파리는 따로라 각각 열어야 함

## 링크 규칙
`주소/<채널>/<콘텐츠 이름>` → 일간 찾기로. 뒤에 `/love`, `/reunion`, `/luck`, `/muse`, `/year`, `/today`, `/squad`, `/month`를 붙이면 그 화면으로.

| 앞글자 | 어디에 붙이나 | source / medium |
|---|---|---|
| `/s/` | @jujusletter 스토리 링크 스티커 | instagram / story |
| `/b/` | 인스타 프로필 링크 | instagram / bio |
| `/d/` | 댓글 키워드 → DM으로 보내는 링크 | instagram / dm |
| `/a/` | 인스타 광고 | instagram / ad |
| `/m/` | 본계정 스토리 | instagram_main / story |
| `/t/` | 스레드 글 | threads / post |
| `/y/` | 유튜브 채널 프로필 링크 | youtube / bio |

콘텐츠 이름: 영어 소문자·숫자·`_`·`-`만, 40자 이내. 이름을 한 번 쓰면 바꾸지 않는다.
- 카드뉴스 `ep03_soltal` (업로드 일정의 폴더 이름 그대로. 집순이 화개는 `ep01_hwagae`)
- 릴스 `rl01_moodboard` · 스레드 `th1224_gapmok` · 데일리 스토리 `daily1224` · 유튜브 `yt01_gapmok2027` · 고정 프로필 링크 `home`

`_redirects`는 Cloudflare에서 동작한다. 예전 GitHub Pages 주소에서는 `404.html`이 같은 규칙으로 넘겨준다.

## 이벤트 (track.js의 EVENTS가 원본, 여기 없는 건 나가지 않는다)
| 이벤트 | 언제 | 같이 보내는 값 |
|---|---|---|
| `visit` | 새 방문 (30분 비었거나, 날이 바뀌었거나, 다른 콘텐츠 링크로 옴) | place, landing, is_returning, visit_day_n, days_since_first |
| `start_clicked` | 랜딩 버튼 | landing |
| `saju_created` | 생일 입력 완료 (= 이용자) | place, landing, ilgan, is_first |
| `app_opened_from_ilgan` | 일간 찾기 → 앱 | to |
| `daily_letter_opened` | 오늘의 편지 뜯기 | ilgan, streak |
| `mood_answered` | 뜯기 전 기분 질문 답함/건너뜀 (답 내용은 안 보냄) | slot(am/pm/night), skipped |
| `card_viewed` / `share_clicked` | 카드 보기 / 친구한테 보내기 | card |
| `letter_received` / `letter_failed` | 편지 도착 / 실패 | letter, ilgan, mode(quick = AI 없이 바로 쓴 편지, ai) / letter, reason |
| `letter_rated` | 편지 아래 '맞아, 뜨끔했어 / 음, 아쉬워' 누름 | letter, good, mode |
| `letter_finished` | 편지함에서 연 편지를 5초 이상, 맨 아래까지 | letter, ilgan |
| `gift_created` | 편지 선물 링크 만듦 (이름·메시지는 안 보냄) | letter(year·love·reunion·month·luck·muse) |
| `gift_opened` | 받은 사람이 선물 봉투를 엶 | letter |
| `gift_redeemed` | 받은 사람이 생일을 넣고 편지로 들어감 (그 폰에서 처음일 때만) | letter, is_new |
| `price_clicked` | 가격 버튼 (버튼 만들면 `jl('price_clicked',{price:800,letter:'reunion'})`) | price, letter |

모든 이벤트에 `source / medium / content`(마지막으로 들어온 콘텐츠)와 `first_*`(처음 들어온 콘텐츠)가 붙는다.
이름, 생년월일, 질문, 편지 내용은 보내지 않는다. 새 값을 추가할 때도 EVENTS에 허용 값을 먼저 적는다.

## 한계
- 사람이 아니라 브라우저를 센다. 인스타 인앱 브라우저로 본 사람이 사파리로 다시 오면 새 사람이다. 재방문은 실제보다 적게 나온다.
- 피드·릴스 캡션 주소는 눌리지 않는다. `/b/` 숫자는 "그때 프로필에 걸린 콘텐츠"라서 정확한 게시물 유입이 아니다.
- 이름표 없는 방문은 `untagged` 또는 `direct`로 남는다. 저장이 막힌 브라우저와 측정을 끈 사람은 빠진다.
- 공유 버튼은 누른 것까지만 안다. 실제로 보냈는지는 친구가 들어온 `friend / share`로 본다.

## 점검
```
MIXPANEL_TOKEN=$(printf '0%.0s' {1..32}) npm run build
npx wrangler dev --port 8799   # 켜 두고 다른 창에서
node tests/tracking.mjs
```
