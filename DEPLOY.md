# 배포: GitHub → Cloudflare Workers + Supabase

- **GitHub** (`jujusletter/jujus-letter`): 코드가 있는 곳. `main`에 푸시하면 Cloudflare가 알아서 다시 올린다.
- **Cloudflare Workers**: 화면(앱·일간 찾기·짧은 주소)과 편지 서버(`/letter`, `worker/`)가 한 사이트로 올라간다. 설정은 `wrangler.jsonc`.
- **Supabase**: 하루 무료 횟수와 편지 기록(몇 통, 걸린 시간, 토큰 수)을 담는 데이터베이스. 표는 `supabase/migrations/`. 이름·생일·질문·편지 내용은 저장하지 않는다.
- 예전 GitHub Pages 주소(`jujusletter.github.io/jujus-letter/`)는 그대로 열린다. 인스타에 걸린 `/ilgan/`, `/s/…` 주소도 그대로다.

## 돈이 드는 것과 안 드는 것

| 무엇 | 무료 플랜 한도 | 주주스 레터가 쓰는 양 |
|---|---|---|
| Cloudflare Workers | 편지 서버 호출 하루 10만 번, 호출당 CPU 10ms. 화면 파일은 따로 세지 않음 | 편지 한 통 = 호출 한 번. 스트림을 그대로 넘겨서 CPU는 1~2ms |
| Cloudflare 자동 배포(Workers Builds) | 한 달 3,000분 | 한 번에 1분 안팎 |
| Supabase | 데이터베이스 500MB, 일주일 동안 요청이 뜸하면 멈춤 | 편지 한 통에 한 줄(약 150바이트). 6시간마다 Worker가 깨워서 멈추지 않음 |
| GitHub | 공개 저장소 무료 | |
| **Anthropic(AI 편지)** | **무료 없음.** 쓴 만큼 낸다 | 긴 편지 한 통 약 70~100원, 오늘 운세 한 통 1~2원, 바로 편지 아래 AI 덧붙임 한 통 수십 원(어림값. 출력은 2,200토큰으로 막아 둬서 출력 값만 30원쯤이 상한) |

AI 편지 키를 넣지 않아도 사이트는 0원으로 돈다. 그때 편지는 생일을 넣자마자 나오는 바로 편지(AI 없음)와, 질문을 복사해 AI 앱에 붙여넣는 방식으로 받는다.
키를 넣으면 앱 안에서 편지가 바로 써진다. 돈이 새지 않게 하는 장치는 아래 '한도' 참고.

## 처음 한 번 (영은)

> 12/26 상태: 1번(Supabase 프로젝트 `jujus-letter`, 서울, Free, 표·함수)은 끝났다. Cloudflare 주소는 `https://jujus-letter.jujusletter.workers.dev`로 정해졌고 4번(주소 알려주기)도 끝났다.
> 남은 것: Cloudflare 가입 메일 인증 → 2번(GitHub 연결) → 3번(비밀 값). 아래 순서는 처음부터 다시 할 때를 위해 그대로 둔다.

### 1. Supabase
1. https://supabase.com/dashboard 가입(GitHub으로 로그인) → **New project**. 이름 `jujus-letter`, 지역 **Northeast Asia (Seoul)**, 비밀번호는 **Generate a password**, 플랜은 Free.
2. 왼쪽 **SQL Editor** → 새 쿼리에 `supabase/migrations/20261226000000_letter_server.sql` 내용을 통째로 붙여넣고 **Run**. (다시 돌려도 안전)
3. **Project Settings → API Keys**에서 두 값을 확인해 둔다: Project URL(`https://….supabase.co`)과 **Secret key**(`sb_secret_…`). 3단계에서 Cloudflare에 넣는다.

### 2. Cloudflare
1. https://dash.cloudflare.com 가입 → **Workers & Pages → Create application → GitHub** → `jujusletter/jujus-letter` 선택.
2. 프로젝트 이름은 꼭 `jujus-letter`(`wrangler.jsonc`의 name과 같아야 함). 빌드 명령 `npm run build`, 배포 명령 `npx wrangler deploy`, 브랜치 `main` → **Save and Deploy**.
3. 끝나면 `https://jujus-letter.<계정 이름>.workers.dev` 주소가 생긴다. 지금 계정 이름은 `jujusletter`라서 `https://jujus-letter.jujusletter.workers.dev`.

### 3. 비밀 값 넣기 (Cloudflare → jujus-letter → Settings → Variables and Secrets → Add, 종류는 반드시 **Secret**)
| 이름 | 값 |
|---|---|
| `SUPABASE_URL` | Supabase Project URL |
| `SUPABASE_SECRET_KEY` | Supabase Secret key |
| `ANTHROPIC_API_KEY` | (AI 편지를 켤 때만) https://platform.claude.com/settings/keys 에서 만든 키 |

세 값이 다 있어야 편지 서버가 켜진다(`/letter`가 `{"ok":true}`). 하나라도 없으면 꺼진 상태로 돌고, 앱은 복사·붙여넣기 방식으로 편지를 받는다.
비밀 값은 저장소, 채팅, 코드 어디에도 적지 않는다. 종류를 Secret이 아닌 Text로 넣으면 다음 배포 때 지워진다.

