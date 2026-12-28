// 카카오톡 봇(worker/bot.js), 봇 체험 화면(bot/), 앱인토스 미니앱(toss/)이 같이 쓰는 계산과 글.
// 태어난 날의 일주(60갑자 번호 0~59) 하나로만 계산한다. 생일 자체는 어디에도 넘기지 않아도 된다.
// 말투는 해요체(앱인토스 글쓰기 기준). 성별을 안 물으니 성별로 갈리는 말은 쓰지 않는다.

const GAN = "갑을병정무기경신임계", ZHI = "자축인묘진사오미신유술해";
const GAN_HANJA = "甲乙丙丁戊己庚辛壬癸", ZHI_HANJA = "子丑寅卯辰巳午未申酉戌亥";

// 일간 10개. icon = art/gan_<icon>.webp
export const ILGAN = [
  { ko: "갑목", thing: "큰 나무", icon: "gap", hook: "한번 정하면 직진하고, 꺾이면 돌아오지 않아요", traits: ["첫인상 판단이 잘 안 틀려요", "투덜대면서도 맡은 일은 끝내요", "부탁을 거절 못 해서 혼자 떠안아요"], love: "좋아하면 티가 다 나요. 밀고 당기기보다 먼저 다가가는 쪽이에요." },
  { ko: "을목", thing: "꽃과 덩굴", icon: "eul", hook: "순해 보여도 끝까지 살아남는 사람이에요", traits: ["낯선 곳에도 금방 적응해요", "사람을 통해 길이 열려요", "서운했던 일은 날짜까지 기억해요"], love: "다정하게 스며들어요. 기댈 곳이 없으면 금방 지쳐요." },
  { ko: "병화", thing: "태양", icon: "byeong", hook: "들어오면 분위기가 켜지는데 본인만 몰라요", traits: ["기분이 얼굴에 바로 나와요", "챙기는 게 애정 표현이에요", "화나도 다음 날 먼저 말을 걸어요"], love: "좋으면 바로 말해요. 썸이 길어지는 걸 못 견뎌요." },
  { ko: "정화", thing: "촛불", icon: "jeong", hook: "조용한데 한 사람에게만 아주 뜨거워요", traits: ["분위기와 감성을 맡고 있어요", "마음을 주면 끝까지 가요", "새벽에 생각이 많아져요"], love: "말없이 챙겨요. 서운해도 티를 안 내고 혼자 꺼져요." },
  { ko: "무토", thing: "큰 산", icon: "mu", hook: "다 받아 주다가 어느 날 한 번에 정리해요", traits: ["주변의 비밀을 많이 알고 있어요", "늘 가던 곳이 편해요", "화나면 오히려 조용해져요"], love: "시작은 느린데 한번 가면 오래가요." },
  { ko: "기토", thing: "논밭", icon: "gi", hook: "남은 다 챙기고 내 것은 못 챙겨요", traits: ["현실 감각이 좋아요", "사람을 키우는 재주가 있어요", "웃고 있어도 계산은 끝나 있어요"], love: "살뜰하게 챙겨 줘요. 받는 쪽이 되면 어색해해요." },
  { ko: "경금", thing: "칼과 바위", icon: "gyeong", hook: "의리로 사는데 말이 조금 날카로워요", traits: ["결정도 정리도 빨라요", "불공평한 걸 못 참아요", "뒤끝은 없는데 상대는 기억해요"], love: "마음은 직진인데 표현이 서툴러서 오해를 받아요." },
  { ko: "신금", thing: "보석", icon: "sin", hook: "예민한 게 아니라 디테일이 보이는 거예요", traits: ["마침표 하나로 기분을 읽어요", "예쁜 것을 먼저 알아봐요", "자존심이 세서 사과가 늦어요"], love: "기준이 까다로워요. 통과한 사람에게는 헌신해요." },
  { ko: "임수", thing: "바다", icon: "im", hook: "다 품는 것 같은데 속은 안 보여 줘요", traits: ["계획의 크기가 남달라요", "머리 회전이 빠르고 말을 잘해요", "갑자기 혼자 떠나고 싶어져요"], love: "붙잡히는 건 싫은데, 든든하게 잡아 주는 사람에게는 약해요." },
  { ko: "계수", thing: "이슬비", icon: "gye", hook: "조용히 있지만 사실 다 알고 있어요", traits: ["눈치와 직감이 잘 맞아요", "고민 상담이 자꾸 들어와요", "상상력이 풍부해요"], love: "무뚝뚝해도 꾸준히 챙겨 주는 사람에게 무너져요." },
];
// 일지 12개: [동물, 한 줄]
export const ILJI = [
  ["쥐", "밤이 되면 매력이 켜져요. 만나서보다 메시지에서 더 재밌는 사람이에요."], ["소", "혼자 있는 시간이 충전이에요. 묵묵히 버티는 힘이 좋아요."],
  ["호랑이", "가만히 있으면 답답해요. 새로운 곳에 가야 풀려요."], ["토끼", "꾸미지 않아도 눈길이 가요. 감정을 빨리 알아채요."],
  ["용", "속에 큰 계획을 품고 있어요. 혼자만의 세계가 있어요."], ["뱀", "눈치가 빠른데 티를 안 내요."],
  ["말", "들어오면 분위기가 바뀌어요. 숨겨도 기세가 보여요."], ["양", "순해 보이는데 고집이 있어요. 취향이 확실해요."],
  ["원숭이", "감으로 느끼고 논리로 확인해요. 일을 잘해요."], ["닭", "깔끔하고 세련됐어요. 거리를 두는 모습이 더 끌려요."],
  ["개", "내 사람에게만 다정해요. 밖에서는 은근히 벽이 있어요."], ["돼지", "속이 깊고 생각이 많아요. 여행을 가면 살아나요."],
];
// 오늘 일진의 천간이 내 일간에게 어떤 별인지: [기본 점수, 한 줄, 해 볼 일]
const DAY = {
  비견: [70, "내 페이스대로 가면 편한 날이에요", "혼자 정해도 되는 일부터 끝내기"], 겁재: [62, "사람 때문에 돈이나 시간이 새기 쉬운 날이에요", "약속은 하나만, 계산은 바로"],
  식신: [84, "먹고 웃는 복이 붙는 날이에요", "맛있는 한 끼 챙기기"], 상관: [72, "말이 술술 나오는 날이에요. 한마디만 덜 해도 이겨요", "보내기 전에 한 번 더 읽기"],
  편재: [82, "뜻밖의 연락이나 기회가 오기 쉬운 날이에요", "먼저 안부 보내기"], 정재: [86, "한 만큼 돌아오는 날이에요", "미뤄 둔 정산이나 정리 끝내기"],
  편관: [60, "할 일이 몰려서 어깨가 무거운 날이에요", "제일 급한 일 하나만 고르기"], 정관: [80, "반듯하게 굴면 인정받는 날이에요", "약속 시간 5분 먼저 가기"],
  편인: [68, "생각이 많아지는 날이에요. 결정은 내일이 나아요", "메모만 해 두고 자기"], 정인: [82, "도와주는 사람이 생기는 날이에요", "모르는 건 바로 물어보기"],
};
// 일지 두 개의 관계. 앱의 궁합 점수(engine.js compat)에서 일주 부분만 가져온 값.
const has = (list, a, b) => list.includes(a + b) || list.includes(b + a);
const LIUHE = ["자축", "인해", "묘술", "진유", "사신", "오미"], CHUNG = ["자오", "축미", "인신", "묘유", "진술", "사해"];
const HYEONG = ["인사", "사신", "인신", "축술", "술미", "축미", "자묘"], WONJIN = ["자미", "축오", "인유", "묘진", "사술", "해신"], HAE = ["자미", "축오", "인사", "묘진", "신해", "유술"];
const GANHAP = ["갑기", "을경", "병신", "정임", "무계"], GANCHUNG = ["갑경", "을신", "병임", "정계"];

