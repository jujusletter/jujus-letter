// 카카오톡 봇 점검: node tests/bot.mjs   (데이터베이스·진짜 키 필요 없음. PGURL을 주면 SQL도 진짜 Postgres로 돌린다)
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { COMMANDS, HELP, dayIndex, match, me, parse, parseDate, render, today } from "../src/bot/core.js";
import { handleBot, syncBot } from "../worker/bot.js";

// 1) 일주가 앱 엔진과 같은지 (1930~2026년에서 고르게 1,500일)
const sb = { console }; sb.window = sb; vm.createContext(sb);
for (const f of ["src/lunar.min.js", "src/engine.js"]) vm.runInContext(readFileSync(f, "utf8"), sb);
for (let k = 0; k < 1500; k++) {
  const t = new Date(Date.UTC(1930, 0, 1) + k * 23.4 * 864e5), [y, m, d] = [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()];
  assert.equal(me(dayIndex(y, m, d)).ilju, sb.SajuEngine.compute({ name: "x", gender: "F", calendar: "solar", y, m, d, h: null }).pillars[1].ko, `${y}-${m}-${d}`);
}

// 2) 말 알아듣기
const NOW = Date.UTC(2026, 11, 28, 15, 30); // 한국 12/29 00:30
const cmd = (t) => parse(t, NOW).cmd;
assert.deepEqual(parseDate("980124", NOW), [1998, 1, 24]); assert.deepEqual(parseDate("050301", NOW), [2005, 3, 1]);
assert.deepEqual(parseDate("1998년 1월 24", NOW), [1998, 1, 24]); assert.equal(parseDate("20270101", NOW), null); assert.equal(parseDate("19980230", NOW), null);
for (const [t, c] of [["@주주스레터 980124", "one"], ["980124 990301", "match"], ["1998.1.24, 1999-03-01 궁합", "match"], ["등록 19980124", "put"], ["등록", "how"], ["빼기", "drop"], ["오늘", "rank"], ["우리 방 순위", "rank"], ["짝꿍", "pairs"], ["궁합", "pairs"], ["", "help"], ["@주주스레터", "help"], ["도움말", "help"], ["19981324", "baddate"], ["음력 980124", "lunar"], ["밥 먹었어?", "unknown"], ["01012345678", "baddate"]]) assert.equal(cmd(t), c, t);

