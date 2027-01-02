# 주주스 레터 (Juju's Letter) — Claude Code 작업 안내

편지 컨셉의 사주 웹앱. `main`에 푸시하면 Cloudflare Workers가 자동 배포한다(순서와 무료 한도는 `DEPLOY.md`). 예전 GitHub Pages도 그대로 돌아감.
운영은 무료 플랜 안에서(12/26 영은). 돈이 드는 건 AI 편지(Anthropic)뿐이고, 키가 없어도 사이트는 돈다.
이 저장소는 공개 저장소다. 개인 사진·생년월일·실명 궁합 기록은 여기에 커밋하지 않는다.
(그런 자료는 로컬 `jujus_handoff/` 폴더에 따로 있다.)

## 구조
- `index.html` : 배포본(빌드 결과). 직접 고치지 않는다.
- `src/app.html` : 앱 본체. UI, 문구, AI 프롬프트, 랜딩, 측정.
- `src/engine.js` : 사주 계산 엔진. 전역 `window.SajuEngine`.
  - `compute({name,gender,calendar,y,m,d,h,mi})`
  - `compat(a,b)` 궁합 v2
  - `gaeun(chart)` 개운(용신 등)
  - chart: `.pillars[0..3]` = 시·일·월·년 (gz, gan, zhi, label), `.elements`, `.daeun`, `.input.gender`
- `src/quick.js` : '바로 편지' 글 틀. 전역 `window.JujuQuick`. AI 없이 엔진 계산만으로 편지를 쓴다(0초, 돈 안 듦).
  - `letter(kind, chart, opts)` → 앱 편지 형식 글. kind: `c1`~`c11`, `new`, `left`, `month`, `fact`, `money`, `reunion`, `match`, 그리고 12/26부터 `today`(아침 편지, opts `mood`), `luck`(개운 처방전, opts `gaeun`·`excessTip` = 앱의 `GAEUN`·`EXCESS_TIP`), `squad`(무리 편지, opts `members:[{name,c}]`), `muse`(추구미·위클리, opts `other`·`otherName`·`moods`·`want`·`weekly`. 이미지·분위기만 쓰고 그 사람의 삶은 건드리지 않는다)
  - `answer(key, chart, opts)` → Ask 화면 기본 질문 17개의 답장. key는 주제+번호(`love0`…`people1`, 앱 `TOPICS[k].qs` 순서). 질문 문구를 바꾸거나 더하면 `ANS`도 같이 고친다. 직접 쓴 질문은 틀이 없어서 AI로 간다.
  - `kindOf(앱 편지 id)` → kind. opts: `{now, tone, status, job, other, rel}`
  - `deepPrompt(chart, {title,letter,name,now,tone})` → AI 깊은 풀이 질문. 앱 `addPrompt`와 `/my/` 산 편지가 같이 쓴다. 이름·생년월일 숫자는 넣지 않는다.
  - 결혼운 편지의 "배우자 자리가 움직이는 해"는 무료 맛보기 `taste(…, when)`가 말한 해가 편지에도 나오게 하는 칸이다. 한쪽 계산을 고치면 다른 쪽도 본다.
  - 신년·남은 올해 편지의 월별 표는 `monthMix`가 쓴다: 월간 십성 × 월지 십성 × 내 사주와의 합·충·귀인·연애의 별 × 하는 일(`DO_JOB`). 월간 십성 하나만 보면 한 해에 같은 줄이 두 번 나온다. 표 머리글 `| 월 | 월주 | 키워드 | 할 일 | 참을 일 |`은 앱 `md()`가 달마다 카드로 그리는 기준이라 바꾸지 않는다.
  - 문장은 전부 이 파일의 표(`G` 일간, `GRP` 십성 묶음, `T` 운의 십성, `STAGE` 인생 구간 등)에서 나온다. 고친 뒤엔 `node scripts/quick_check.cjs`.
  - 뜨끔 포인트(12/26): 편지 맨 위 '한눈에 보기' 바로 아래에 그 사람 사주에서만 걸리는 장면 문장을 붙인다(`hitSec`, 편지별 설정 `HIT_FOR`). 재료는 일주 60개 표 `IJ`(성격·연애 한 줄씩), 일지 십성 `ZT`(일·돈·사람), 월지 십성 `MZ`(밖에서의 얼굴), 시간 십성 `HG`(속마음), 그리고 `hitList`의 규칙(십성 조합·신살·원국 합충·오행 쏠림). `pickHits`가 일주·월지·시간 문장은 한 편지에 하나씩만 쓰고 나머지는 드문 규칙부터 채운다. 누구에게나 맞는 말은 넣지 않고, 규칙마다 근거를 같이 보여 준다.
  - 숫자는 전부 세어 본 값: 신살 희귀도(`STAR_PCT`, `CHARM_PCT`)는 `node scripts/quick_check.cjs stats`, 뜨끔 규칙 비율(`HIT_PCT`, "100명 중 N명쯤")은 `node scripts/quick_check.cjs hits`. 규칙을 고치거나 더하면 다시 세어서 표를 바꾼다. 지어낸 숫자를 넣지 않는다.
