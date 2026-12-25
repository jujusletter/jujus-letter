// 측정 점검: 실제 화면을 눌러 보며 Mixpanel로 나갈 내용을 가로채 확인한다 (실제 전송 안 함).
// 실행: npm run build 후 `npx wrangler dev --port 8799` 를 켜 두고 `node tests/tracking.mjs`
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE || "http://localhost:8799";
const NAME = "홍길동테스트", BIRTH = "19980124";
const browser = await chromium.launch();
const all = [];

// 1~6은 숨겨 둔 앱까지 열어서(?all=1과 같은 상태) 보고, 간소화 화면은 7에서 따로 본다
async function device({ lite, ...opts } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opts });
  if (!lite) await ctx.addInitScript(() => { try { localStorage.setItem("jl-all", "1"); } catch {} });
  const sent = [], hooks = [];
  await ctx.route(/^https?:\/\/(?!localhost)/, (route) => {
    const r = route.request();
    if (r.url().startsWith("https://api-js.mixpanel.com/track/")) {
      const raw = new URLSearchParams(r.postData()).get("data");
      all.push(raw + r.url());
      // 후킹 질문 이벤트는 화면에 보이는 순서에 따라 끼어들어서 따로 모은다
      for (const e of JSON.parse(raw)) (/^hook_/.test(e.event) ? hooks : sent).push({ name: e.event, ...e.properties });
      return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, body: "1" });
    }
    return route.abort();
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => assert.fail("화면 오류: " + e.message));
  return { ctx, page, sent, hooks, names: () => sent.map((e) => e.name) };
}
const wait = (p, ms = 500) => p.waitForTimeout(ms);

// 1. 스토리 링크 → 일간 찾기 → 오늘의 편지 → 공유
{
  const d = await device(), p = d.page;
  await p.goto(BASE + "/s/ep03_soltal"); await wait(p);
  assert.equal(new URL(p.url()).pathname, "/ilgan/");
  assert.deepEqual(d.names(), ["visit"]);
  assert.equal([d.sent[0].source, d.sent[0].medium, d.sent[0].content].join(), "instagram,story,ep03_soltal");
  assert.equal(d.sent[0].is_returning, false);
  await p.fill("#f_birth", BIRTH); await p.click("#fform [type=submit]"); await wait(p);
  assert.equal(d.sent.at(-1).name, "saju_created"); assert.equal(d.sent.at(-1).place, "ilgan"); assert.ok(d.sent.at(-1).ilgan);
  await p.locator("[data-hook]").first().scrollIntoViewIfNeeded(); await wait(p, 900); // 결과 화면이 길어져 질문이 첫 화면 아래에 있음
  assert.equal(d.hooks[0].name, "hook_shown"); assert.match(d.hooks[0].question, /^[a-z0-9_]+$/); assert.equal(d.hooks[0].place, "ilgan");
  await p.click("[data-ev=to_today]"); await p.waitForURL(/go=today/); await wait(p);
  await p.click("[data-land]"); await wait(p);
  await p.fill("#q_name", NAME); await p.fill("#q_birth", BIRTH); await p.click("#qform [type=submit]"); await wait(p);
  await p.click("[data-act=draw]"); await wait(p, 900);
  await p.click("[data-act=mood][data-mq=\"0\"]"); await p.click("[data-act=mood][data-mq=\"1\"]"); await p.click("[data-act=moodGo]"); await wait(p);
  await p.click("[data-act=drawShare]"); await wait(p);
  assert.deepEqual(d.names(), ["visit", "saju_created", "app_opened_from_ilgan", "start_clicked", "saju_created", "daily_letter_opened", "mood_answered", "share_clicked"]);
  assert.equal(new Set(d.sent.map((e) => e.$device_id)).size, 1, "일간 찾기와 앱이 같은 사람으로 이어져야 함");
  assert.ok(d.sent.every((e) => e.content === "ep03_soltal"), "앱으로 넘어가도 콘텐츠 이름 유지");

  // 2. 다음 날 직접 다시 옴 → 재방문
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("jl-track")); s.firstDay--; s.lastDay--; s.seen -= 864e5; localStorage.setItem("jl-track", JSON.stringify(s)); });
  await p.goto("about:blank"); await p.goto(BASE + "/"); await wait(p);
  const v = d.sent.at(-1);
  assert.equal(v.name, "visit"); assert.equal(v.is_returning, true); assert.equal(v.visit_day_n, 2); assert.equal(v.first_content, "ep03_soltal");
  const n = d.sent.length; await p.reload(); await wait(p);
  assert.equal(d.sent.length, n, "새로고침은 새 방문이 아님");

  // 3. 다른 콘텐츠 링크로 다시 옴 → 처음 콘텐츠는 그대로, 마지막 콘텐츠만 바뀜
  await p.goto(BASE + "/t/th1224_gapmok/reunion"); await wait(p);
  assert.equal(new URL(p.url()).searchParams.get("go"), "reunion");
  const t = d.sent.at(-1);
  assert.equal([t.source, t.content, t.first_content, t.landing].join(), "threads,th1224_gapmok,ep03_soltal,reunion");
  await wait(p, 4300);
  assert.equal(new URL(p.url()).search, "?go=reunion", "이름표는 주소에서 지워져야 함");
  await d.ctx.close();
}

