// AI 덧붙임 점검: 진짜 Worker(wrangler dev) + 가짜 Anthropic + 가짜 Supabase(하루 횟수만 셈) + 진짜 화면.
// 데이터베이스가 필요 없다. 실행: npm run build && node tests/add.mjs
// 보는 것: 묻기 전엔 안 보냄, 켜면 쓰는 대로 붙고 저장, 이름·생년월일을 안 보냄, 다음 편지는 알아서, 다시 열면 또 안 받음, 하루 한도, 끄기, 충전금 없을 때.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const MOCK = 8795, PORT = 8796, BASE = `http://127.0.0.1:${PORT}`;
const ADD = "### 일지 자수가 월지와 부딪혀서 말이 먼저 나가\n\n회의에서 참던 말이 **2027년 봄**에 먼저 튀어나와. 그 자리에서 정리하지 말고 하루 뒤에 문서로 보내.\n\n근거: 일지 자 · 월지 사 · 세운 정미\n\n### 대운이 바뀌는 해에 자리를 옮겨\n\n지금 대운은 버티는 구간이야. **옮길 곳을 올해 안에 두 군데 알아봐.** 급하게 나오면 손해야.\n\n근거: 대운 · 세운 상관\n\n### 돈은 사람을 거쳐서 들어와\n\n혼자 벌려고 하면 막혀. 소개와 추천으로 들어오는 일이 커.\n\n근거: 재성 지장간\n\n!! 말하기 전에 하루만 묵혀.";
let mode = "ok", calls = 0, lastBody = null, used = {}, logs = [], delay = 15;
const mock = http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = chunks.length ? JSON.parse(Buffer.concat(chunks)) : {};
  if (req.url.startsWith("/rest/v1/")) {
    const path = req.url.slice(9);
    if (path === "rpc/take_letter") { const n = used[body.p_dev] || 0; if (n >= body.p_dev_limit) { res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify({ ok: false, why: "device", used: n, limit: body.p_dev_limit })); } used[body.p_dev] = n + 1; res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify({ ok: true, used: n + 1, limit: body.p_dev_limit })); }
    if (path === "rpc/refund_letter") { used[body.p_dev] = Math.max(0, (used[body.p_dev] || 1) - 1); res.writeHead(204); return res.end(); }
    if (path === "letter_log") { logs.push(body); res.writeHead(201); return res.end(); }
    res.writeHead(404); return res.end("{}");
  }
  calls++; lastBody = body;
  if (mode === "broke") { res.writeHead(400, { "content-type": "application/json" }); return res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low" } })); }
  res.writeHead(200, { "content-type": "text/event-stream" });
  const ev = (o) => res.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`);
  ev({ type: "message_start", message: { id: "msg_1", model: body.model, role: "assistant", content: [], usage: { input_tokens: 4000, output_tokens: 1 } } });
  ev({ type: "content_block_start", index: 0, content_block: { type: "text", text: "" } });
  await new Promise((r) => setTimeout(r, 1500));
  for (let i = 0; i < ADD.length; i += 8) { ev({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: ADD.slice(i, i + 8) } }); await new Promise((r) => setTimeout(r, delay)); }
  ev({ type: "content_block_stop", index: 0 });
  ev({ type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 900 } });
  ev({ type: "message_stop" }); res.end();
}).listen(MOCK);
const dev = spawn("npx", ["wrangler", "dev", "--port", String(PORT), "--ip", "127.0.0.1",
  "--var", "ANTHROPIC_API_KEY:sk-ant-test", "--var", `ANTHROPIC_BASE_URL:http://127.0.0.1:${MOCK}`,
  "--var", `SUPABASE_URL:http://127.0.0.1:${MOCK}`, "--var", "SUPABASE_SECRET_KEY:sb_secret_test"], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, CI: "1" }, detached: true });
