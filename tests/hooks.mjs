// 후킹 질문 점검: 진짜 Worker(wrangler dev) + 진짜 Postgres(anon 역할로 함수만 호출) + 진짜 화면.
// 준비: Postgres에 역할(anon, authenticated, service_role)을 만들고 supabase/migrations/*.sql을 넣는다.
// 실행: npm run build && PSQL="psql -h 127.0.0.1 -U postgres hooks" CODE=<순위 화면 코드> node tests/hooks.mjs
// CODE가 없으면 순위 화면 내용은 건너뛴다. 표를 비우고 시작하니 진짜 데이터베이스에 대고 돌리지 않는다.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import http from "node:http";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const [bin, ...args] = (process.env.PSQL || "psql hooks").split(" ");
assert.ok(!/supabase/.test(process.env.PSQL || ""), "진짜 데이터베이스에서는 돌리지 않는다");
const sql = (q) => execFileSync(bin, [...args, "-qAt", "-v", "ON_ERROR_STOP=1", "-c", q]).toString().trim();
const lit = (v) => (v === null ? "null" : Array.isArray(v) ? `array[${v.map(lit).join(",")}]::text[]` : `'${String(v).replace(/'/g, "''")}'`);
const MOCK = 8793, PORT = 8794, BASE = `http://127.0.0.1:${PORT}`;
const bodies = [];
const mock = http.createServer(async (req, res) => {
  let raw = ""; for await (const c of req) raw += c;
  assert.equal(req.headers.apikey, "sb_publishable_test");
  bodies.push(raw);
  const fn = req.url.split("/").pop(), a = JSON.parse(raw);
  const out = sql(`set role anon; select public.${fn}(${Object.entries(a).map(([k, v]) => `${k} => ${lit(v)}`).join(", ")})`);
  if (fn === "hook_hit") { res.writeHead(204); return res.end(); }
  res.writeHead(200, { "content-type": "application/json" }); res.end(out || "null");
}).listen(MOCK);
const dev = spawn("npx", ["wrangler", "dev", "--port", String(PORT), "--ip", "127.0.0.1", "--var", `SUPABASE_URL:http://127.0.0.1:${MOCK}`, "--var", "SUPABASE_PUBLISHABLE_KEY:sb_publishable_test"],
  { stdio: "ignore", env: { ...process.env, CI: "1" }, detached: true });
const stop = () => { try { process.kill(-dev.pid, "SIGKILL"); } catch {} mock.close(); };
process.on("uncaughtException", (e) => { console.error(e); stop(); process.exit(1); });

sql("truncate public.hook_daily, public.hook_src_daily");
for (let i = 0; ; i++) { try { await fetch(BASE + "/ilgan/"); break; } catch { assert.ok(i < 60, "wrangler가 안 켜짐"); await new Promise((r) => setTimeout(r, 500)); } }
const post = (body, origin = BASE) => fetch(BASE + "/hook", { method: "POST", headers: { origin }, body: typeof body === "string" ? body : JSON.stringify(body) });
const row = (id) => sql(`select sum(seen)||'/'||sum(clicked) from public.hook_daily where item='${id}'`);

// 1. 서버: 모르는 사이트·이상한 값은 안 받고, 표는 anon이 직접 못 읽는다
assert.equal((await post({ seen: ["t_a"] }, "https://evil.example")).status, 403);
assert.equal((await post("{")).status, 400);
assert.equal((await post({ seen: ["'; drop table x", "홍길동", 1] })).status, 400);
assert.equal((await post({ seen: ["t_a", "t_a"], clicked: ["t_a"] })).status, 204);
assert.equal(row("t_a"), "1/1");
assert.throws(() => execFileSync(bin, [...args, "-c", "set role anon; select * from public.hook_daily"], { stdio: "pipe" }), /permission denied/);
for (let i = 0; i < 11; i++) sql(`set role anon; select public.hook_hit((now() at time zone 'Asia/Seoul')::date, array[${[...Array(6)].map((_, k) => `'junk_${i}_${k}'`)}]::text[], '{}')`);
assert.ok(+sql("select count(*) from public.hook_daily") <= 66, "하루 가짓수가 막혀야 함");
assert.equal((await fetch(BASE + "/hook", { headers: { "x-code": "wrong" } })).status, 403);
sql("truncate public.hook_daily, public.hook_src_daily");