// 4. 생일을 넣자마자 바로 편지(AI 없음)를 받고 끝까지 읽음 → 평가 → AI 긴 편지 (편지 서버는 흉내)
{
  const d = await device(), p = d.page;
  await p.route("**/letter", (r) => r.request().method() === "GET"
    ? r.fulfill({ json: { ok: true, free: 3 } })
    : r.fulfill({ contentType: "text/event-stream", body: "data: " + JSON.stringify({ type: "content_block_delta", delta: { text: "## 비밀편지내용\n" + "긴 문단이에요.\n\n".repeat(80) } }) + "\n\n" }));
  await p.goto(BASE + "/b/ep02_dohwa/love"); await wait(p);
  await p.click("[data-land]"); await p.fill("#q_name", NAME); await p.fill("#q_birth", BIRTH); await p.click("#qform [type=submit]"); await wait(p);
  assert.ok(await p.locator("article.paper").count(), "생일을 넣으면 연애운 바로 편지가 바로 열려야 함");
  let t = d.sent.at(-1);
  assert.equal([t.name, t.letter, t.mode].join(), "letter_received,life,quick");
  await wait(p, 6500);
  assert.equal(d.sent.at(-1).name, "letter_received", "아직 안 내렸으면 다 읽음 아님");
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await wait(p, 1500);
  assert.equal(d.sent.at(-1).name, "letter_finished"); assert.equal(d.sent.at(-1).letter, "life");
  await p.click("[data-act=rate][data-v='1']"); await wait(p);
  t = d.sent.at(-1);
  assert.equal([t.name, t.letter, t.good, t.mode].join(), "letter_rated,life,true,quick");
  await p.click("[data-act=deepLetter]"); await wait(p);
  await p.locator("[data-act=letter]").first().click(); await wait(p, 1200);
  t = d.sent.at(-1);
  assert.equal([t.name, t.letter, t.mode].join(), "letter_received,life,ai");
  await d.ctx.close();
}

// 5. 주소에 이상한 값 → 그대로 나가지 않음 / 인앱 브라우저 추정
{
  const d = await device({ userAgent: "Mozilla/5.0 (iPhone) Instagram 300.0" }), p = d.page;
  await p.goto(BASE + "/?utm_source=" + encodeURIComponent("a@b.com 010-1234") + "&utm_content=x"); await wait(p);
  assert.equal(d.sent[0].source, "invalid");
  await d.ctx.clearCookies(); await p.evaluate(() => localStorage.clear());
  await p.goto("about:blank"); await p.goto(BASE + "/"); await wait(p);
  assert.equal([d.sent.at(-1).source, d.sent.at(-1).medium].join(), "instagram,untagged");
  await d.ctx.close();
}

// 6. 끄기: ?me=1, 개인정보 안내의 버튼
{
  const d = await device(), p = d.page;
  await p.goto(BASE + "/?me=1&go=love"); await wait(p); await p.click("[data-land]"); await wait(p);
  assert.equal(d.sent.length, 0); assert.equal(await p.evaluate(() => localStorage.getItem("skipgc")), "t");
  await p.goto(BASE + "/privacy"); assert.match(await p.textContent("#off"), /다시 켜기/);
  await p.click("#off"); await p.goto(BASE + "/"); await wait(p); assert.deepEqual(d.names(), ["visit"]);
  await p.goto(BASE + "/privacy"); await p.click("#off"); await p.goto(BASE + "/ilgan/"); await wait(p); assert.equal(d.sent.length, 1);
  await d.ctx.close();
}

// 7. 간소화 화면: 어떤 주소로 와도 일간 찾기 한 화면, 유입·주제는 남고, 질문은 그 자리에서 펼쳐짐
{
  const d = await device({ lite: true }), p = d.page;
  await p.goto(BASE + "/b/ep02_dohwa/love"); await p.waitForSelector("#f_birth"); await wait(p);
  assert.equal(new URL(p.url()).pathname, "/ilgan/");
  assert.deepEqual(d.names(), ["visit"], "넘어가는 동안 방문이 두 번 세어지지 않음");
  assert.equal([d.sent[0].source, d.sent[0].content, d.sent[0].landing].join(), "instagram,ep02_dohwa,love");
  await p.fill("#f_name", NAME); await p.fill("#f_birth", BIRTH); await wait(p);
  assert.ok(await p.locator("#live .lv").count(), "생일을 다 넣으면 바로 일간");
  await p.click("#fform [type=submit]"); await wait(p);
  assert.equal(await p.locator("#nav").isVisible(), false); assert.equal(await p.locator("[data-ev]").count(), 0, "앱으로 가는 길이 없어야 함");
  const before = p.url(), h = p.locator("[data-hook]").first(), id = await h.getAttribute("data-hook");
  await h.click(); await wait(p);
  assert.equal(p.url(), before); assert.match(await p.locator(".hk:visible").textContent(), /1월 10일 오픈/);
  assert.ok(d.hooks.some((e) => e.name === "hook_clicked" && e.question === id));
  await h.click(); assert.equal(await p.locator(".hk:visible").count(), 0, "다시 누르면 접힘");
  await d.ctx.close();
  // 이름표 없이 스레드에서 첫 주소로 온 사람도 어디서 왔는지 남음
  const t = await device({ lite: true });
  await t.page.goto(BASE + "/", { referer: "https://www.threads.net/" }); await t.page.waitForSelector("#f_birth"); await wait(t.page);
  assert.equal(t.sent[0].source, "threads"); await t.ctx.close();
}

// 8. 개인정보가 섞이지 않았는지 전체 확인
const blob = all.map(decodeURIComponent).join("\n");
for (const bad of [NAME, "홍길동", BIRTH, "1998", "비밀편지내용", "@b.com", "010-1234"]) assert.ok(!blob.includes(bad), "나가면 안 되는 값: " + bad);
await browser.close();
console.log(`통과: 전송 ${all.length}건 확인, 개인정보 없음`);