let devLog = ""; dev.stdout.on("data", (d) => (devLog += d)); dev.stderr.on("data", (d) => (devLog += d));
const W = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  for (let i = 0; ; i++) { try { if ((await fetch(`${BASE}/letter`)).ok) break; } catch {} if (i > 120) throw new Error("wrangler dev가 안 켜짐\n" + devLog); await W(500); }
  assert.deepEqual(await (await fetch(`${BASE}/letter`)).json(), { ok: true, free: 3 });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(BASE + "/?all=1&me=1&go=love"); await W(600);
  await p.click("[data-land]"); await p.fill("#q_name", "하린"); await p.fill("#q_birth", "20001103"); await p.fill("#q_time", "22:00").catch(() => {}); await p.click("#qform [type=submit]");
  await p.waitForSelector("article.paper"); await W(1200);
  // 1. 묻기 전에는 아무것도 안 보낸다
  assert.equal(calls, 0, "동의 전 전송 없음");
  assert.match(await p.textContent("#addOut"), /주주가\sAI로\s더\s깊게\s읽어\s줄까/);
 
  // 2. 켜면 기다리는 칸 → 쓰는 대로 → 저장
  const t0 = Date.now(); await p.click("[data-act=addOn]"); await W(700);
  assert.match(await p.textContent("#addOut"), /더\s깊게\s읽는\s중/);
  await p.waitForFunction(() => /더\s깊게\s읽어\s봤어/.test(document.querySelector("#addOut").textContent), null, { timeout: 8000 });
  const firstText = Date.now() - t0;
  await p.waitForFunction(() => /그만\s받기/.test(document.querySelector("#addOut").textContent), null, { timeout: 20000, polling: 200 });
  console.log("첫 글자", firstText, "ms / 끝", Date.now() - t0, "ms (가짜 AI 속도라 실제 시간과 무관)");
  assert.equal(calls, 1);
  assert.equal(lastBody.model, "claude-sonnet-5-5"); assert.deepEqual(lastBody.thinking, { type: "between_tools" }); assert.equal(lastBody.max_tokens, 2200);
  assert.deepEqual(lastBody.output_config, { effort: "low" }); assert.equal(lastBody.fallbacks, "default"); assert.equal(lastBody.stream, true);
  const prompt = lastBody.messages[0].content;
  assert.ok(!prompt.includes("하린"), "이름을 보내지 않는다"); assert.ok(!/2000[.\-년 ]*11[.\-월 ]*0?3|20001103|22:00|생년월일시|이름:/.test(prompt), "생년월일시를 보내지 않는다");
  assert.ok(prompt.includes("[원국]") && prompt.includes("<편지>") && prompt.includes("○○"), "만세력과 편지는 들어간다");
  console.log("프롬프트 글자 수", prompt.length);
  const saved = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("saju-diary-v1")); const r = s.readings[s.profiles[0].id]; return { add: r.c5.add, quick: r.c5.quick, mode: s.settings.add }; });
  assert.equal(saved.add, ADD); assert.equal(saved.mode, "on");
 
 
  await W(600); assert.deepEqual(logs.map((x) => [x.tier, x.kind, x.status, x.model]), [["add", "life", "ok", "claude-sonnet-5-5"]]);
  // 3. 말투 칩으로 다시 써도 덧붙임은 남고, 또 부르지 않는다
  await p.click("[data-act=tone][data-v=fact]"); await W(500);
  assert.equal(calls, 1); assert.match(await p.textContent("#addOut"), /더\s깊게\s읽어\s봤어/);
  // 4. 다음 편지는 안 물어보고 붙는다
  const hash = async (h) => { await p.evaluate(() => { location.hash = "home"; }); await W(150); await p.evaluate((x) => { location.hash = x; }, h); await W(300); };
  await hash("letters"); await p.click("[data-ch=s_fact]"); await p.waitForSelector("#addOut"); 
  await p.waitForFunction(() => /그만\s받기/.test(document.querySelector("#addOut").textContent), null, { timeout: 20000, polling: 200 });
  assert.equal(calls, 2);
  // 5. 받은 편지를 다시 열면 또 받지 않는다
  await hash("letters"); await p.click("[data-ch=c5]"); await W(1200); assert.equal(calls, 2); assert.match(await p.textContent("#addOut"), /더\s깊게\s읽어\s봤어/);
  // 6. 질문 답장에도 붙는다 (3통째)
  await hash("ask"); await p.click("[data-act=topic][data-k=money]"); await W(200); await p.click("[data-act=askQ][data-id=q_money_1]"); await p.waitForSelector("#addOut");
  await p.waitForFunction(() => /그만\s받기/.test(document.querySelector("#addOut").textContent), null, { timeout: 20000, polling: 200 });
  assert.equal(calls, 3); await W(600); assert.equal(logs[2].kind, "ask");
  // 7. 하루 3통을 넘으면 조용히 안내만
  await hash("letters"); await p.click("[data-ch=c1]"); await p.waitForSelector("#addOut"); await W(1500);
  assert.equal(calls, 3); assert.match(await p.textContent("#addOut"), /오늘\s깊은\s풀이는\s다\s받았어\s\(하루\s3통\)/);
  assert.ok((await p.locator("article.paper").first().innerText()).length > 300, "편지는 그대로 보인다");
 
  // 8. 끄면 안 부른다
  used = {}; await hash("letters"); await p.click("[data-ch=c5]"); await W(500); await p.click("[data-act=addOff]"); await W(300);
  await hash("letters"); await p.click("[data-ch=c2]"); await W(1500); assert.equal(calls, 3); assert.match(await p.textContent("#addOut"), /꺼\s뒀어/);
  // 9. 다시 켜면 그 자리에서 받고, 충전금이 떨어졌으면 편지만 남는다
  mode = "broke"; await p.click("[data-act=addOn]"); await W(2000);
  assert.equal(calls, 4); assert.equal((await p.locator("#addOut").count()) ? (await p.textContent("#addOut")).trim() : "", "");
  assert.ok((await p.locator("article.paper").first().innerText()).length > 300);
  assert.deepEqual(errs, []);
  await browser.close(); console.log("AI 덧붙임 점검 통과", logs.map((x) => x.tier + "/" + x.kind + "/" + x.status).join(" "));
} catch (e) { console.error(devLog.slice(-1500)); console.error(e); process.exitCode = 1; }
finally { try { process.kill(-dev.pid, "SIGKILL"); } catch {} mock.close(); setTimeout(() => process.exit(process.exitCode || 0), 300); }
