// 앱인토스 미니앱 화면. 로그인·서버·외부 링크 없음. 생일은 이 기기의 토스 저장소에만 둔다.
import { graniteEvent, Screen, Share, Storage } from "@apps-in-toss/web-framework";
import { dayIndex, kst, match, me, parseDate, today } from "../../src/bot/core.js";

const app = document.getElementById("app"), KEY = "birth", DAYS = "일월화수목금토";
let mine = null, view = "home", other = null, shared = false;

/* 토스 밖(브라우저 미리 보기)에서는 SDK가 없으니 이 기기의 localStorage로 대신한다 */
const quiet = async (f, g) => { try { return await f(); } catch { try { return g && g(); } catch { return null; } } };
const load = () => quiet(() => Storage.getItem(KEY), () => localStorage.getItem(KEY));
const save = (v) => quiet(() => Storage.setItem(KEY, v), () => localStorage.setItem(KEY, v));
const wipe = () => quiet(() => Storage.removeItem(KEY), () => localStorage.removeItem(KEY));
const toIdx = (v) => { const d = parseDate(v); return d && String(v).replace(/\D/g, "").length === 8 ? dayIndex(...d) : null; };

const field = (id, label) => `<label for="${id}">${label}</label><input id="${id}" inputmode="numeric" maxlength="8" placeholder="19980124" autocomplete="off"><p class="e" id="err" role="status"></p>`;
const pic = (x) => `<img src="./art/gan_${x.icon}.webp" alt="${x.thing} 그림">`;

const VIEWS = {
  home: () => `<img class="rab" src="./art/rabbit.webp" alt="달리는 토끼 그림"><h1>생일 하나로 보는<br>오늘의 나</h1>
    <p>태어난 날의 일주로 오늘 점수와 이번 주 흐름, 둘의 궁합을 봐요.</p>
    <form data-f="mine">${field("b", "양력 생년월일 8자리")}<button class="main" disabled>오늘 점수 보기</button></form>
    <p class="s">생일은 이 기기에만 저장하고 밖으로 보내지 않아요.</p>`,
  today: () => {
    const x = me(mine), t = today(mine), [, m, d] = kst();
    const week = Array.from({ length: 7 }, (_, k) => { const at = Date.now() + k * 864e5, [yy, mm, dd] = kst(at); return { s: today(mine, at).score, n: k ? DAYS[new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay()] : "오늘" }; });
    const best = week.reduce((a, b) => (b.s > a.s ? b : a));
    return `<section class="day"><h3>${m}월 ${d}일, ${x.ko}의 하루</h3><div class="n">${t.score}<i>점</i></div><p class="l">${t.line}.</p>
      <div class="do"><b>오늘 하나만 한다면</b><br>${t.act}</div></section>
      <h2>${best.n === "오늘" ? "이번 주는 오늘이 제일 좋아요" : `이번 주는 ${best.n}요일이 제일 좋아요`}</h2>
      <div class="wk">${week.map((w, k) => `<div${k ? "" : ' class="on"'}>${w.s}<i style="height:${Math.round((w.s - 35) * 1.5)}px"></i>${w.n}</div>`).join("")}</div>
      <h2>타고난 나</h2><div class="id">${pic(x)}<div><h3>${x.ko}, ${x.thing}</h3><p class="s">${x.ilju}일주 · ${x.ani}의 날에 태어났어요</p></div></div>
      <p class="pk">${x.hook}.</p><ul>${x.traits.map((v) => `<li>${v}</li>`).join("")}<li><b>연애할 때</b><br>${x.love}</li><li><b>${x.ani}의 날</b><br>${x.day}</li></ul>
      <button class="main" data-go="pair">둘의 궁합 보기</button><button class="sub" data-act="share">오늘 점수 공유하기</button>
      <p class="s">점수는 오늘 날짜의 간지(${t.iljin}일)와 내 일주를 견줘서 계산해요. 태어난 시간은 쓰지 않아요. 재미로 봐 주세요. 앱 안의 그림은 AI로 그린 뒤 다듬었어요.</p>
      <button class="txt" data-act="wipe">저장한 생일 지우고 다시 넣기</button>`;
  },
  pair: () => `<h1>누구와 맞춰 볼까요?</h1><p>상대의 양력 생일을 적어 주세요. 상대의 생일은 저장하지 않아요.</p>
    <form data-f="other">${field("b", "상대의 생년월일 8자리")}<button class="main" disabled>궁합 보기</button></form>`,
  result: () => {
    const a = me(mine), b = me(other), r = match(mine, other);
    return `<section class="day"><div class="two"><div>${pic(a)}<br>나 · ${a.ko}</div><div>×</div><div>${pic(b)}<br>상대 · ${b.ko}</div></div>
      <div class="n">${r.score}<i>점</i></div><p class="l">${r.title}.</p></section>
      <h2>왜 이 점수인가요?</h2><ul>${r.why.map(([ok, t]) => `<li><b>${ok ? "잘 맞는 점" : "맞춰 갈 점"}</b><br>${t}.</li>`).join("")}</ul>
      <h2>상대는 이런 사람이에요</h2><p class="pk">${b.hook}.</p><p>${b.love}</p>
      <button class="main" data-go="pair">다른 사람과 보기</button><button class="sub" data-act="share">궁합 공유하기</button>
      <p class="s">태어난 날만으로 본 간단 궁합이에요. 재미로 봐 주세요.</p>`;
  },
};
function show(v) { view = v; app.innerHTML = VIEWS[v](); window.scrollTo(0, 0); }

/* 뒤로 가기: 결과 → 상대 생일 → 오늘 → 닫기. 홈 버튼: 맨 앞 화면 */
const front = () => (mine == null ? "home" : "today");
function back() { if (view === "result") show("pair"); else if (view === "pair") show("today"); else quiet(() => Screen.close()); }
quiet(() => graniteEvent.addEventListener("backEvent", { onEvent: back, onError() {} }));
quiet(() => graniteEvent.addEventListener("homeEvent", { onEvent: () => show(front()), onError() {} }));

app.addEventListener("input", (e) => {
  const v = e.target.value, full = v.replace(/\D/g, "").length === 8, i = toIdx(v);
  e.target.form.querySelector(".main").disabled = i == null;
  document.getElementById("err").textContent = full && i == null ? "날짜를 다시 확인해 주세요." : i == null ? "" : `${me(i).ko}, ${me(i).thing}`;
});
app.addEventListener("submit", (e) => {
  e.preventDefault();
  const v = e.target.querySelector("input").value, i = toIdx(v);
  if (i == null) return;
  if (e.target.dataset.f === "mine") { mine = i; save(v.replace(/\D/g, "")); show("today"); } else { other = i; show("result"); }
});
app.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-go],[data-act]");
  if (!b) return;
  if (b.dataset.go) return show(b.dataset.go);
  if (b.dataset.act === "wipe") { await wipe(); mine = other = null; return show("home"); }
  if (shared) return; // 공유 창이 떠 있는 동안 또 눌러도 한 번만
  shared = true;
  const say = view === "result" ? `우리 궁합 ${match(mine, other).score}점이래요.` : `오늘 제 점수는 ${today(mine).score}점이에요.`;
  await quiet(async () => { const link = await Share.createLink({ path: "intoss://jujus-letter" }); await Share.sendMessage({ message: `${say} 생일만 넣으면 볼 수 있어요.\n${link}` }); });
  shared = false;
});

load().then((v) => { const i = v ? toIdx(v) : null; if (i != null) mine = i; show(front()); });