- `src/long/` : 800원에 파는 긴 편지(12/28 영은 "7000자 정도", 첫 버전 앱의 항목 구조를 되살림). `JujuQuick.long(kind, chart, opts)`, kind 5종(`c5` 연애, `c6` 결혼, `money`, `new` 신년, `c1` 내 사주). 바로 편지를 뼈대로 항목을 더 붙이고 AI는 안 쓴다. `core.js`가 먼저, `build_ilgan.py`가 `my/letter.js`로 합쳐 `/my/`에서만 쓴다(무료 화면엔 안 실림).
  - `weave.js`(12/28 밤 영은 "한 문단마다 400자씩", "읽는재미가 있게", "글이 많다 싶게")가 맨 끝에서 카드들을 이어지는 글로 엮는다. 장 순서와 잇는 말은 `PLAN`, 제일 강한 기운별 저격은 `TOP`, 일간별 장면은 `DAY`. 새 카드를 만들면 `PLAN`에도 넣는다(빠지면 long_check가 '안 쓴 카드'로 알려 줌). 말투는 새로 짓지 않고 앱 AI 편지에 영은이 넣어 둔 규칙(`src/app.html` `PRINCIPLES`의 [말투]·[저격], 11/17)을 그대로 따른다(12/29 영은 "밤티, 등등 내가 학습시킨 내용", "사주어플 자체에"): 밤티·영크크/늙크크·ㄹㅇ·ㅈㅉ·찐·감다살·킹받·국룰 등은 한 문단에 둘 안팎, `<< 여기 킬포` 리액션은 한 통에 셋까지, 장마다 "OO 사주 특:" 저격 한 줄(`SNIPE`)로 연다. 엮기 전 카드는 opts `cards:true`.
  - 화면은 `/my/`의 `.flow`(본문 14.5px, 줄 간격 1.72, 문장마다 줄 바꾸지 않음). 다른 편지의 16.5px 기준과 다르다.
  - 고친 뒤 `node scripts/long_check.cjs 200`(오류·같은 문장 반복·글자 수·문단 길이 240~580자), 읽어 보려면 `node scripts/long_check.cjs show c5 F`. 상품 설명(`worker/items.js`)이 "7,000자 넘게"라고 하니 최소 글자 수가 7,000 밑으로 내려가면 안 된다.
  - `hit.js`(12/31 영은 "소름돋게 잘 맞는다는 생각이 들게", 사주아이 유료 풀이의 짜임을 분석): 앞날 얘기 전에 지나간 세 해부터 맞혀 보기(`PAST` 그해 천간 십성 × 편지 주제, `HITS` 그해 지지와 네 기둥의 합·충, 안 걸리면 `LATE` 지지 십성), 연애 편지의 이상형·자꾸 만나는 사람·친구가 아는 너와 걔가 아는 너, 결혼 편지의 알아보는 법. 다른 서비스 문장은 옮기지 않는다. 지나간 일도 "~을 거야"로만 쓴다. `ADD`에 묶음을 더하면 `weave.js` `PLAN`에도 자리를 잡아 준다.
  - ⭐ 내용의 기준 = 처음 프롬프트 원문(12/31 22:02 영은 "이거 기본 프롬프트로 돌아가는 거 맞지??거기에 말투만 엠지로"). 12단계 항목은 `src/app.html` `CHAPTERS`, 원칙은 `PRINCIPLES`에 있다. 편지를 고칠 땐 항목이 빠지지 않는지 여기서 확인한다.
  - `whole.js`(12/31): 원문 12단계 가운데 빠져 있던 것. 내 사주 편지에 직업·건강·가족·구간마다 돈·일·사랑·몸(`U.DU4`, 어린 때 `DU_KID`, 예순 뒤 `DU_OLD`)·중요한 해(함정의 해)·고칠 셋/붙잡을 셋/변곡점/총평, 연애 편지에 틀어지기 쉬운 해, 다섯 통 끝에 '어디까지 믿으면 돼'(확신도·못 본 것·근거 줄 용어 풀이). 건강은 진단하지 않는다.
  - `meet.js`(12/31 22:20 영은 "인연을 만나면 어디서 만나는지 그때 내 기분은 어떻고 상대는 어떤 태도인지 등등도 상세하게 써서 아 ! 내얘기지 싶게"): 인연을 만나는 장면. 줄마다 보는 글자가 다르다(곳 = 배우자 별이 앉은 기둥, 힌트·계절 = 그 별의 오행, 해 = 달력의 ★ 해, 내 기분 = 일간, 상대 태도 = 일지 십성, 그날 밤 = 두 번째 기운, 연락 = 일지 오행, 세 번째 만남 = 월지 십성, 놓치는 대목 = 제일 강한 기운). 연애는 일곱 줄, 결혼은 다른 표로 다섯 줄, 내 사주는 네 줄. 자리 고르는 순서는 `love.js`·`marry.js`의 '어디서'와 같아야 한다. `deepPrompt`에도 그다음 장면을 쓰라는 항목이 있다.
  - `fun.js`(1/2 영은 "그리고 재미가없어..."): 400자 문단 사이에 모양이 다른 웃긴 칸을 끼운다. 카톡(제일 강한 기운, 걔랑 하는 카톡은 일지 십성), 최근 검색어(두 번째 기운), 영수증(강한 것·두 번째·제일 적은 것·신강신약). 놓는 자리는 `weave.js`의 `FUN`(첫 장은 글보다 먼저), 줄 표시 `~~톡|제목|근거`는 앱 `md()`가 그린다. 웃음은 설명하지 않고 마지막 줄에서 뒤집고 끝낸다. 장을 여는 말도 '이제 ~를 볼게' 같은 설명 대신 바로 들어간다. 진짜 기록이 아니라 콩트라고 맨 끝 장에 밝힌다. AI에는 안 보낸다(`gist`).
  - `deepPrompt`의 바탕도 원문이다(역할·원칙·편지별 항목 `STEP`, 말투만 엠지). 읽은 편지는 `gist()`로 5,000자까지 줄여 보내고 1,200~1,400자를 받는다. 원문 전체(2만 자 이상)를 한 번에 AI로 쓰면 30초·800원에 안 맞는다.
  - AI 깊은 풀이(`deepPrompt`)는 '지금 제일 답답한 거' 한 줄(`worry`, 안 써도 됨)을 받아 그것부터 답한다. 이 한 줄은 저장하지 않고 이름을 지워서 보낸다.
  - 달·해가 되풀이되는 표는 문장을 여러 벌 두고 `turn()`으로 돌려 쓴다.