/* ── 날짜 ── */
function jdn(y, m, d) { const a = Math.floor((14 - m) / 12), Y = y + 4800 - a, M = m + 12 * a - 3; return d + Math.floor((153 * M + 2) / 5) + 365 * Y + Math.floor(Y / 4) - Math.floor(Y / 100) + Math.floor(Y / 400) - 32045; }
export const dayIndex = (y, m, d) => (jdn(y, m, d) + 49) % 60;
export const isDay = (v) => Number.isInteger(v) && v >= 0 && v < 60;
export function kst(now = Date.now()) { const t = new Date(now + 9 * 3600e3); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]; }
export const todayIndex = (now) => dayIndex(...kst(now));
/** 19980124, 980124, 1998.1.24, 1998년 1월 24일(양력) → [y,m,d]. 없는 날짜나 앞으로 올 날짜면 null */
export function parseDate(s, now) {
  const t = String(s).trim(), p = t.split(/\D+/).filter(Boolean);
  let y, m, d;
  if (p.length === 3) [y, m, d] = p; else if (p.length === 1 && p[0].length === 8) [y, m, d] = [p[0].slice(0, 4), p[0].slice(4, 6), p[0].slice(6)];
  else if (p.length === 1 && p[0].length === 6) [y, m, d] = [p[0].slice(0, 2), p[0].slice(2, 4), p[0].slice(4)];
  else return null;
  if (y.length === 2) y = (+y > kst(now)[0] % 100 ? "19" : "20") + y;
  y = +y; m = +m; d = +d;
  const back = new Date(Date.UTC(y, m - 1, d)), n = kst(now);
  if (y < 1900 || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d || y * 1e4 + m * 100 + d > n[0] * 1e4 + n[1] * 100 + n[2]) return null;
  return [y, m, d];
}