// 3) 카카오 말풍선 한도 (문서: 텍스트 1,000자, 카드 제목 50자, 제목+설명 400자, 버튼 3개·14자, 명령어 30개)
function fits(r) {
  const o = r.template.outputs; assert.ok(o.length >= 1 && o.length <= 3);
  for (const x of o) {
    if (x.simpleText) { assert.ok(x.simpleText.text.length <= 1000); continue; }
    const c = x.textCard; assert.ok(c.title.length <= 50 && c.title.length + c.description.length <= 400, c.title + (c.title.length + c.description.length));
    assert.ok(c.buttons.length >= 1 && c.buttons.length <= 3); for (const b of c.buttons) { assert.ok(b.label.length <= 14); if (b.action === "message") assert.ok(b.messageText); if (b.action === "webLink") assert.match(b.webLinkUrl, /^https:/); }
  }
  const used = [...JSON.stringify(o).matchAll(/#mentions\.(\w+)/g)].map((x) => x[1]), m = Object.keys(r.extra?.mentions || {});
  assert.deepEqual([...new Set(used)].sort(), m.sort()); assert.ok(m.length <= 15);
}
const site = "https://jujus-letter.jujusletter.workers.dev", room40 = Array.from({ length: 40 }, (_, i) => ({ user: "buk_" + i + "x".repeat(50), day: (i * 7) % 60 }));
for (let i = 0; i < 60; i++) {
  fits(render({ cmd: "one", days: [i] }, { site, room: null, now: NOW + i * 864e5 }));
  for (let j = 0; j < 60; j++) { fits(render({ cmd: "match", days: [i, j] }, { site, room: null })); assert.equal(match(i, j).score, match(j, i).score); assert.ok(match(i, j).score >= 50 && match(i, j).score <= 98); }
  assert.ok(today(i, NOW).score >= 45 && today(i, NOW).score <= 97);
}
for (const c of ["put", "drop", "how", "rank", "pairs", "lunar", "baddate", "hello", "help", "unknown"]) for (const room of [[], room40.slice(0, 1), room40, null]) fits(render({ cmd: c, days: [3] }, { site, room, user: "buk_0", now: NOW }));
assert.ok(COMMANDS.length <= 30 && HELP.length < 1000);

// 4) 서버: 1초 안에 204, 답장, 열쇠 확인, 저장
const env = { KAKAO_BOT_TOKEN: "tok", KAKAO_BOT_HOOK_KEY: "hook-key", SUPABASE_URL: "https://db.test", SUPABASE_SECRET_KEY: "sb_secret_x" };
const db = new Map(); let calls = [], dbDown = false, logs = "";
const log = console.log; console.log = (...a) => { logs += a.join(" ") + "\n"; };
globalThis.fetch = async (u, o) => {
  u = String(u); const b = JSON.parse(o.body); calls.push([u, b, o.headers]);
  if (u.startsWith("https://kapi.kakao.com/")) return Response.json({ totalCount: 1, sendCount: 1, errorCount: 0 });
  if (dbDown) return new Response("down", { status: 500 });
  const f = u.split("/rpc/")[1], k = b.p_room;
  if (f === "bot_put") { if (!db.has(k)) db.set(k, new Map()); db.get(k).set(b.p_user, b.p_day); }
  if (f === "bot_drop") db.get(k)?.delete(b.p_user);
  if (f === "bot_leave") db.delete(k);
  if (f === "bot_room") return Response.json([...(db.get(k) || [])].map(([user, day]) => ({ user, day })));
  return new Response(null, { status: 204 });
};
async function post(path, body, headers = {}, e = env) {
  const jobs = []; calls = [];
  const r = await handleBot(new Request(site + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) }), e, { waitUntil: (p) => jobs.push(p) });
  await Promise.all(jobs); return r;
}
const K = { "x-juju-bot": "hook-key" }, ev = (t, d) => ({ op: 0, t, d: { botGroupKey: "bgk_1", botUserKey: "buk_1", callbackToken: "cb", ...d } });
const reply = () => calls.find((c) => c[0].endsWith("/v1/bot/callback"));
assert.equal((await post("/bot/hook", ev("MESSAGE_CREATE", { content: "오늘" }), K, {})).status, 503);
assert.equal((await post("/bot/hook", ev("MESSAGE_CREATE", { content: "오늘" }), { "x-juju-bot": "no" })).status, 403); assert.equal(calls.length, 0);
assert.equal((await post("/bot/hook", "{", K)).status, 400);
let r = await post("/bot/hook", ev("MESSAGE_CREATE", { content: "@주주스레터 등록 980124" }), K);
assert.equal(r.status, 204); assert.equal(reply()[2]["x-bot-callback-token"], "cb"); assert.equal(reply()[2].authorization, "KakaoAK tok");
assert.match(JSON.stringify(reply()[1]), /지금 우리 방 1명/);
assert.ok(!calls.filter((c) => c[0].includes("db.test")).some((c) => /980124|1998|bgk_1/.test(JSON.stringify(c[1]))), "생일과 방 키는 그대로 저장하지 않는다");
r = await post("/bot/join", { room: "bgk_1", user: "buk_2", day: 5 }, { origin: site }); assert.equal(r.status, 200);
assert.equal((await post("/bot/join", { room: "bgk_1", user: "buk_2", day: 5 }, { origin: "https://evil.test" })).status, 403);
assert.equal((await post("/bot/join", { room: "bgk_1", user: "buk_2", day: 60 }, { origin: site })).status, 400);
await post("/bot/hook", ev("MESSAGE_CREATE", { content: "오늘" }), K); assert.match(reply()[1].skillResponse.template.outputs[0].simpleText.text, /2위 /);
await post("/bot/hook", ev("MESSAGE_CREATE", { content: "짝꿍" }), K); assert.match(reply()[1].skillResponse.template.outputs[0].simpleText.text, /1위 .*×/);
await post("/bot/hook", ev("ENTRANCE", { inviter: { botUserKey: "buk_1" } }), K); assert.match(JSON.stringify(reply()[1]), /안녕하세요/);
dbDown = true; await post("/bot/hook", ev("MESSAGE_CREATE", { content: "오늘" }), K); assert.match(JSON.stringify(reply()[1]), /쉬고 있어요/); dbDown = false;
await post("/bot/hook", ev("MESSAGE_CREATE", { content: "빼기" }), K); assert.equal([...db.values()][0].size, 1);
await post("/bot/hook", ev("LEAVE", { callbackToken: undefined }), K); assert.equal(db.size, 0); assert.equal(reply(), undefined);
calls = []; await syncBot(env); assert.deepEqual(calls.map((c) => c[0].split("/").slice(-2).join("/")), ["commands/update", "guide/update", "rpc/bot_cleanup"]);
calls = []; await syncBot({}); assert.equal(calls.length, 0);
console.log = log; assert.ok(!/980124|1998/.test(logs), "로그에 생일이 없다");

// 5) SQL (PGURL이 있을 때만)
if (process.env.PGURL) {
  const sql = (s) => execFileSync("psql", [process.env.PGURL, "-v", "ON_ERROR_STOP=1", "-qAtc", s], { encoding: "utf8" }).trim(), h = "a".repeat(64);
  sql("do $$ begin create role anon; exception when duplicate_object then null; end $$; do $$ begin create role authenticated; exception when duplicate_object then null; end $$; do $$ begin create role service_role bypassrls; exception when duplicate_object then null; end $$; grant usage on schema public to anon, service_role");
  execFileSync("psql", [process.env.PGURL, "-v", "ON_ERROR_STOP=1", "-qf", "supabase/migrations/20261229000000_kakao_bot.sql"]);
  const as = (s) => sql(`set role service_role; ${s}`);
  as(`select public.bot_put('${h}','buk_1',3); select public.bot_put('${h}','buk_1',9); select public.bot_put('${h}','buk_2',5)`);
  assert.deepEqual(as(`select * from public.bot_room('${h}') order by 1`).split("\n").filter(Boolean), ["buk_1|9", "buk_2|5"]);
  as(`select public.bot_drop('${h}','buk_1')`); sql("update public.bot_member set at = now() - interval '181 days'");
  as("select public.bot_cleanup()"); assert.equal(sql("select count(*) from public.bot_member"), "0");
  assert.throws(() => execFileSync("psql", [process.env.PGURL, "-qAtc", `set role anon; select public.bot_room('${h}')`], { stdio: "pipe" }));
  assert.throws(() => execFileSync("psql", [process.env.PGURL, "-qAtc", "set role anon; select * from public.bot_member"], { stdio: "pipe" }));
  console.log("SQL 통과");
}
console.log("카카오톡 봇 점검 통과");