// 2. 화면: 일간 찾기 → 질문 3개 → 누르면 생일이 채워진 채로 성별만 고르고 편지
const browser = await chromium.launch(), wait = (p, ms = 700) => p.waitForTimeout(ms);
// 숨겨 둔 앱까지 열린 상태(?all=1)로 본다. lite = 지금 손님이 보는 간소화 화면
async function phone(lite) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  if (!lite) await ctx.addInitScript(() => { try { localStorage.setItem("jl-all", "1"); } catch {} });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  const page = await ctx.newPage(); page.on("pageerror", (e) => assert.fail("화면 오류: " + e.message));
  return { ctx, page };
}
const toIlgan = async (p, birth) => { await p.goto(BASE + "/ilgan/"); await p.fill("#f_birth", birth); await p.click("#fform [type=submit]"); await wait(p, 300); };
{
  const { ctx, page: p } = await phone();
  await toIlgan(p, "19980124");
  const ids = await p.$$eval("[data-hook]", (l) => l.map((x) => x.dataset.hook));
  const list = await p.evaluate(() => JujuHooks.list);
  assert.equal(new Set(ids).size, 3);
  assert.equal(row(ids[2]), "", "아직 화면에 안 보인 질문은 세지 않음");
  for (const id of ids) { await p.locator(`[data-hook=${id}]`).scrollIntoViewIfNeeded(); await wait(p); }
  await wait(p);
  assert.deepEqual(ids.map(row), ["1/0", "1/0", "1/0"]);
  const isLetter = (x) => list.find((h) => h.id === x).go === "letters";
  const letter = ids.find(isLetter);
  await p.click(`[data-hook=${letter}]`); await p.waitForSelector("#q_birth"); await wait(p);
  assert.equal(row(letter), "1/1");
  assert.equal(await p.inputValue("#q_birth"), "19980124");
  assert.ok(!p.url().includes("1998"), "생일이 주소에 없어야 함");
  assert.equal(await p.evaluate(() => sessionStorage.getItem("jl-birth")), null);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + "/form.png" });
  await p.click("#qform [type=submit]"); await wait(p);
  assert.ok(await p.locator("article.paper").count(), "편지가 바로 열려야 함");
  // 같은 날 또 봐도 한 사람, 이미 넣은 생일이면 폼 없이 바로 편지
  await toIlgan(p, "19980124");
  const again = await p.$$eval("[data-hook]", (l) => l.map((x) => x.dataset.hook));
  const id = again.find((x) => isLetter(x) && x !== letter) || again.find(isLetter);
  await p.locator(`[data-hook=${id}]`).scrollIntoViewIfNeeded(); await p.click(`[data-hook=${id}]`); await p.waitForSelector("article.paper"); await wait(p);
  assert.equal(row(id), "1/1"); assert.equal(row("step_land"), "1/0"); assert.equal(row("step_ilgan"), "1/0");
  // 다른 사람 생일이면 그 사람으로 새로 받음
  await toIlgan(p, "19951003"); await p.click("[data-hook] >> nth=0"); await p.waitForSelector("#q_birth");
  assert.equal(await p.inputValue("#q_birth"), "19951003");
  await ctx.close();
}
// 2-1. 생일만 넣고 일간을 본 사람(step_birth)과 '더 자세히 보기'까지 누른 사람(step_ilgan)은 따로 세어짐
{
  const { ctx, page: p } = await phone(true);
  sql("truncate public.hook_daily, public.hook_src_daily");
  await p.goto(BASE + "/ilgan/"); await p.fill("#f_birth", "1998012"); await wait(p, 300);
  assert.equal(row("step_birth"), "", "생일을 덜 넣으면 세지 않음");
  await p.fill("#f_birth", "19980124"); await wait(p, 300);
  assert.equal(row("step_birth"), "1/0"); assert.equal(row("step_ilgan"), "", "아직 자세히 보지 않음");
  await p.fill("#f_birth", "19951003"); await wait(p, 300);
  assert.equal(row("step_birth"), "1/0", "생일을 바꿔도 하루 한 번");
  await p.click("#fform [type=submit]"); await wait(p, 300);
  assert.equal(row("step_ilgan"), "1/0"); assert.equal(row("step_birth"), "1/0");
  await ctx.close();
}
// 3. 모든 질문이 약속한 화면으로 가고, 앱 첫 화면의 질문도 세어짐. 측정을 끄면 안 나감
{
  const { ctx, page: p } = await phone();
  await p.goto(BASE + "/?go=first"); await p.fill("#q_birth", "19980124"); await p.click("#qform [type=submit]"); await wait(p);
  assert.equal(await p.locator("button[data-hook]").count(), 3);
  for (const x of await p.evaluate(() => JujuHooks.list)) {
    await p.goto("about:blank"); await p.goto(`${BASE}/?q=${x.id}&src=ilgan`); await wait(p, 400);
    if (x.go === "letters") assert.ok(await p.locator("article.paper").count(), x.id);
    else assert.match(p.url(), new RegExp("#" + x.go), x.id);
  }
  const n = bodies.length;
  await p.goto("about:blank"); await p.goto(BASE + "/ilgan/?me=1"); await p.fill("#f_birth", "19980124"); await p.click("#fform [type=submit]"); await p.locator("[data-hook]").first().scrollIntoViewIfNeeded(); await wait(p, 1200);
  assert.equal(bodies.length, n, "측정을 끄면 아무것도 안 나감");
  await ctx.close();
}
// 간소화 화면: 누르면 이동 없이 맛보기가 펼쳐지고 똑같이 세어짐
{
  const { ctx, page: p } = await phone(true);
  sql("truncate public.hook_daily, public.hook_src_daily");
  await toIlgan(p, "19980124"); const h = p.locator("[data-hook]").first(), id = await h.getAttribute("data-hook");
  await h.click(); await wait(p);
  assert.match(p.url(), /\/ilgan\/$/); assert.match(await p.locator(".hk:visible").textContent(), /오픈/); assert.equal(row(id), "1/1");
  for (const x of await p.evaluate(() => JujuHooks.list)) assert.ok(x.t, x.id + ": 맛보기 주제 t가 있어야 함");
  await ctx.close();
}
for (const b of bodies.filter((b) => !b.includes("p_code"))) assert.deepEqual(Object.keys(JSON.parse(b)).sort(), ["p_clicked", "p_day", "p_seen", "p_src"]);
// 3-1. 콘텐츠 링크로 온 사람은 그 이름표로 따로 세어짐
{
  const { ctx, page: p } = await phone();
  await p.goto(BASE + "/s/ep03_soltal"); await p.fill("#f_birth", "19980124"); await p.click("#fform [type=submit]"); await wait(p, 300);
  await p.locator("[data-hook]").first().scrollIntoViewIfNeeded(); const id = await p.getAttribute("[data-hook]", "data-hook"); await p.click("[data-hook]"); await p.waitForSelector("#q_birth"); await wait(p);
  const by = (item) => sql(`select seen||'/'||clicked from public.hook_src_daily where item='${item}' and src='instagram.story.ep03_soltal'`);
  assert.equal(by(id), "1/1"); assert.equal(by("step_land"), "1/0"); assert.equal(by("step_ilgan"), "1/0");
  assert.equal((await post({ seen: ["t_b"], src: "a@b.com 010" })).status, 204);
  assert.equal(sql("select src from public.hook_src_daily where item='t_b'"), "", "이상한 이름표는 버림");
  await ctx.close();
}