/* ── 계산 ── */
export function me(i) {
  const g = i % 10, z = i % 12;
  return { i, ...ILGAN[g], ilju: GAN[g] + ZHI[z], hanja: GAN_HANJA[g], hanjaZ: ZHI_HANJA[z], ani: ILJI[z][0], day: ILJI[z][1] };
}
function tenGod(a, b) { // a = 내 천간 번호, b = 상대 천간 번호
  const k = (Math.floor(b / 2) - Math.floor(a / 2) + 5) % 5, same = a % 2 === b % 2;
  return [["비견", "겁재"], ["식신", "상관"], ["편재", "정재"], ["편관", "정관"], ["편인", "정인"]][k][same ? 0 : 1];
}
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export function today(i, now) {
  const t = todayIndex(now), star = tenGod(i % 10, t % 10), [base, line, act] = DAY[star], a = ZHI[i % 12], b = ZHI[t % 12];
  let n = base;
  if (has(LIUHE, a, b)) n += 10; else if (i % 12 !== t % 12 && (i - t) % 4 === 0) n += 6; else if (a === b) n += 2;
  if (has(CHUNG, a, b)) n -= 12; else if (has(WONJIN, a, b) || has(HAE, a, b)) n -= 5; else if (has(HYEONG, a, b)) n -= 4;
  return { score: clamp(n, 45, 97), star, line, act, iljin: GAN[t % 10] + ZHI[t % 12] };
}
/** 두 사람의 일주 궁합(태어난 날만). why = 근거, [더하기인지, 글] */
export function match(i, j) {
  const g = GAN[i % 10], h = GAN[j % 10], a = ZHI[i % 12], b = ZHI[j % 12], e = Math.floor((i % 10) / 2), f = Math.floor((j % 10) / 2), why = [];
  let n = 70;
  const add = (v, t) => { n += v; why.push([v > 0, t]); };
  if (has(GANHAP, g, h)) add(16, `${g}${h}합, 서로 끌어당기는 사이예요`);
  else if ((e + 1) % 5 === f || (f + 1) % 5 === e) add(8, "한쪽이 다른 쪽을 키워 주는 사이예요");
  else if (e === f) add(5, "기운이 같아서 친구처럼 편해요");
  else if (has(GANCHUNG, g, h)) add(-7, `${g}${h}충, 끌리는 만큼 부딪혀요`);
  else add(-3, "기질이 달라서 맞춰 갈 게 있어요");
  if (has(LIUHE, a, b)) add(12, `${a}${b} 육합, 같이 있으면 생활이 편해요`);
  else if (i % 12 !== j % 12 && (i - j) % 4 === 0) add(8, `${a}${b} 삼합, 같은 방향을 봐요`);
  else if (a === b) add(3, "생활 리듬이 비슷해요");
  if (has(CHUNG, a, b)) add(-8, `${a}${b}충, 생활 방식이 달라요`);
  if (has(HYEONG, a, b)) add(-4, `${a}${b}형, 작은 말다툼을 조심해요`);
  if (has(WONJIN, a, b)) add(-5, `${a}${b} 원진, 서운함은 그날 풀어요`);
  else if (has(HAE, a, b)) add(-3, `${a}${b} 해, 돌려 말하면 꼬여요`);
  const score = clamp(n, 50, 98);
  return { score, why, title: score >= 90 ? "찰떡이에요" : score >= 80 ? "잘 맞아요" : score >= 70 ? "편안한 사이예요" : score >= 62 ? "맞춰 가는 사이예요" : "다른 점이 재밌는 사이예요" };
}

