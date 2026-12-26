// 편지 서버 점검: 진짜 Worker(wrangler dev) + 진짜 Postgres(PostgREST) + 가짜 Anthropic.
// 준비: Postgres에 역할(anon, authenticated, service_role)을 만들고 supabase/migrations/*.sql을 넣은 뒤
//   PostgREST를 띄운다 (db-anon-role = service_role). 그 주소를 PGRST에 준다.
// 실행: npm run build && PGRST=http://127.0.0.1:54330 node tests/letter.mjs
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import { createRequire } from "node:module";

const PGRST = process.env.PGRST || "http://127.0.0.1:54330";
const MOCK = 8791, PORT = 8792, BASE = `http://127.0.0.1:${PORT}`;
const LETTER = "주주가 쓰는 편지야. ".repeat(400);
let mode = "ok", calls = 0, lastBody = null;

// 가짜 Anthropic(/v1/messages) + Supabase 주소 모양(/rest/v1/*)을 PostgREST로 넘기는 길잡이
const mock = http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);
  if (req.url.startsWith("/rest/v1/")) {
    assert.equal(req.headers.apikey, "sb_secret_test");
    const r = await fetch(PGRST + req.url.slice(8), { method: req.method, headers: { "content-type": "application/json", prefer: req.headers.prefer || "" }, body });
    res.writeHead(r.status, { "content-type": "application/json" }); return res.end(await r.text());
  }
  calls++; lastBody = JSON.parse(body);
  assert.equal(req.headers.authorization, "Bearer sk-ant-test");
  if (mode === "broke") { res.writeHead(400, { "content-type": "application/json" }); return res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low" } })); }
  if (mode === "busy") { res.writeHead(529, { "content-type": "application/json" }); return res.end(JSON.stringify({ type: "error", error: { type: "overloaded_error", message: "Overloaded" } })); }
  res.writeHead(200, { "content-type": "text/event-stream" });
  const ev = (o) => res.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`);
  ev({ type: "message_start", message: { id: "msg_1", model: lastBody.model, role: "assistant", content: [], usage: { input_tokens: 1234, output_tokens: 1 } } });
  ev({ type: "content_block_start", index: 0, content_block: { type: "text", text: "" } });
  for (let i = 0; i < LETTER.length; i += 12) ev({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: LETTER.slice(i, i + 12) } });
  ev({ type: "content_block_stop", index: 0 });
  ev({ type: "message_delta", delta: { stop_reason: mode === "long" ? "max_tokens" : "end_turn" }, usage: { output_tokens: 4321 } });
  ev({ type: "message_stop" }); res.end();
}).listen(MOCK);

const dev = spawn("npx", ["wrangler", "dev", "--port", String(PORT), "--ip", "127.0.0.1",
  "--var", "ANTHROPIC_API_KEY:sk-ant-test", "--var", `ANTHROPIC_BASE_URL:http://127.0.0.1:${MOCK}`,
  "--var", `SUPABASE_URL:http://127.0.0.1:${MOCK}`, "--var", "SUPABASE_SECRET_KEY:sb_secret_test",
  "--var", "IP_PER_DAY:5", "--var", "DAILY_CAP:7"], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, CI: "1" }, detached: true });
