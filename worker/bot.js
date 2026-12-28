// 카카오톡 봇. 주소: POST /bot/hook (카카오가 부름), POST /bot/join (몰래 등록 화면). 켜는 법은 BOT.md.
// 비밀 값: KAKAO_BOT_TOKEN(봇 인증 토큰), KAKAO_BOT_HOOK_KEY(웹훅 헤더 x-juju-bot에 넣은 값). 없으면 꺼져 있다.
// 저장하는 것: 방 키(해시), 카카오가 준 사용자 키, 일주 번호(0~59). 생일과 대화 내용은 저장도 로그도 하지 않는다.
import { COMMANDS, HELP, isDay, needsRoom, parse, render } from "../src/bot/core.js";
import { json } from "./letter.js";
import { call, hasStore } from "./store.js";

const API = "https://kapi.kakao.com/v1/bot/";
const KEY = /^[\w.:\-]{4,200}$/;
export const botOn = (env) => !!(env.KAKAO_BOT_TOKEN && env.KAKAO_BOT_HOOK_KEY);

async function sha(s) {
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const kakao = (env, path, body, headers = {}) => fetch(API + path, {
  method: "POST", headers: { authorization: `KakaoAK ${env.KAKAO_BOT_TOKEN}`, "content-type": "application/json", ...headers },
  body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
}).then(async (r) => { if (!r.ok) throw new Error(`kakao bot ${path} ${r.status} ${(await r.text()).slice(0, 200)}`); });

async function answer(env, site, t, d) {
  const roomKey = await sha(String(d.botGroupKey || ""));
  if (t === "LEAVE") { if (hasStore(env) && d.botGroupKey) await call(env, "rpc/bot_leave", { p_room: roomKey }, "return=minimal"); return; }
  if (!d.callbackToken) return;
  let p, room = null;
  if (t === "ENTRANCE") p = { cmd: "hello" };
  else if (t === "MESSAGE_CREATE") p = parse(d.content);
  else return;
  const user = String(d.botUserKey || "");
  if (needsRoom(p.cmd) && hasStore(env) && d.botGroupKey && user) {
    try {
      if (p.cmd === "put") await call(env, "rpc/bot_put", { p_room: roomKey, p_user: user, p_day: p.days[0] }, "return=minimal");
      if (p.cmd === "drop") await call(env, "rpc/bot_drop", { p_room: roomKey, p_user: user }, "return=minimal");
      room = await call(env, "rpc/bot_room", { p_room: roomKey });
    } catch (e) { console.log("bot store error", e.message); }
  }
  await kakao(env, "callback", { skillResponse: render(p, { site, room, user }) }, { "x-bot-callback-token": d.callbackToken });
}

export async function handleBot(request, env, ctx) {
  const url = new URL(request.url);
  if (request.method !== "POST") return json(405, { error: "method" }, {});
  if (!botOn(env)) return json(503, { error: "off" }, {});
  const raw = await request.text();
  if (raw.length > 20000) return json(413, { error: "bad_request" }, {});
  let b;
  try { b = JSON.parse(raw); } catch { return json(400, { error: "bad_request" }, {}); }
  if (url.pathname === "/bot/hook") {
    // 값을 바로 비교하지 않고 해시끼리 비교한다(걸린 시간으로 맞혀 보기 막기)
    if ((await sha(request.headers.get("x-juju-bot") || "")) !== (await sha(env.KAKAO_BOT_HOOK_KEY))) return json(403, { error: "key" }, {});
    // 카카오는 1초 안에 2xx를 받아야 한다. 답장은 그 뒤에 따로 보낸다.
    if (b && b.op === 0 && b.d) ctx.waitUntil(answer(env, url.origin, b.t, b.d).catch((e) => console.log("bot error", e.message)));
    return new Response(null, { status: 204 });
  }
  if (url.pathname === "/bot/join") {
    if (request.headers.get("origin") !== url.origin) return json(403, { error: "origin" }, {});
    if (!b || !KEY.test(b.room || "") || !KEY.test(b.user || "") || !isDay(b.day)) return json(400, { error: "bad_request" }, {});
    if (!hasStore(env)) return json(503, { error: "off" }, {});
    try { await call(env, "rpc/bot_put", { p_room: await sha(b.room), p_user: b.user, p_day: b.day }, "return=minimal"); }
    catch (e) { console.log("bot store error", e.message); return json(503, { error: "store" }, {}); }
    return json(200, { ok: true }, {});
  }
  return json(404, { error: "not_found" }, {});
}

// 여섯 시간마다: 봇의 명령어·도움말을 core.js와 맞추고, 180일 동안 조용한 기록을 지운다. 그래서 따로 등록할 게 없다.
export async function syncBot(env) {
  if (!botOn(env)) return;
  await kakao(env, "commands/update", { utterances: COMMANDS.map(([buttonName, description]) => ({ buttonName, description })) });
  await kakao(env, "guide/update", { contents: HELP });
  if (hasStore(env)) await call(env, "rpc/bot_cleanup", {}, "return=minimal");
}