/* ── 카카오톡 봇: 말 알아듣기 → 답장 만들기 ── */
export const HELP = "생일로 보는 우리 방 사주 봇이에요.\n\n· 980124 : 그날 태어난 사람의 일간\n· 980124 990301 : 두 사람 궁합\n· 등록 980124 : 우리 방 순위에 들어가기\n· 오늘 : 우리 방 오늘의 순위\n· 짝꿍 : 우리 방에서 제일 잘 맞는 둘\n· 빼기 : 내 기록 지우기\n\n생일은 양력으로 적어 주세요. 방에 생일을 적기 싫으면 '몰래 등록' 버튼을 쓰면 돼요. 등록해도 생일은 저장하지 않고, 태어난 날의 일주만 저장해요. 재미로 봐 주세요.";
export const COMMANDS = [["오늘", "우리 방 오늘의 순위"], ["짝꿍", "우리 방에서 제일 잘 맞는 둘"], ["등록", "우리 방 순위에 들어가기"], ["빼기", "내 기록 지우기"], ["도움말", "쓰는 법"]];

const DATE = /\d{4}\s*[.\-/년]\s*\d{1,2}\s*[.\-/월]\s*\d{1,2}|(?<!\d)(?:\d{8}|\d{6})(?!\d)/g;
/** 받은 말 → {cmd, days?}. 봇을 부른 @이름은 떼고 본다 */
export function parse(text, now) {
  const t = String(text || "").slice(0, 200).replace(/@\S+/g, " ").replace(/\s+/g, " ").trim();
  if (/음력/.test(t)) return { cmd: "lunar" };
  const raw = t.match(DATE) || [], days = raw.map((x) => parseDate(x, now));
  if (days.includes(null) || (!raw.length && /\d{5,}/.test(t))) return { cmd: "baddate" };
  const idx = days.map((d) => dayIndex(...d));
  if (/빼기|빼줘|빼 줘|삭제|탈퇴/.test(t)) return { cmd: "drop" };
  if (/등록|참여/.test(t)) return idx.length ? { cmd: "put", days: idx.slice(0, 1) } : { cmd: "how" };
  if (idx.length >= 2) return { cmd: "match", days: idx.slice(0, 2) };
  if (idx.length === 1) return { cmd: "one", days: idx };
  if (/짝꿍|궁합|케미/.test(t)) return { cmd: "pairs" };
  if (/오늘|순위|운세|랭킹|우리 ?방/.test(t)) return { cmd: "rank" };
  return { cmd: t && !/도움|안녕|사용법|help/i.test(t) ? "unknown" : "help" };
}
export const needsRoom = (cmd) => ["put", "drop", "rank", "pairs"].includes(cmd);

const text = (t) => ({ simpleText: { text: t } });
const say = (label, messageText) => ({ action: "message", label, messageText });
const card = (title, description, buttons) => ({ textCard: { title, description, buttons, buttonLayout: "vertical" } });