- `src/lunar.min.js` : 만세력 라이브러리.
- `src/buildweb.py` : 네 파일(app·engine·quick·lunar)을 합쳐 `src/web/index.html` 생성. 맨 위 `LETTER_API='/letter'`(서버 없으면 앱이 복사·붙여넣기 방식으로 자동 전환), `LETTER_API_ALT`(예전 GitHub Pages 주소에서 대신 부를 Cloudflare 편지 서버 주소).
- `worker/` : Cloudflare Worker. `index.js`(/letter만 맡고 나머지는 화면 파일), `letter.js`(편지 서버: 모델·SYSTEM·한도 확인, Anthropic 스트림을 그대로 넘김. 글자마다 다시 싸면 무료 플랜 CPU 10ms를 넘는다), `store.js`(Supabase에 하루 횟수·편지 기록).
- 로그인·내 정보 저장·결제(12/28): 켜는 법과 규칙은 `PAY.md`. 서버 `worker/api.js`(`/api/*`), 상품·가격 `worker/items.js`, 화면 `/my/`(`src/my/view.js`, `build_ilgan.py`가 같이 만든다), 같이 쓰는 조각 `account.js`, 약관 `terms.html`, 표 `supabase/migrations/20261228060000_members_pay.sql`, 산 편지 아래 AI 깊은 풀이 `20261228120000_deep_letter.sql`. 일간 확인은 계속 로그인 없이. 고친 뒤 `tests/pay.mjs`.
- 카카오톡 봇(12/29): 켜는 법은 `BOT.md`. 글·점수 `src/bot/core.js`(일주 번호 0~59만 씀, 봇·`/bot/`·앱인토스가 같이 씀), 서버 `worker/bot.js`(`/bot/hook`, `/bot/join`), 소개·몰래 등록 화면 `bot/index.html`. 비밀 값이 없으면 꺼져 있다. 고친 뒤 `node tests/bot.mjs`.
- 앱인토스(12/29): `toss/`는 사이트와 따로 묶는 작은 앱(`toss/README.md`). 배포(`npm run build`)에 안 들어간다. 우리 사이트로 나가는 링크·카카오 로그인·카카오페이를 넣지 않는다.
- `wrangler.jsonc` : Worker 설정(화면 = `dist/`, 한도 숫자 `vars`, 6시간마다 정리). 비밀 값(`ANTHROPIC_API_KEY`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`)은 Cloudflare 대시보드에만.
- `supabase/migrations/` : Supabase 표·함수(`letter_quota`, `letter_log`, `take_letter`, 요약 `letter_daily`). 편지 서버 기록에는 이름·생일·질문·편지 내용을 저장하지 않는다(로그인해서 직접 저장한 정보는 `PAY.md`).
- `tests/letter.mjs` : 편지 서버 점검(wrangler dev + Postgres·PostgREST + 가짜 Anthropic + 앱 화면). `tests/add.mjs` : AI 덧붙임 점검(wrangler dev + 가짜 AI + 가짜 횟수 서버 + 앱 화면, 데이터베이스 필요 없음). `tests/tracking.mjs` : 측정 점검. `tests/hooks.mjs` : 후킹 질문 점검.
- `package.json` : `npm run build`(`scripts/build.mjs`)가 배포 파일을 `dist/`로 모음(Cloudflare 빌드 명령). `npm run dev`는 로컬 Worker.
- `ilgan/` : 무료 일간 찾기 페이지(`/ilgan/`), 앱과 같은 화면 디자인. 12/25부터 저장소 안에서 만든다: `python3 scripts/build_ilgan.py` (앱 CSS·화면 조각 + `src/ilgan/data.js` 문구 + `src/ilgan/view.js` 화면 → `ilgan/index.html`). 앱 디자인을 바꾸면 이것도 다시 돌린다. 그림은 `../art/`를 같이 쓰고, 주소는 GitHub Pages 하위 주소에서도 돌게 상대 경로(`../?go=today`).
- `hooks.js` : 일간 결과 아래 후킹 질문 3개(전역 `window.JujuHooks`, 앱 `vIlgan`과 `/ilgan/` 결과가 같이 씀)와 질문별 본 수·누른 수 세기. 질문 목록 `LIST`를 고칠 땐 문구가 바뀌면 id도 새로. 세는 곳은 `worker/hook.js`(`/hook`) → Supabase `hook_daily`. 순위 화면 `stats.html#코드`(질문별 클릭률 + 들어온 콘텐츠별 온 사람·일간 확인·누른 질문, 이름표는 `JL.src()`). 질문마다 `t`(맛보기 주제)도 둔다. 설명은 `TRACKING.md`.
- `404.html` : 없는 주소 안내 + GitHub Pages에서도 짧은 주소(`/s/콘텐츠/랜딩`)를 `_redirects`와 같은 규칙으로 넘겨줌.
- `og.png`(링크 미리보기 1200x630), `icon-192/512.png`(검정 바탕 흰 토끼) : 새 디자인. 미리보기 태그는 `src/app.html` 머리에 직접.

## 수정 → 배포
```
node scripts/quick_check.cjs        # quick.js를 고쳤을 때
cd src && python3 buildweb.py && cp web/index.html ../index.html
cd .. && python3 scripts/build_ilgan.py
git add -A && git commit -m "..." && git push
```
배포 후 1~2분 뒤 사이트에서 확인. 새 배포 파일(아이콘 등)을 추가하면 `scripts/build.mjs`의 FILES에도 넣는다.

## 앱 현재 상태
- **12/26 간소화(영은): 지금 손님이 보는 건 `/ilgan/` 한 화면뿐.** 이름 + 동물 + 생일 → 일간 → 질문 3개. `/`로 와도 `/ilgan/`으로 넘어간다(utm·go 그대로). 앱(편지·추구미·궁합·메뉴)은 지우지 않고 숨김: 스위치는 `src/app.html` 머리의 `window.LITE`(다시 열 때 `ON=false`). 우리만 볼 때 `?all=1`(끄기 `?all=0`), 캡처 `?cap=1`은 예외. 순서: 일간 확인(무료) → 1월 10일 깊은 편지(800원 예정, 결제 아직 없음) → 그다음 추구미. 아래 앱 설명은 숨겨 둔 앱 얘기.
- 질문을 누르면 그 자리에 한 줄 맛보기 + '1월 10일 오픈'(`hooks.js` `openTaste`, 날짜는 `OPEN_DAY`). 문장은 `quick.js`의 `taste(chart, 주제)`가 그 사람 사주로 계산. 성별을 안 물으니 성별로 갈리는 계산은 넣지 않는다. 새 질문엔 주제 `t`를 꼭 적는다. 엔진 묶음은 `ilgan/saju.js`(빌드 결과).
- 12/26 첫 화면 = 동물 고르기(영은): 앱 `/`와 일간 찾기 `/ilgan/`이 같은 조각을 쓴다(`firstHTML`·`pickFirst`·`ilganHero`, 한 줄 함수라 `build_ilgan.py`가 그대로 가져감. 줄을 나누지 않기). 동물 고르고 생일을 넣으면 앱은 `vIlgan`(#ilgan: 일간 먼저 → 아래에 편지 문 3개), 고른 동물은 학생증에도 쓰인다(`state.chars`). 콘텐츠 랜딩(`?go=love` 등)은 약속한 편지로 바로 간다. 이미 생일을 넣은 폰에서 첫 화면을 다시 보려면 `?go=first`. 편지는 나중에 800원으로 팔 계획, 결제는 아직 없음.
- 12/26 첫 화면 제목은 '내 일간 확인하기'(영은). 생일 8자리를 다 넣는 순간 버튼 없이 입력칸 아래에 일간이 뜬다: 앱 `liveIlgan()`, 일간 찾기 `live()`, 카드 모양은 같이 쓰는 `ilganLive(o)`(한 줄 함수). '더 자세히 보기'를 누르면 전체 결과.
- 12/26 캐릭터 8종 그림 교체(영은 "이런 느낌 다시 살려서"): 가는 펜 털선, 하얀 몸, 큰 눈과 속눈썹, 얇은 분홍 리본이 크게 도는 그림. 파일 이름은 그대로(`art/ch/<id>[_cut|_card|_face].webp`). 같은 날 뮤즈로 다시 뽑은 그림으로 바꿈(영은: 이미지는 앞으로 뮤즈로). 원본과 자르는 스크립트는 프로젝트 파일 `jujus_avatars/새그림_뮤즈_1226/`, 그 전 붓펜 그림은 `새캐릭터_최종후보/`.
- 12/26 타이틀은 부크크 명조 Bold(`--title`, 눈누 CDN), 편지 본문·한 줄 글은 Light(`--point`·`--myeongjo`) 그대로. CSS 굵기가 아니라 글꼴 이름으로 고른다. 줄 간격은 전체를 한 단계 좁힘(본문 1.41, 편지지는 가시성 때문에 1.6).
- 12/26 오후 다시 디자인(영은 "둥근 사각박스들이 너무 밤티", "명조 제외 프리텐다드", "자간 75%"): 모서리 `--r` 3px(둥근 카드·알약 모양 새로 만들지 않기), 입력칸 `.inp`는 밑줄 한 줄 + 명조 글씨, 첫 화면 프사 고르기는 작은 얼굴 한 줄(이미 골라져 있음, 안 골라도 됨). 자간은 `--ls` -.055em 하나로(필기체만 0, 공유 카드는 `tight()`). 동물 그림은 속눈썹 없는 작은 눈(프로젝트 파일 `jujus_avatars/새그림_담백한눈_1226/`). 이 줄이 아래 '둥근 카드 18~20px' 기준보다 먼저.
- 12/26 가시성 기준(영은 "아이콘이랑 내용 잘 보이게"): 화면 글씨 12px 이상(하단 메뉴·문 위 픽셀 영문만 10~11px), 편지 본문 16.5px·줄 간격 1.6, 회색 글씨는 #595959보다 연하게 쓰지 않기, 분홍 글씨는 #AD2459(#D6457E는 면·선에만). 편지 안 제목·강조는 부크크 명조 Bold, 본문은 Light. 편지 카드는 한 줄에 하나. 위 묶음은 `src/app.html` CSS 맨 끝 '가시성'.
- 12/26 색·장식 다시(영은 "지금 너무 색이 칙칙함", 편지 참고 이미지 6장): 누런 종이(#F4F1EB)를 없애고 맑은 흰색 #FFFBFC + 연분홍 #FFE1EB + 먹선 #161616. 장식은 `scripts/letter_lines.py`가 계산해서 그린 것만(`art/st/` 봉투 덮개 `flap`, 펜 덩굴 `vine`, 두 줄 소용돌이 `scroll_pink`, 덩굴 무늬 `damask`, 점 자수 장미 `dots_rose`·`dots_trail`, 공유 카드 테두리 `card_dots`). 한 화면에 덮개 하나, 덩굴 한 쌍까지. 아래 12/24 종이 질감·회색 십자수 줄보다 먼저.
- 12/26 글 짜임새(영은: 코르륵 매거진 @corrk.mag를 재서 규칙만 가져옴): 순서는 이름표(검정 바탕) → 한 문장 요약(분홍 띠, 굵게) → 설명 2~3줄(문장이 끝나면 줄 바꿈, `sentEl`·`SENT_SEL`) → 작은 근거. 크기 비율 본문 1 : 요약 1 : 소제목 1.2 : 질문 1.37, 줄 간격 1.5 안팎. 자간은 제목 `--ls`(-.055em), 읽는 글 `--lsb`(-.035em). 단어 중간에서 끊는 것과 둥근 알약 모양은 안 가져옴. 맛보기(`openTaste`)는 첫 문장이 요약 띠가 되니 `taste()` 첫 문장은 그것만 읽어도 말이 되게 쓴다.
- 12/31 편지 서체(영은 "프리텐다드, 미디엄을 기본으로 해주고 강조는 볼드로", "자간은 80정도로"): 편지 안(`.paper`·메모·AI 답장·선물 메시지)은 프리텐다드 500, 소제목·강조는 700, 자간 -.045em. 화면 제목은 그대로 부크크 명조 Bold. 위의 "편지 본문은 명조 Light"보다 먼저. 묶음은 `src/app.html` CSS 맨 끝 '편지 서체'.
- 편지 소제목 아이콘은 `topicIc()`가 제목 말뜻으로 고른다(`TOPIC_IC` 표, 돈=동전·연애=장미…). 새 소제목을 만들면 표에 말이 있는지 본다. 첫 머리글이 '월'인 표는 `mdTable()`이 한 달씩 큰 줄(월 / 키워드 / 할 일·참을 일)로 푼다. 편지 읽는 화면의 `#askFab`은 그림만(`.mini`).
- 12/26 편지는 '바로 편지'가 기본: 봉투·문·메뉴·랜딩 어디서든 `go('letters', 편지 id)`로 오면 `go()`가 `quickWrite()`로 그 자리에서 써서 읽는 화면(`read`)으로 보낸다. 편지함엔 `quick:1`로 저장. AI는 고를 때만: 읽는 화면 아래 'AI 긴 편지 받기'(`deepLetter` → `deepCh`, `deepPage`), 직접 쓴 질문, 대화(Talk). 재회·궁합·질문 17개(`runAsk`)·개운 처방전(`runLuck`)·무리(`runSquad`)·추구미와 위클리(`runMuse`)·아침 편지(`runToday`)도 전부 바로 편지 먼저(`quickLand`), 마지막 인자에 `true`를 주면 AI. AI로 받아 둔 글이 있으면 바로 편지로 덮어쓰지 않는다.
- 바로 편지 읽는 화면(`quickHead`·`quickFoot`): 말투 칩, '지금 나는' 칩(연애운 = 솔로·썸·연애 중·이별 직후 `state.settings.love`, 직업운·신년 = 학생·취준·직장인·프리랜서 `state.settings.job`)을 누르면 `requick()`가 그 자리에서 다시 쓴다. 아래엔 편지 평가(`rateRow`, 이벤트 `letter_rated`), 다음 편지 추천 3개, AI 긴 편지.
- 12/26 AI 덧붙임(영은이 고른 '좋은 모델'): 바로 편지는 그대로 바로 뜨고, 편지 서버가 켜져 있으면 그 아래에 AI가 그 사람 사주로 '더 깊은 풀이' 1,300자쯤을 붙인다(`addSlot`·`runAdd`·`addPrompt`, 서버는 `worker/letter.js`의 `add` = Sonnet 5.5, 생각 단계 끔). 처음 한 번은 물어보고(`state.settings.add` on|off) 그다음부터는 알아서 붙는다. 모르게 보내지 않는다. 한 사람 편지(`r|…`)에만 붙이고, 이름과 생년월일 숫자는 프롬프트에서 뺀다. 받은 글은 편지 기록의 `add`에 남겨 다시 받지 않는다. 서버가 꺼져 있으면 아무것도 안 보인다. 고친 뒤엔 `npm run build && node tests/add.mjs`. 실제 걸리는 시간은 `letter_log`의 `tier=add` 줄로 본다(진짜 키로는 아직 못 쟀다).
- AI 편지는 쓰는 대로 보인다(`liveLetter`). 길이는 `LEN_P`(`short` 질문 답장 900자, `mid` 긴 편지 2,000자)를 프롬프트 끝에 붙인다. 편지 서버가 없을 때 받는 법(`keyBox`)은 두 단계: 'Claude·ChatGPT에서 열기'(질문 복사 + 앱 열기, 질문 답장은 이름·생일 없는 `miniPrompt`를 주소에 담음) → '복사한 답장 붙여넣기'.
- 랜딩: `?go=love|year|luck|squad|muse|reunion|month&src=<유입처>`. 화면 하나에 버튼 하나. love·year·month는 생일을 넣으면 바로 편지가 열린다.
- 디자인 기준 = 기존 아티팩트(11/18판, 커밋 4a38170의 index.html). Hello 필기체 헤더, 필기체 섹션 제목, 얇은 #8d7a75 테두리 둥근 카드(18~20px, 진한 그림자 없음), .exe 창. `--point`(이름·일주·카드 제목·한자 자리)는 12/24부터 부크크 명조 Light(C안: 제목 자리 + 편지 본문 `--myeongjo`만 명조, 버튼·작은 글씨는 고딕 = 12/26부터 프리텐다드, jsdelivr npm pretendard@1.3.9 variable dynamic-subset, 이름 `Pretendard Variable`). 타이틀만 12/26부터 Bold 파일을 쓴다(아래). 부크크 명조는 재배포 불가라 저장소에 파일 없이 눈누 CDN(jsdelivr projectnoonnu/noonfonts_2302@1.0)에서 불러온다. 조선굴림체·픽셀 글씨(Silkscreen)는 12/26에 다 뺐다(`--pixel`은 이제 프리텐다드). 한자는 명조에 글자가 없어서 구글 Noto Serif KR에서 쓰는 글자만 `text=`로 받는다(새 한자를 쓰면 머리의 주소에 추가). 글꼴·큰 그림을 화면 파일 안에 base64로 넣지 않기. 새 화면도 이 규칙으로.
- 12/24 키컬러 핑크·블랙·화이트: 바탕은 옅은 종이 질감(#F4F1EB, 분홍 도트 대신), 카드는 흰색, 선·글자 #161616, 포인트 #D6457E·#FFD6E8.
- 12/24 편지지 느낌: 직접 만든 십자수 꽃 무늬 `art/st/`(편지지·선물 메시지 = `frame_pink.svg` border-image `72 40 round`, 섹션 제목 옆 `trail_gray.svg`, 장식 `div_*.svg`). 무늬는 `python3 scripts/stitch.py`로 다시 만든다. 참고 이미지 무늬를 잘라 쓰거나 따라 그리지 않기.
- 필기체 `--display`는 "En Clair"(Anmark, 유료) 자리. 사기 전엔 무료 Petit Formal Script로 보임. En Clair 파일은 라이선스상 공개 저장소에 올리지 않는다.
- 줄바꿈: 고정 `<br>`로 맞추지 않는다. `body{word-break:keep-all}` + `glueEl`(마지막 두 단어·'한 번'·'할 수' 붙이기, `GLUE_SEL`) + `phraseEl`(짧은 제목은 문장·말 덩어리 사이에서만, `PHRASE_SEL`) + `md()`의 `joinBroken`(문장 중간에서 끊긴 AI 줄 합치기). 편지 프롬프트 `[문단]` 규칙과 `worker/letter.js` SYSTEM에도 문단 2~3문장 규칙. 헤더는 검정 띠+뛰는 토끼, 하단 메뉴 검정. 그림은 영은 확정 '가는 선 타투' 화풍: `art/`(아이콘 100개 webp, 28px 미만은 `art/s/`, 캐릭터 `art/ch/`, 봉투·편지지 `art/lt/`), 넣을 땐 `ic(이름,크기)`. 원본은 프로젝트 파일 jujus_icons·jujus_avatars·jujus_letter_art. 토끼는 직접 만든 도형(남의 그림 따라 그리지 않기). 가는 선 리본만 허용, 만화풍 리본 스티커 금지. 학생증 사진 자리 = 캐릭터 8종 고르기(`CHARS`, 12/26부터 가는 펜 그림. 늑대·사자·쿼카는 남자용. `_card` 학생증, `_face` 친구 목록, 안 고른 사람은 성별 묶음에서 id로 정해짐), 사진도 가능. 새 아이콘 100개는 다 모이면 한 번에 바꾼다(섞이지 않게). 바꿀 때 검은 바 아이콘 색 반전(filter)을 뺀다.
- 하단 메뉴 6칸: Home / Manse / Letter / Ask / Talk / Friends. `#love` 해시는 ask/love(연애 질문 모음)로 가고, 홈의 연애운 문은 바로 편지 `c5`로 간다(문 클릭 이벤트 이름은 `door_love` 그대로, `data-door`).
- 홈: 학생증 → 일주 페르소나 → today_letter.exe(오늘의 편지 뽑기) → 문 3개 → 무리 배너 → Lucky Pouch → 폴더 → 편지 메뉴 → Flow. 접힌 영역 없음.
- 개운법: this_week_plan.exe(7일 일진별 무엇·언제·왜, `luckPlan`). 추구미 상세: borrow_mood.exe·dont_copy.exe·내 버전 공식(`museDeep`, `MOOD_EL`).
- 말투 고르기(`state.settings.tone` soft|fact, `toneChip`, 프롬프트 앞에 `TONE_P`). 편지 쓰는 동안 주주 메모 계산 카드(`jujuMemo`). 편지 메뉴는 사람 수첩에서 고르기(`pickWho`).
- 홈 페르소나 카드 바로 아래 '오늘의 편지 뽑기'(`dailyDraw`): 하루 1장 무료, AI 없이 일진 십성으로 계산(`DRAW_T`), 7칸 도장판(`state.draws`), 1080×1920 공유 카드(`drawCardImage`). 랜딩 `?go=today`.
- 편지 뽑기 전 기분 질문 2개(`MOOD_Q`, 아침·오후·밤 세트, `state.moods`), 건너뛰기 가능. 답은 배터리 점수와 AI 아침 편지 첫 문단에 반영. 결과 = 6칸 점수(`CAT`: 두근·집중·지갑·배터리·인맥·직감, 고른 고민 칸 먼저) + 생활 처방(점심·저녁·럭키 스팟·귀인·개운 한 가지).
- 캡처 모드 `?cap=1`: 하단 메뉴·떠 있는 버튼·토스트를 숨김(세션 동안 유지, `?cap=0`으로 끔). 카드뉴스용 화면 캡처는 이걸로.
- 공유 카드(오늘의 편지 `drawCardImage`, 일간 찾기 `drawCard`)도 새 디자인: 종이 질감 + `art/st/card_pink.svg`(stitch.py가 만드는 928x1520 테두리) + 부크크 명조 Light, 굵게 안 씀. 글꼴·그림을 다 불러온 뒤 그린다(async).
- 세 번째 문(남은 올해)은 `monthDoor()`가 날짜에 맞춰 말을 바꾼다(12월 = 남은 12월, 1~2월 = 올해, 그 밖 = 남은 올해).
- 편지 서버가 없을 때(GitHub Pages)는 질문 복사 → Claude·ChatGPT 등 AI 앱에 붙여넣기 → 답장 붙여넣기(`keyBox`). API 키 칸은 설정의 '고급'에 접어 둠.
- 홈 '편지 메뉴'(`menuGrid`): 사주아이식 단품 메뉴판, 지금은 FREE 표시. 유료 붙이면 여기 가격.
- 무료 편지권 칩(`freeChip`): 편지 서버가 켜져 있을 때만 보임. `GET /letter`의 `free`(하루 한도)로 표시. 한도는 기기 번호(`devId()`, localStorage `jl-dev`)로 서버가 센다. 서버 오류 코드 `quota`·`sold_out`·`down`·`rate_limited`는 `stream()`의 오류 문구 줄에.
- `ilgan/`: 앱 UI판 일간 찾기(영은 확정 디자인). 결과 아래 '매일 편지'(`/?go=today&src=ilgan`)로 연결. 이벤트 `ev/ilgan/land|form_done|to_today|to_app`.
- 떠 있는 버튼 `#askFab` "💌 주주에게 묻기" → talk.
- 편지 프롬프트: 결론 문장형 소제목, 행동은 **굵게**(분홍 형광펜).
- 궁합 프롬프트: 배우자별 → 용신 → 합 → 오행 순. 충은 '조율 포인트'. 결론 먼저. 날짜 단위 예언 금지.

## 측정
- 콘텐츠별 유입·퍼널·재방문은 `track.js`(Mixpanel). 이벤트, 짧은 주소(`_redirects`), 이름 규칙은 `TRACKING.md`. 개인정보는 이벤트에 절대 넣지 않는다.
- 개인정보 안내는 `privacy.html`. 보내는 값이나 받는 곳이 바뀌면 같이 고친다.

### GoatCounter
- 스크립트: `https://jujusletter.goatcounter.com/count`, 코드 `jujusletter`.
- 이벤트 경로: `ev/<go>/<event>?src=`. 이벤트: land, cta, form_done, draw, draw_card, draw_share, view_*, act_*, pick_*, door_*, fab.
- 판단 기준: 테마별 `form_done ÷ land`.

## 궁합 점수 v2 (engine.js compat)
기본 60점에서 가감 후 보정.
- 배우자 별(성별 기준): 여자 정관 +12 / 편관 +7, 남자 정재 +12 / 편재 +7
- 일간 천간: 합 +16, 상생 +8, 같은 오행 +5, 상극 −3(배우자 별 없을 때만), 천간충 −4
- 일지: 육합 +12, 삼합 +8, 같음 +3, 충 −8, 형 −4, 원진 −5, 해 −3
- 년지: 합 +4, 충 −3
- 원국 전체 교차 합 +3씩(최대 12), 교차 충 −2씩(최대 6)
- 오행 보완 +4씩(최대 12)
- 용신 보완(gaeun().main): 상대가 2개 이상 +8, 1개 +4
- 천을귀인(네 기둥 전체 확인) +5
- 보정: `score = max(52, min(97, round(78 + (s-96)*0.75)))`, `raw`도 반환
- 주의: 이 점수는 외부 앱(사주아이) 결과 한 건을 역산해 맞춘 것이라, 다른 커플에서는 그 앱과 어긋날 수 있다. 바꾸기 전에 비교 쌍을 여러 개 모아 분포를 다시 확인한다.

## 지켜야 할 것
- 실존 유명인 사주 콘텐츠 금지, 가짜 후기 금지, 영양제·제품 추천 금지.
- 다른 사람 얼굴이 들어간 캡처 금지(텍스트 카드로 대체). 남의 글 그대로 옮기지 않기.
- 욕설 금지.
- 커밋 메시지는 한국어로 짧게.

## 편지 선물·해외 준비 (12/24)
- 편지 선물권: 홈 편지 메뉴 아래 '친구한테 편지 선물하기'(`giftSheet`). 링크 `#gift=<base64url JSON {k,f,m,i,c}>`. 받는 사람은 `vGift`에서 봉투 열기 → 생일 넣기 → `LANDS[k]` 편지로. 지금은 무료, 결제는 `giftPay`(지금 null)에 붙인다. 한 번만 쓰기는 같은 폰(`state.giftsUsed`)에서만 막힘, 서버 붙이면 코드 `c`로.
- 해외: `compute()`가 `tz`·`lon`을 받는다(없으면 한국 계산). 남은 일과 정할 것은 `GLOBAL.md`.