process.on("uncaughtException", (e) => { console.error(e); try { process.kill(-dev.pid, "SIGKILL"); } catch {} process.exit(1); });
let devLog = ""; dev.stdout.on("data", (d) => (devLog += d)); dev.stderr.on("data", (d) => (devLog += d));
const db = (path, init) => fetch(PGRST + path, init).then((r) => r.json());
// 실행할 때마다 다른 접속 주소인 척해서, 연달아 돌려도 1분 제한(BURST)에 걸리지 않게 한다.
const IP = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.7`;
const post = (body, headers = {}) => fetch(`${BASE}/letter`, { method: "POST", headers: { "content-type": "application/json", origin: BASE, "cf-connecting-ip": IP, ...headers }, body: JSON.stringify(body) });
// 앱의 readSSE와 같은 방식으로 읽는다.
async function read(r) {
  let text = "", stop = "";
  for (const line of (await r.text()).split("\n")) {
    if (!line.startsWith("data:")) continue;
    const ev = JSON.parse(line.slice(5));
    if (ev.type === "content_block_delta" && ev.delta && ev.delta.text) text += ev.delta.text;
    else if (ev.type === "message_delta" && ev.delta && ev.delta.stop_reason) stop = ev.delta.stop_reason;
  }
  return { text, stop };
}
const logs = async () => { for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 100)); } return db("/letter_log?order=id"); };

try {
  for (let i = 0; ; i++) { try { if ((await fetch(`${BASE}/letter`)).ok) break; } catch {} if (i > 120) throw new Error("wrangler dev가 안 켜짐\n" + devLog); await new Promise((r) => setTimeout(r, 500)); }
  await fetch(PGRST + "/letter_quota?day=gte.2000-01-01", { method: "DELETE" });
  await fetch(PGRST + "/letter_log?id=gte.0", { method: "DELETE" });

  // 켜짐 확인
  assert.deepEqual(await (await fetch(`${BASE}/letter`)).json(), { ok: true, free: 3 });

  // 화면과 짧은 주소
  assert.match(await (await fetch(`${BASE}/`)).text(), /Juju/);
  assert.equal((await fetch(`${BASE}/ilgan/`)).status, 200);
  let r = await fetch(`${BASE}/s/ep01_test/love`, { redirect: "manual" });
  assert.equal(r.status, 302); assert.equal(new URL(r.headers.get("location"), BASE).search, "?go=love&utm_source=instagram&utm_medium=story&utm_content=ep01_test");
  r = await fetch(`${BASE}/b/ep01_test`, { redirect: "manual" });
  assert.equal(r.status, 302); assert.match(r.headers.get("location"), /\/ilgan\/\?utm_source=instagram&utm_medium=bio&utm_content=ep01_test$/);
  r = await fetch(`${BASE}/no/such/page`); assert.equal(r.status, 404); assert.match(await r.text(), /찾는 편지가 여기 없어요/);

  // 다른 사이트에서 온 요청은 거절, 예전 GitHub Pages 주소는 허용
  assert.equal((await post({ prompt: "안녕" }, { origin: "https://evil.example" })).status, 403);
  r = await fetch(`${BASE}/letter`, { method: "OPTIONS", headers: { origin: "https://jujusletter.github.io" } });
  assert.equal(r.status, 204); assert.equal(r.headers.get("access-control-allow-origin"), "https://jujusletter.github.io");
  assert.equal((await post({ nope: 1 })).status, 400);
  assert.equal(calls, 0);

  // 편지가 그대로 온다
  r = await post({ prompt: "내 사주 봐줘", tier: "complex", did: "device-aaaa", kind: "life" });
  assert.equal(r.status, 200);
  let got = await read(r);
  assert.equal(got.text, LETTER); assert.equal(got.stop, "end_turn");
  assert.equal(lastBody.model, "claude-sonnet-5-5"); assert.equal(lastBody.stream, true); assert.equal(lastBody.messages[0].content, "내 사주 봐줘");
  assert.equal(lastBody.fallbacks, "default");

  // 한 기기 하루 3통
  mode = "long";
  assert.equal((await read(await post({ prompt: "오늘 운세", tier: "quick", did: "device-aaaa", kind: "today" }))).stop, "max_tokens");
  mode = "ok";
  assert.equal((await post({ messages: [{ role: "user", content: "질문" }], did: "device-aaaa" })).status, 200);
  r = await post({ prompt: "네 번째", did: "device-aaaa" });
  assert.equal(r.status, 429); assert.deepEqual(await r.json(), { error: "quota", limit: 3 });
  assert.equal(calls, 3);

  // 충전금이 떨어졌을 때: 503 down, 횟수는 돌려준다
  mode = "broke";
  r = await post({ prompt: "새 기기", did: "device-bbbb" });
  assert.equal(r.status, 503); assert.deepEqual(await r.json(), { error: "down" });
  mode = "busy";
  r = await post({ prompt: "새 기기", did: "device-bbbb" });
  assert.equal(r.status, 503); assert.deepEqual(await r.json(), { error: "busy" });
  mode = "ok";
  let rows = await logs();
  assert.deepEqual(rows.map((x) => [x.tier, x.kind, x.status, x.input_tokens, x.output_tokens]), [
    ["complex", "life", "ok", 1234, 4321], ["quick", "today", "truncated", 1234, 4321], ["default", null, "ok", 1234, 4321],
    ["default", null, "error", null, null], ["default", null, "error", null, null]]);
  assert.ok(rows.every((x) => /^d:[\w-]{20}$/.test(x.who) && x.total_ms >= 0));
  let quota = await db("/letter_quota?order=who");
  assert.deepEqual(quota.map((x) => x.used).sort(), [0, 3, 3, 3]); // all, 기기 a, IP = 3 / 기기 b = 0(돌려받음)

  // 같은 접속 주소 합계 5통 (기기 번호를 바꿔도), 기기 번호 없는 요청은 주소로 센다
  assert.equal((await post({ prompt: "1", did: "device-cccc" })).status, 200);
  assert.equal((await post({ prompt: "2", did: "device-dddd" })).status, 200);
  r = await post({ prompt: "3", did: "device-eeee" });
  assert.equal(r.status, 429); assert.equal((await r.json()).error, "quota");
  assert.equal((await post({ prompt: "4" })).status, 429);

  // 사이트 전체 하루 7통 → sold_out
  await fetch(PGRST + "/letter_quota?who=eq.all", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ used: 7 }) });
  await fetch(PGRST + "/letter_quota?who=like.i:*", { method: "DELETE" });
  r = await post({ prompt: "5", did: "device-ffff" });
  assert.equal(r.status, 429); assert.equal((await r.json()).error, "sold_out");

  // 하루 요약
  const day = await db("/letter_daily");
  assert.equal(day.length, 1); assert.equal(day[0].letters, 7); assert.equal(day[0].ok, 4); assert.equal(day[0].errors, 2);
  console.log("편지 서버 점검 통과", day[0]);

  // 앱 화면에서 진짜로 편지 받기 (playwright가 있을 때만)
  let chromium; try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch {}
  if (chromium) {
    await fetch(PGRST + "/letter_quota?day=gte.2000-01-01", { method: "DELETE" });
    const browser = await chromium.launch();
    const open = async () => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
      const p = await ctx.newPage(); p.on("pageerror", (e) => assert.fail("화면 오류: " + e.message));
      await p.goto(BASE + "/?all=1&me=1&go=love");   // all=1: 간소화(LITE) 중에도 앱을 연다 await p.waitForTimeout(500);
      await p.click("[data-land]"); await p.fill("#q_name", "홍길동테스트"); await p.fill("#q_birth", "19980124"); await p.click("#qform [type=submit]"); await p.waitForTimeout(500);
      // 생일을 넣으면 AI 없는 바로 편지가 먼저 열린다. 'AI 긴 편지 받기'를 눌러야 편지 서버를 부른다.
      await p.click("[data-act=deepLetter]"); await p.waitForTimeout(500);
      return p;
    };
    let p = await open(); calls = 0;
    await p.locator("[data-act=letter]").first().click(); await p.waitForTimeout(2500);
    assert.equal(calls, 1); assert.equal(lastBody.model, "claude-sonnet-5-5");
    assert.ok((await p.evaluate(() => JSON.stringify(localStorage))).includes("주주가 쓰는 편지야"), "받은 편지가 편지함에 있어야 함");
    quota = await db("/letter_quota?who=like.d:*");
    assert.equal(quota.length, 1, "기기 번호로 세야 함"); assert.equal(quota[0].used, 1);
    assert.equal((await db("/letter_log?order=id.desc&limit=1"))[0].kind, "life");
    await p.context().close();

    // 충전금이 떨어지면: 안내 한 번, 다시 누르면 복사·붙여넣기 방식
    mode = "broke"; p = await open(); calls = 0;
    await p.locator("[data-act=letter]").first().click(); await p.waitForTimeout(2500);
    assert.match(await p.textContent("body"), /편지 서버가 잠깐 쉬고 있어/);
    await p.locator("[data-act=letter]").first().click(); await p.waitForTimeout(1500);
    assert.equal(await p.locator(".freebox").count(), 1, "복사·붙여넣기 안내가 떠야 함");
    await browser.close(); mode = "ok";
    console.log("앱 화면 점검 통과");
  }
} catch (e) {
  console.error(devLog.slice(-3000)); throw e;
} finally {
  try { process.kill(-dev.pid, "SIGKILL"); } catch {} mock.close(); setTimeout(() => process.exit(process.exitCode || 0), 500);
}