// 4. 순위 화면
if (process.env.CODE) {
  sql("truncate public.hook_daily, public.hook_src_daily");
  const S='instagram.story.ep03_soltal', T='threads.post.th1226_nampyeon';
  sql(`insert into public.hook_src_daily (day,item,src,seen,clicked) values (current_date,'ex_only_me','${S}',240,62),(current_date,'avoid_man','${S}',231,38),(current_date,'husband_luck','${T}',228,71),(current_date,'turn_2027','',40,30),(current_date,'step_land','${S}',500,0),(current_date,'step_land','${T}',400,0),(current_date,'step_birth','${T}',320,0),(current_date,'step_ilgan','${S}',310,0),(current_date,'step_ilgan','${T}',300,0)`);
  const { ctx, page: p } = await phone();
  await p.goto(BASE + "/stats.html#" + process.env.CODE); await p.waitForSelector(".box.top");
  assert.match(await p.textContent(".box.top"), /남편복.*31\.1%/s, "100명 안 된 질문은 1등이 아님");
  assert.match(await p.textContent("#out .f"), /900온 사람630생일 넣은 사람610자세히 본 사람201/, "맨 위 합계 = 콘텐츠별 합");
  assert.match(await p.textContent("#out"), /th1226_nampyeon.*스레드 글.*80%.*온 사람 400 · 생일 넣음 320 · 자세히 봄 300 · 질문 누름 71.*남편복/s);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + "/stats.png", fullPage: true });
  await ctx.close();
}
if (process.env.SHOT) { const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), p = await c.newPage(); await toIlgan(p, "19980124"); await wait(p, 1500); await p.screenshot({ path: process.env.SHOT + "/ilgan.png", clip: { x: 0, y: 0, width: 390, height: 1100 }, fullPage: true }); }
await browser.close(); stop();
console.log("통과: 후킹 질문 노출·클릭·이동·순위");
process.exit(0);