### 4. 주소 알려주기
`src/buildweb.py` 맨 위 `LETTER_API_ALT`에 `https://jujus-letter.jujusletter.workers.dev/letter`가 적혀 있다(12/26). 그래서 예전 GitHub Pages 주소로 들어온 사람도 편지 서버를 쓴다. 편지 서버가 꺼져 있거나 닿지 않으면 앱이 알아서 복사·붙여넣기 방식으로 돈다. 주소(계정 이름이나 도메인)를 바꾸면 여기도 고치고 다시 빌드한다.

### 5. (선택) 유입 측정
Mixpanel 토큰은 Cloudflare → jujus-letter → Settings → Build → Build variables에 `MIXPANEL_TOKEN`으로 넣는다(`TRACKING.md`). 안 넣으면 Mixpanel만 꺼진 채 배포된다.

## 한도 (돈이 새지 않게)
- Anthropic은 선불 충전이다. **$5만 충전하고 자동 충전(Auto reload)을 꺼 두면** 그 이상은 절대 안 나간다. 충전금이 떨어지면 편지 서버가 `503 down`을 돌려주고, 앱은 복사·붙여넣기 방식으로 넘어간다.
- `wrangler.jsonc`의 `vars`:
  - `FREE_PER_DAY` 한 사람(기기)이 하루에 받는 편지 수. 기본 3
  - `IP_PER_DAY` 같은 접속 주소에서 하루 합계. 기본 30 (기기 번호를 바꿔 가며 받는 것 막기)
  - `DAILY_CAP` 사이트 전체 하루 합계. 기본 100. 최악의 경우 하루 약 $7
  - `ALLOWED_ORIGINS` `/letter`를 불러도 되는 다른 사이트(예전 GitHub Pages 주소)
- 한도를 세는 곳은 Supabase다. Supabase에 닿지 않으면 편지를 쓰지 않는다(한도 없이 키가 쓰이는 일을 막으려고).

## 동작
- `GET /letter` → `{ok, free}`. 앱은 이걸 보고 서버가 있으면 바로 편지, 없으면 복사·붙여넣기 방식.
- `POST /letter` `{prompt | messages, tier, did, kind}` → 편지를 SSE로 흘려보냄 (Anthropic 스트림 그대로)
  - `quick` 오늘 운세(Haiku 5.5) / `default` 상담(Sonnet 5.5) / `complex` 편지·궁합(Sonnet 5.5)
  - `add` 바로 편지 아래 AI 덧붙임(Sonnet 5.5, 1,000자쯤, 생각 단계 없이 바로 씀). 12/26 영은이 고른 '좋은 모델' 방식. 앱에서 한 번 '응, 붙여 줘'를 누른 사람에게만, 한 사람 편지에만 붙는다. 하루 한도는 다른 편지와 같이 센다.
  - 오류: `429 quota`(내 하루 한도) / `429 sold_out`(사이트 전체 한도) / `503 busy`(잠시 뒤 다시) / `503 down`·`store`·`no_key`(서버 쉬는 중)
- 한 글자도 못 받고 실패한 편지는 횟수를 돌려준다.
- 접속 주소와 기기 번호는 날마다 달라지는 해시로만 저장한다. 횟수 줄은 이틀 뒤 지운다.

## 숫자 보기
Supabase → Table Editor → `letter_daily`: 날짜별 편지 수, 사람 수, 오류, 걸린 시간, 토큰, 어림 비용(달러).
Cloudflare → jujus-letter → Logs: 편지 서버 오류 기록.
AI 덧붙임이 30초 안에 끝나는지: Table Editor → `letter_log`에서 `tier`가 `add`인 줄의 `first_ms`(첫 글자까지)와 `total_ms`(끝까지). 12/26 기준 진짜 키로는 아직 못 쟀다. 30초를 넘으면 `worker/letter.js`의 `add`에서 `max_tokens`를, `src/app.html` `addPrompt`의 [분량]을 같이 줄인다.

후킹 질문 순위: `주소/stats.html#<코드>` 또는 Table Editor → `hook_rank` (`TRACKING.md`). `/hook`은 `SUPABASE_URL`만 있으면 돈다(secret 키가 없을 땐 `wrangler.jsonc`의 공개용 키로 `hook_` 함수 두 개만 부른다).

## 로컬에서 돌려보기
```
npm install
cp .dev.vars.example .dev.vars   # 값 채우기
npm run dev                       # http://localhost:8787
```
편지 서버 점검(진짜 Postgres + 가짜 Anthropic): `tests/letter.mjs` 맨 위 설명 참고.
AI 덧붙임 점검(데이터베이스 없이 가짜 AI·가짜 횟수 서버로): `npm run build && node tests/add.mjs`.

## 나중에 붙일 것
- 내 도메인: Cloudflare → jujus-letter → Settings → Domains & Routes. 주소가 바뀌면 브라우저에 저장된 생일·편지는 따라오지 않으니 사람이 늘기 전에 정한다.
- 유료: 로그인·결제는 `PAY.md`(12/28). AI로 쓰는 깊은 편지를 팔 때는 `/letter`가 `pay_order`의 산 편지를 확인하고 쓰게 이어 붙인다.
- 선물 편지 한 번만 쓰기(지금은 같은 폰에서만 막힘): 선물 코드를 Supabase에 적어 서버에서 확인.
