// 로그인·내 정보·결제 점검: 진짜 Worker(wrangler dev) + 진짜 Postgres + 가짜 카카오·네이버·카카오페이 + 진짜 화면.
// 준비: 빈 데이터베이스에 anon·authenticated·service_role 역할을 만들고 supabase/migrations/*.sql을 차례로 넣는다. psql 접속 주소를 PGURL에 준다.
// 실행: npm run build && PGURL=postgresql://postgres@127.0.0.1:5433/jujus node tests/pay.mjs
// 결제사 문서 모양: developers.kakaopay.com 단건 결제·주문 조회·결제 취소 (2026-12-28 확인)
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import http from "node:http";
import { createRequire } from "node:module";
import { promisify } from "node:util";
const { chromium } = createRequire(import.meta.url)("playwright");
const PGURL = process.env.PGURL, SHOTS = process.env.SHOTS;
const MOCK = 8797, PORT = 8798, BASE = `http://localhost:${PORT}`, M = `http://localhost:${MOCK}`;
const run = promisify(execFile), lit = (v) => (v === null ? "null" : `'${String(typeof v === "object" ? JSON.stringify(v) : v).replace(/'/g, "''")}'`);
const sql = async (q) => (await run("psql", [PGURL, "-Atq", "-v", "ON_ERROR_STOP=1", "-c", `set role service_role; ${q}`])).stdout.trim();
let user = { kakao: { id: 111, nick: "영" }, naver: { id: "nv-1", nick: "네이버영" } }, seen = {}, approve = "ok", cancel = "ok", pays = {}, n = 0, approves = 0;
const ai = { mode: "ok", calls: 0 }, logs = [], DEEP = "### 일지 자수가 월지와 부딪혀서 말이 먼저 나가\n\n" + "회의에서 참던 말이 **2027년 봄**에 먼저 튀어나와. 하루 뒤에 보내. ".repeat(6) + "\n근거: 일지 자 · 월지 사\n!! 하루만 묵혀.";
const mock = http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString(), u = new URL(req.url, M), out = (s, b, h = {}) => { res.writeHead(s, { "content-type": "application/json", ...h }); res.end(b === undefined ? "" : JSON.stringify(b)); };
  try {
    if (u.pathname === "/rest/v1/letter_log") { logs.push(JSON.parse(raw)); return out(201); }
    if (u.pathname === "/v1/messages") {                      // 가짜 AI
      ai.calls++; ai.body = JSON.parse(raw);
      if (ai.mode === "broke") return out(400, { type: "error", error: { type: "invalid_request_error", message: "low credit" } });
      res.writeHead(200, { "content-type": "text/event-stream" }); const ev = (o) => res.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`);
      ev({ type: "message_start", message: { id: "m", model: ai.body.model, role: "assistant", content: [], usage: { input_tokens: 4000, output_tokens: 1 } } });
      const t = ai.mode === "cut" ? DEEP.slice(0, 120) : DEEP;
      for (let i = 0; i < t.length; i += 20) { ev({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: t.slice(i, i + 20) } }); await new Promise((r) => setTimeout(r, 10)); }
      if (ai.mode !== "cut") { ev({ type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 900 } }); ev({ type: "message_stop" }); }
      return res.end();
    }
    if (u.pathname.startsWith("/rest/v1/rpc/")) {             // Supabase 흉내: 함수를 진짜 Postgres에서 부른다
      assert.equal(req.headers.apikey, "sb_secret_test");
      const args = Object.entries(JSON.parse(raw)).map(([k, v]) => `${k} => ${lit(v)}`).join(", ");
      const r = await sql(`select to_json(x) from public.${u.pathname.slice(13)}(${args}) x`);
      return req.headers.prefer === "return=minimal" ? out(204) : out(200, r ? JSON.parse(r) : null);
    }
    if (u.pathname.endsWith("/authorize")) { seen.auth = u; return out(302, undefined, { location: `${u.searchParams.get("redirect_uri")}?code=c1&state=${encodeURIComponent(u.searchParams.get("state"))}` }); }
    if (u.pathname.endsWith("/token")) { const b = new URLSearchParams(raw); seen.token = b; return b.get("client_secret") === "sec" && b.get("code") === "c1" ? out(200, { access_token: "at", token_type: "bearer" }) : out(401, { error: "invalid_client" }); }
    if (u.pathname === "/v2/user/me") return out(200, { id: user.kakao.id, kakao_account: { profile: { nickname: user.kakao.nick } } });
    if (u.pathname === "/v1/nid/me") return out(200, { resultcode: "00", message: "success", response: { id: user.naver.id, nickname: user.naver.nick } });
    if (u.pathname.startsWith("/online/v1/payment/")) {
      assert.equal(req.headers.authorization, "SECRET_KEY devkey"); const b = JSON.parse(raw), what = u.pathname.split("/").pop(); assert.equal(b.cid, "TC0ONETIME");
      if (what === "ready") { const tid = `T${++n}`; pays[tid] = { ...b, status: "READY" }; seen.ready = b; return out(200, { tid, next_redirect_mobile_url: `${M}/pay?tid=${tid}`, next_redirect_pc_url: `${M}/pay?tid=${tid}`, next_redirect_app_url: "x" }); }
      const p = pays[b.tid];
      if (what === "order") return out(200, { tid: b.tid, status: p.status, payment_method_type: "MONEY" });
      if (what === "approve") {
        approves++; assert.equal(b.partner_order_id, p.partner_order_id); assert.equal(b.partner_user_id, p.partner_user_id); assert.equal(b.pg_token, "pg"); assert.equal(b.total_amount, 800);
        if (approve === "refuse") { p.status = "FAIL_PAYMENT"; return out(400, { error_code: -780, error_message: "approval failure!" }); }
        p.status = "SUCCESS_PAYMENT"; if (approve === "lost") return out(500, "boom");
        return out(200, { aid: "A1", tid: b.tid, payment_method_type: "MONEY", amount: { total: 800 } });
      }
      if (what === "cancel") { if (cancel === "refuse") return out(400, { error_code: -781, error_message: "cancel failure!" }); assert.equal(b.cancel_amount, 800); p.status = "CANCEL_PAYMENT"; return out(200, { status: "CANCEL_PAYMENT" }); }
    }
    if (u.pathname === "/pay") { const p = pays[u.searchParams.get("tid")]; return out(302, undefined, { location: p.leave ? p.cancel_url : `${p.approval_url}&pg_token=pg` }); }
    out(404, {});
  } catch (e) { console.error("mock", u.pathname, e.message); out(500, { message: e.message }); }
}).listen(MOCK);
const vars = { ANTHROPIC_API_KEY: "sk-ant-test", ANTHROPIC_BASE_URL: M, PARTNER_BASE: M, SUPABASE_URL: M, SUPABASE_SECRET_KEY: "sb_secret_test", KAKAO_REST_KEY: "kid", KAKAO_CLIENT_SECRET: "sec", NAVER_CLIENT_ID: "nid", NAVER_CLIENT_SECRET: "sec", KAKAOPAY_SECRET_KEY: "devkey", PAY_MODE: "test", BIZ_INFO: JSON.stringify({ name: "주주스레터", owner: "홍길동", no: "000-00-00000", addr: "서울시 어딘가 1", tel: "000-0000-0000", mail: "a@example.com" }) };
const dev = spawn("npx", ["wrangler", "dev", "--port", String(PORT), "--ip", "127.0.0.1", ...Object.entries(vars).flatMap(([k, v]) => ["--var", `${k}:${v}`])], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, CI: "1" }, detached: true });
let log = ""; dev.stdout.on("data", (d) => (log += d)); dev.stderr.on("data", (d) => (log += d));
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const api = (path, o = {}) => fetch(`${BASE}/api/${path}`, { redirect: "manual", ...o });
try {
  await sql("delete from public.member; delete from public.pay_order");
  for (let i = 0; ; i++) { try { if ((await api("config")).ok) break; } catch {} if (i > 120) throw new Error("wrangler dev가 안 켜짐"); await W(500); }
  // ── 서버만 ──
  const conf = await (await api("config")).json(); assert.deepEqual(conf.login, ["kakao"]); assert.deepEqual(conf.hidden, ["naver"]); assert.equal(conf.pay, "test"); assert.ok(conf.items.length >= 3);
  assert.ok(!JSON.stringify(conf).includes("sec\"") && !JSON.stringify(conf).includes("devkey"), "키가 새지 않는다");
  assert.deepEqual(await (await api("me")).json(), { member: null });
  assert.equal((await api("login/kakao")).headers.get("location"), "/my/?e=agree", "동의 없이는 시작 안 함");
  const bad = await api("login/kakao/callback?code=c1&state=zzz", { headers: { cookie: "__Host-jl_o=kakao.abc.my" } }); assert.equal(bad.headers.get("location"), "/my/?e=login", "state가 다르면 거절"); assert.ok(!/jl_s=/.test(bad.headers.get("set-cookie")));
  for (const origin of ["https://evil.example", "https://jujusletter.github.io", undefined]) assert.equal((await api("person", { method: "POST", body: "{}", headers: origin ? { origin } : {} })).status, 403, "다른 사이트에서 온 요청 거절");
  assert.equal((await api("person", { method: "POST", body: "{}", headers: { origin: BASE } })).status, 401);
  assert.equal((await api("person", { method: "POST", body: "{}", headers: { origin: BASE, cookie: "__Host-jl_s=nope" } })).status, 400);
  // ── 화면 ──
  const browser = await chromium.launch(), errs = [];
  const open = async () => { const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1 }); if (!SHOTS) await c.route(/^https:\/\//, (r) => r.abort()); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return [c, p]; };
  const shot = async (p, name) => { if (SHOTS) { await W(700); await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); } };
  const [ctx, p] = await open();
  // 로그인 없이 일간 확인 → 저장하기 → 카카오 로그인 → 자동 저장
  await p.goto(`${BASE}/ilgan/?me=1`); await p.fill("#f_name", "하린"); await p.fill("#f_birth", "20001103"); await p.click("#fform [type=submit]");
  await p.waitForSelector("#meSave"); await p.waitForSelector("#biz p:nth-child(3)"); await shot(p, "1_ilgan"); await p.click("#meSave");
  await p.waitForSelector("[data-login=kakao]"); await shot(p, "2_login");
  await p.click("[data-login=kakao]"); assert.ok(p.url().includes("/my/"), "동의 전에는 안 넘어감");
  await p.check("#ok"); await p.click("[data-login=kakao]"); await p.waitForSelector("[data-edit='0']");
  assert.equal(seen.auth.searchParams.get("redirect_uri"), `${BASE}/api/login/kakao/callback`); assert.equal(seen.token.get("grant_type"), "authorization_code");
  assert.match(await p.textContent("[data-edit='0']"), /하린.*일간/s);
  const ck = (await ctx.cookies()).find((c) => c.name === "__Host-jl_s"); assert.ok(ck.httpOnly && ck.secure && ck.sameSite === "Lax");
  assert.equal(await sql("select count(*) from member_session where token_hash = " + lit(ck.value)), "0", "쿠키 값을 그대로 저장하지 않는다");
  // tester가 아니면 테스트 결제가 안 열린다
  await p.click("[data-buy=love]"); assert.equal(await p.locator(".sheet").count(), 0);
  await sql("update public.member set tester = true"); await p.reload(); await p.waitForSelector("[data-buy=love]"); await shot(p, "3_my");
  // 성별이 없으면 먼저 묻고, 저장하면 결제 창으로 돌아온다
  await p.click("[data-buy=love]"); await p.check("#payok"); await p.click("[data-act=pay]"); await p.waitForSelector("#pform"); await p.click("[data-set='gender:F']"); await p.fill("#p_time", "2210"); await shot(p, "4_edit"); await p.click("#pform [type=submit]");
  await p.waitForSelector("#payok"); await shot(p, "5_pay"); await p.click("[data-act=pay]"); assert.equal(n, 0, "환불 안내 동의 전에는 결제 안 나감"); await p.check("#payok"); await p.click("[data-act=pay]");
  await p.waitForSelector("[data-open]"); assert.equal(seen.ready.total_amount, 800); assert.ok(!/하린|2000|영/.test(JSON.stringify({ ...seen.ready, item_name: "", approval_url: "", cancel_url: "", fail_url: "" })), "결제사에 이름·생일을 안 보냄");
  await shot(p, "6_paid"); const id = await p.getAttribute("[data-open]", "data-open");
  // 승인 주소를 다시 열어도 한 번만 승인
  await p.goto(`${BASE}/api/pay/done?o=${id}&pg_token=pg`); await p.waitForSelector("[data-open]"); assert.equal(approves, 1);
  // 같은 편지 두 번 사기 막기
  await p.click("[data-buy=love]"); await p.check("#payok"); await p.click("[data-act=pay]"); await W(800); assert.equal(n, 1);
  // 편지 열기 → 환불 버튼 사라짐
  await p.click(`[data-open='${id}']`); await p.waitForSelector("article.paper"); assert.ok((await p.innerText("article.paper")).length > 1200); await shot(p, "7_letter");
  // AI 깊은 풀이: 누르기 전엔 안 보냄 → 키가 막히면 횟수를 돌려줌 → 끊기면 1분 쉬고 → 받으면 저장, 다시 열면 그대로
  const again = () => sql("update public.pay_order set deep_at = now() - interval '2 minutes'"), tries = () => sql(`select deep_tries from public.pay_order where id = '${id}'`);
  assert.equal(ai.calls, 0); ai.mode = "broke"; await p.click("[data-act=deep]"); await p.waitForFunction(() => /못\s쓰고\s있어/.test(document.querySelector("#deep")?.textContent)); await W(300); assert.equal(await tries(), "0");
  ai.mode = "cut"; await p.click("[data-act=deep]"); await p.waitForFunction(() => /못\s받았어/.test(document.querySelector("#deep")?.textContent)); assert.equal(await tries(), "1");
  let calls = ai.calls; await p.click("[data-act=deep]"); await p.waitForFunction(() => /안\s끝났어/.test(document.querySelector("#deep")?.textContent)); assert.equal(ai.calls, calls, "쓰는 중에는 또 안 부름");
  await again(); ai.mode = "ok"; await p.fill("#worry", "하린이가 연락이 뜸해져서 답답해"); await shot(p, "7a_worry"); await p.click("[data-act=deep]"); await p.waitForFunction(() => /AI가\s쓴\s풀이야/.test(document.querySelector("#deep")?.textContent)); await W(500); await shot(p, "7b_deep");
  assert.equal(ai.body.model, "claude-sonnet-5-5"); const sent = JSON.stringify(ai.body); assert.ok(!/하린|20001103|2000[.년-]|11월 3일|22:10/.test(sent), "AI에 이름·생일 숫자를 안 보냄"); assert.match(sent, /<고민>○○이가 연락이 뜸해져서 답답해<\/고민>/, "답답한 것 한 줄은 이름을 지우고 보냄"); assert.match(sent, /연애운 편지/); assert.match(sent, /원국/);
  assert.equal(await sql(`select deep like '###%' from public.pay_order where id = '${id}'`), "t"); assert.ok(logs.every((l) => l.tier === "deep" && l.who === null)); assert.equal(logs.at(-1).status, "ok");
  calls = ai.calls; await p.click("[data-act=back]"); await p.click(`[data-open='${id}']`); await p.waitForFunction(() => /AI가\s쓴\s풀이야/.test(document.querySelector("#deep")?.textContent)); assert.equal(await p.locator("[data-act=deep]").count(), 0);
  await p.click("[data-act=back]"); await p.waitForSelector("[data-open]"); assert.equal(await p.locator("[data-refund]").count(), 0);
  const cookie = `__Host-jl_s=${ck.value}`, post = async (path, body, c = cookie) => { const r = await api(path, { method: "POST", headers: { origin: BASE, cookie: c }, body: JSON.stringify(body) }); return [r.status, await r.json()]; };
  const me = async () => (await api("me", { headers: { cookie } })).json(), person = (await me()).people[0].id;
  assert.equal((await post("pay/refund", { o: id }))[0], 409, "연 편지는 스스로 환불 못 함");
  const buy = async (item) => { const [s, r] = await post("pay/ready", { item, person, agree: true }); assert.equal(s, 200, JSON.stringify(r)); return new URL(r.url).searchParams.get("tid"); };
  const back = async (tid) => { const r = await fetch(`${M}/pay?tid=${tid}`, { redirect: "manual" }); return (await fetch(r.headers.get("location"), { redirect: "manual" })).headers.get("location"); };
  const order = async (tid) => (await me()).orders.find((o) => o.id === pays[tid].partner_order_id);
  assert.deepEqual((await post("pay/deep", { o: id, prompt: "x" }))[1], { text: DEEP.trim() }); assert.equal(ai.calls, calls, "저장된 풀이는 다시 안 씀");
  // 열기 전 환불: 결제사가 거절하면 그대로, 되면 환불됨
  let t = await buy("year"); await back(t); assert.equal((await post("pay/deep", { o: pays[t].partner_order_id, prompt: "x" }))[0], 409, "안 연 편지는 못 받음"); cancel = "refuse"; assert.equal((await post("pay/refund", { o: pays[t].partner_order_id }))[0], 502); assert.equal((await order(t)).status, "paid");
  cancel = "ok"; assert.equal((await post("pay/refund", { o: pays[t].partner_order_id }))[0], 200); assert.equal((await order(t)).status, "canceled"); assert.equal((await post("pay/open", { o: pays[t].partner_order_id }))[0], 409);
  // 결제 거절
  approve = "refuse"; t = await buy("marry"); assert.equal(await back(t), "/my/?e=payfail"); assert.equal(await order(t), undefined);
  // 승인 답을 못 받음 → 실패로 적지 않고, 1분 뒤 결제사에 물어보고 되살린다
  approve = "lost"; t = await buy("marry"); await back(t); assert.equal((await order(t)).status, "approving"); assert.equal((await post("leave", {}))[0], 409);
  await sql("update public.pay_order set changed_at = now() - interval '2 minutes' where status = 'approving'"); assert.equal((await order(t)).status, "paid"); approve = "ok";
  // 결제 취소하고 돌아오기
  t = await buy("self"); pays[t].leave = 1; assert.equal(await back(t), "/my/?e=paystop");
  // 남의 편지·정보는 못 연다 (네이버로 로그인한 다른 사람)
  const [c2, p2] = await open(); await p2.goto(`${BASE}/my/`); await p2.waitForSelector("[data-login=kakao]"); assert.equal(await p2.locator("[data-login=naver]").count(), 0, "검수 전 네이버 버튼은 숨김"); await p2.goto(`${BASE}/my/?login=naver`); await p2.check("#ok"); await p2.click("[data-login=naver]"); await p2.waitForSelector("[data-act=logout]"); assert.equal(seen.token.get("state") !== null, true);
  const other = `__Host-jl_s=${(await c2.cookies()).find((c) => c.name === "__Host-jl_s").value}`;
  assert.equal((await post("pay/open", { o: id }, other))[0], 409); assert.equal((await post("pay/deep", { o: id, prompt: "x" }, other))[0], 409); assert.equal((await post("pay/deep/save", { o: id, text: "가".repeat(100) }, other))[0], 409); await post("person/delete", { id: person }, other); assert.equal((await me()).people.length, 1);
  assert.equal((await post("person", { id: person, name: "도둑", birth: "19900101", cal: "solar" }, other))[0], 409);
  assert.equal((await post("pay/ready", { item: "love", person, agree: true }, other))[0], 409);
  for (const b of [{ birth: "20010231", cal: "solar" }, { birth: "abc", cal: "solar" }, { birth: "20010101", cal: "x" }]) assert.equal((await post("person", b, other))[0], 400);
  for (let i = 0; i < 10; i++) assert.equal((await post("person", { name: `친구${i}`, birth: "20010101", cal: "lunar" }, other))[0], 200); assert.deepEqual((await post("person", { name: "열한", birth: "20010101", cal: "lunar" }, other))[1], { error: "full" });
  assert.equal((await post("person", { name: "<b>x</b>", birth: "20010101", cal: "solar" }, cookie))[0], 200); assert.ok(!(await me()).people.some((x) => /</.test(x.name)));
  // 다음 방문: 일간 찾기에서 저장한 사람을 눌러 바로 채운다
  await p.goto(`${BASE}/ilgan/?me=1`); await p.click(".me-pick [data-i='0']"); assert.equal(await p.inputValue("#f_birth"), "20001103"); assert.match(await p.textContent("#live"), /일주/); await shot(p, "8_again");
  // 다시 로그인하면 같은 사람, 로그아웃하면 그 쿠키는 못 쓴다
  await p.goto(`${BASE}/my/`); await p.click("[data-act=logout]"); await p.waitForSelector("[data-login]"); assert.deepEqual(await me(), { member: null });
  await p.check("#ok"); await p.click("[data-login=kakao]"); await p.waitForSelector("[data-open]"); assert.equal(await sql("select count(*) from member"), "2");
  // 탈퇴: 정보는 지우고 결제 기록만 남긴다
  await p.click("[data-act=leave]"); await p.click("[data-act=leave]"); await p.waitForSelector("[data-login]");
  assert.equal(await sql("select count(*) from member where provider = 'kakao'"), "0"); assert.equal(await sql("select count(*) from member_person where info ->> 'name' = '하린'"), "0");
  assert.equal(await sql("select count(*) || '/' || count(person) || '/' || count(member_id) || '/' || count(deep) from pay_order"), "3/0/0/0");
  await sql("select public.member_cleanup()");
  assert.deepEqual(errs, []); await browser.close(); console.log("로그인·내 정보·결제 점검 통과");
} catch (e) { console.error(log.slice(-2500)); console.error(e); process.exitCode = 1; }
finally { try { process.kill(-dev.pid, "SIGKILL"); } catch {} mock.close(); setTimeout(() => process.exit(process.exitCode || 0), 300); }