/** ctx = {site, room:[{user, day}] | null(저장소 꺼짐), now}. 돌려주는 값은 카카오 SkillResponse */
export function render(p, ctx) {
  const { site, room, now } = ctx, mentions = {};
  const at = (user) => { const k = "u" + (Object.keys(mentions).length + 1), old = Object.keys(mentions).find((x) => mentions[x].id === user); if (!old) mentions[k] = { type: "botUserKey", id: user }; return `{{#mentions.${old || k}}}`; };
  const secret = { action: "webLink", label: "몰래 등록", webLinkUrl: `${site}/bot/` };
  const out = (...outputs) => { const r = { version: "2.0", template: { outputs } }; if (Object.keys(mentions).length) r.extra = { mentions }; return r; };
  const [y, m, d] = kst(now), date = `${m}월 ${d}일`;
  if (needsRoom(p.cmd) && !room) return out(text("지금은 우리 방 기능을 쉬고 있어요. 생일을 적으면 일간과 궁합은 바로 볼 수 있어요. (예: 980124)"));
  switch (p.cmd) {
    case "one": {
      const x = me(p.days[0]), t = today(x.i, now);
      return out(card(`${x.ko}, ${x.thing}`, `${x.hook}.\n\n· ${x.traits.join("\n· ")}\n\n연애할 때: ${x.love}\n\n오늘 ${t.score}점: ${t.line}.`, [secret, say("우리 방 오늘 순위", "오늘")]));
    }
    case "match": {
      const [a, b] = p.days.map(me), r = match(a.i, b.i);
      return out(card(`${a.ko} × ${b.ko} ${r.score}점`, `${r.title}.\n\n${r.why.map((w) => (w[0] ? "＋ " : "－ ") + w[1]).join("\n")}\n\n태어난 날만으로 본 간단 궁합이에요.`, [say("우리 방 짝꿍", "짝꿍")]));
    }
    case "put": { const x = me(p.days[0]); return out(text(`${at(ctx.user)} 등록했어요. ${x.ko}(${x.thing}), ${x.ilju}일주예요.\n지금 우리 방 ${room.length}명. '오늘'이라고 부르면 순위가 나와요.`)); }
    case "drop": return out(text(`${at(ctx.user)} 우리 방 기록에서 지웠어요.`));
    case "how": return out(card("우리 방 순위에 들어가기", "봇을 부르고 '등록 980124'처럼 양력 생일을 적어 주세요. 방에 생일을 적기 싫으면 아래 버튼으로 몰래 등록할 수 있어요.", [secret]));
    case "rank": {
      if (!room.length) return out(card(`${date} 우리 방 순위`, "아직 등록한 사람이 없어요. 한 명씩 등록하면 매일 순위가 나와요.", [secret, say("쓰는 법", "도움말")]));
      const rows = room.map((r) => ({ ...r, t: today(r.day, now) })).sort((a, b) => b.t.score - a.t.score || a.day - b.day).slice(0, 10);
      const top = rows[0], last = rows.at(-1);
      return out(text(`${date} 우리 방 순위 (${top.t.iljin}일)\n\n${rows.map((r, i) => `${i + 1}위 ${at(r.user)} ${r.t.score}점 · ${me(r.day).ko}`).join("\n")}\n\n1위: ${top.t.line}.${rows.length > 1 ? `\n${rows.length}위: ${last.t.act}. 이거 하나만 해도 돼요.` : ""}`),
        card("아직 순위에 없나요?", "생일을 방에 적지 않고 등록할 수 있어요.", [secret, say("우리 방 짝꿍", "짝꿍")]));
    }
    case "pairs": {
      if (room.length < 2) return out(card("우리 방 짝꿍", `두 명부터 볼 수 있어요. 지금은 ${room.length}명이 등록했어요.`, [secret]));
      const all = [];
      room.forEach((a, i) => room.slice(i + 1).forEach((b) => all.push({ a, b, r: match(a.day, b.day) })));
      const best = all.sort((x, z) => z.r.score - x.r.score).slice(0, 3), good = best[0].r.why.find((w) => w[0]);
      return out(text(`우리 방 짝꿍\n\n${best.map((x, i) => `${i + 1}위 ${at(x.a.user)} × ${at(x.b.user)} ${x.r.score}점`).join("\n")}\n\n1위 둘은 ${good ? good[1] : best[0].r.title}.\n태어난 날만으로 본 간단 궁합이에요.`));
    }
    case "lunar": return out(text("양력 생일로 적어 주세요. 음력만 알면 여기서 바꿔서 볼 수 있어요.\n" + site + "/ilgan/"));
    case "baddate": return out(text("날짜를 못 알아들었어요. 양력 생일을 980124나 19980124처럼 적어 주세요."));
    case "hello": return out(card("안녕하세요, 주주예요", "우리 방 사람들 생일로 오늘의 순위와 짝꿍을 봐 드려요. 한 명씩 등록해 주세요.", [secret, say("쓰는 법", "도움말")]));
    case "help": return out(card("이렇게 불러 주세요", "· 980124 : 일간 보기\n· 980124 990301 : 둘의 궁합\n· 등록 980124 : 순위에 들어가기\n· 오늘 / 짝꿍 : 우리 방 결과", [{ action: "mention", label: "봇 부르기" }, secret, { action: "guide", label: "자세한 도움말" }]));
    default: return out(card("그 말은 아직 몰라요", "'오늘', '짝꿍' 또는 양력 생일(980124)을 적어 주세요.", [{ action: "mention", label: "봇 부르기" }, { action: "guide", label: "도움말" }]));
  }
}
