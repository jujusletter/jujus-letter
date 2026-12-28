# 유입·행동 측정

도구는 전부 무료.
- **후킹 질문 클릭률** (`hooks.js` → Supabase): 지금 바로 쌓인다. 아래 '후킹 질문' 참고.
- **GoatCounter**: 방문 수를 빠르게 보는 용도. 12/26에 확인해 보니 `jujusletter.goatcounter.com`에 가입된 사이트가 없어서 숫자가 쌓이지 않고 있다. 쓰려면 goatcounter.com에서 코드 `jujusletter`로 가입해야 한다.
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
| `app_opened_from_ilgan` | 일간 찾기 → 앱 | to(today·home·hook) |
| `hook_shown` / `hook_clicked` | 일간 결과 아래 후킹 질문이 화면에 보임 / 누름 (브라우저마다 질문당 하루 한 번) | question, position, place |
| `daily_letter_opened` | 오늘의 편지 뜯기 | ilgan, streak |
| `mood_answered` | 뜯기 전 기분 질문 답함/건너뜀 (답 내용은 안 보냄) | slot(am/pm/night), skipped |
| `card_viewed` / `share_clicked` | 카드 보기 / 친구한테 보내기 | card |
| `letter_received` / `letter_failed` | 편지 도착 / 실패 | letter, ilgan, mode(quick = AI 없이 바로 쓴 편지, ai, add = 바로 편지 아래 AI 덧붙임) / letter, reason |
| `letter_rated` | 편지 아래 '맞아, 뜨끔했어 / 음, 아쉬워' 누름 | letter, good, mode |
| `letter_finished` | 편지함에서 연 편지를 5초 이상, 맨 아래까지 | letter, ilgan |
| `gift_created` | 편지 선물 링크 만듦 (이름·메시지는 안 보냄) | letter(year·love·reunion·month·luck·muse) |
| `gift_opened` | 받은 사람이 선물 봉투를 엶 | letter |
| `gift_redeemed` | 받은 사람이 생일을 넣고 편지로 들어감 (그 폰에서 처음일 때만) | letter, is_new |
| `price_clicked` | 가격 버튼 (버튼 만들면 `jl('price_clicked',{price:800,letter:'reunion'})`) | price, letter |

모든 이벤트에 `source / medium / content`(마지막으로 들어온 콘텐츠)와 `first_*`(처음 들어온 콘텐츠)가 붙는다.
이름, 생년월일, 질문, 편지 내용은 보내지 않는다. 새 값을 추가할 때도 EVENTS에 허용 값을 먼저 적는다.

## 후킹 질문과 질문별 클릭률 (12/26)
일간 결과(`/ilgan/` 결과, 앱 `#ilgan`) 바로 아래에 질문 3개가 나온다. 누르면 그 질문에 답하는 편지나 화면으로 간다.
- 콘텐츠별 숫자(12/26): `/hook`에 들어온 링크 이름표(`JL.src()`, 예: `instagram.story.ep03_soltal`)를 같이 보내 `hook_src_daily`에 나눠 센다(합계는 `hook_daily` 그대로). 순위 화면 아래 '어느 콘텐츠에서 왔나'에 콘텐츠별 온 사람·일간 확인·질문 누름·제일 많이 누른 질문이 나온다. 이름표는 짧은 주소(`/s/이름` 등)로 들어와야 붙는다. `step_land`는 앱과 일간 찾기 어디로 오든 하루 한 번.
- 질문은 `hooks.js`의 `LIST` 한 곳에 있다(12/26 3판, 9개: 영은이 모은 스레드 글 반응 큰 순. 배우자복인데 혼자·남편복·운 빠지는 신호·혼자가 편한 별·엄마가 준 무기·도화 홍염·약해지는 남자·이별 뒤·2027). 방문마다 섞어서 3개를 보여 주므로 자리 때문에 유리한 질문이 없다.
- **문구를 바꾸면 id도 새로 짓는다.** 같은 id로 두면 옛 문구 숫자와 섞인다. 새 질문은 `LIST`에 한 줄 더하면 끝(서버·표는 그대로).
- 클릭률 = 누른 사람 ÷ 본 사람. '봤다'는 질문이 화면에 반 넘게 0.5초 보였을 때. 같은 브라우저는 질문마다 하루 한 번만 센다.
- 숫자는 Mixpanel 없이도 쌓인다: 브라우저 → `/hook`(Worker, `worker/hook.js`) → Supabase `hook_daily`(날짜·질문 id·본 수·누른 수뿐). 누가 봤는지는 남기지 않는다.
- **순위 보는 곳:** `주소/stats.html#<코드>`. 코드는 영은만 가진다(저장소에는 코드의 sha256만 있다). 본 사람이 100명 안 된 질문은 회색으로 두고 순위에서 뺀다. Supabase Table Editor의 `hook_rank`로도 보인다.
- 같이 세는 앞 단계: `step_land`(일간 찾기 연 사람), `step_birth`(생일을 넣어 일간이 보인 사람), `step_ilgan`('더 자세히 보기'까지 누른 사람). `step_birth`는 12/28에 더했다. 그 전에는 생일만 넣고 나간 사람이 세어지지 않았다.
- 12/26 간소화 중에는 질문을 눌러도 이동하지 않고 그 자리에 한 줄 맛보기와 오픈 날짜가 펼쳐진다. 세는 방식은 같다. 아래는 앱을 다시 열었을 때(`?all=1`)의 동작.
- 일간 찾기에서 질문을 누르면 방금 넣은 생일을 그 탭의 sessionStorage에 잠깐 맡기고, 앱이 읽자마자 지운다. 주소에는 질문 id(`?q=`)만 간다. 앱에서는 성별만 고르면 답이 열린다.
- `?me=1`로 측정을 끈 브라우저와 캡처 모드(`?cap=1`)는 세지 않는다.
- 점검: `tests/hooks.mjs` 맨 위 설명 참고.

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
