// 로그인·내 정보·결제 → 주소: /api/*   (설명과 켜는 법은 PAY.md)
// 비밀 값이 없으면 그 기능만 꺼진다: 카카오(KAKAO_REST_KEY, KAKAO_CLIENT_SECRET), 네이버(NAVER_CLIENT_ID, NAVER_CLIENT_SECRET),
// 카카오페이(KAKAOPAY_SECRET_KEY, live일 때 KAKAOPAY_CID), 사업자 정보(BIZ_INFO), 저장(SUPABASE_URL, SUPABASE_SECRET_KEY).
// 결제 상태는 vars PAY_MODE: off(가격만 보임) | test(tester만, 돈 안 나감) | live
import { hasAI, json, stream } from "./letter.js";
import { ITEMS, itemOf } from "./items.js";
import { call, hasStore, kstDay } from "./store.js";

const DAYS = 30;                       // 로그인 유지
const S = "__Host-jl_s", O = "__Host-jl_o";
const TEST_CID = "TC0ONETIME";         // 카카오페이가 공개한 테스트용 가맹점 코드
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const NO = { "cache-control": "no-store" };

const LOGIN = {
  kakao: {
    id: "KAKAO_REST_KEY", secret: "KAKAO_CLIENT_SECRET",
    auth: "https://kauth.kakao.com/oauth/authorize", token: "https://kauth.kakao.com/oauth/token", me: "https://kapi.kakao.com/v2/user/me",
    read: (r) => ({ uid: r.id, nick: r.kakao_account?.profile?.nickname || r.properties?.nickname }),
  },
  naver: {
    id: "NAVER_CLIENT_ID", secret: "NAVER_CLIENT_SECRET",
    auth: "https://nid.naver.com/oauth2.0/authorize", token: "https://nid.naver.com/oauth2.0/token", me: "https://openapi.naver.com/v1/nid/me",
    read: (r) => (r.resultcode === "00" ? { uid: r.response?.id, nick: r.response?.nickname } : {}),
  },
};
const PAY = "https://open-api.kakaopay.com/online/v1/payment/";
// 점검(tests/pay.mjs) 때만 가짜 서버로 돌린다
const at = (env, url) => (env.PARTNER_BASE ? env.PARTNER_BASE + new URL(url).pathname : url);

const rpc = (env, name, body = {}) => call(env, `rpc/${name}`, body);
const run = (env, name, body) => call(env, `rpc/${name}`, body, "return=minimal");
const b64 = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const random = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const sha = async (t) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((x) => x.toString(16).padStart(2, "0")).join("");
const cookie = (name, value, age) => `${name}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const readCookie = (request, name) => {
  for (const p of (request.headers.get("cookie") || "").split(/;\s*/)) if (p.startsWith(name + "=")) return p.slice(name.length + 1);
  return "";
};
const go = (path, cookies = []) => {
  const h = new Headers({ location: path, ...NO, "referrer-policy": "no-referrer" });
  for (const c of cookies) h.append("set-cookie", c);
  return new Response(null, { status: 302, headers: h });
};
const token = async (request) => { const t = readCookie(request, S); return t ? sha(t) : ""; };

const payMode = (env) => {
  const m = env.PAY_MODE;
  if (!hasStore(env) || !env.KAKAOPAY_SECRET_KEY) return "off";
  return m === "test" || (m === "live" && env.KAKAOPAY_CID) ? m : "off";
};
const providers = (env) => (hasStore(env) ? Object.keys(LOGIN).filter((k) => env[LOGIN[k].id] && env[LOGIN[k].secret]) : []);
// 손님에게는 버튼을 안 보이는 로그인 (네이버 검수 전). 우리는 /my/?login=naver 로 본다
const hidden = (env) => String(env.LOGIN_HIDE || "").split(",").map((x) => x.trim());
function biz(env) {
  try {
    const b = JSON.parse(env.BIZ_INFO || "{}"), out = {};
    for (const k of ["name", "owner", "no", "addr", "tel", "mail", "report"]) if (typeof b[k] === "string" && b[k]) out[k] = b[k];
    return out;
  } catch { return {}; }
}

// ── 로그인 ──
const BACK = { my: "/my/", ilgan: "/ilgan/?from=login" };
function loginStart(url, env, who) {
  const p = LOGIN[who];
  if (!p || !providers(env).includes(who)) return go("/my/?e=off");
  if (url.searchParams.get("agree") !== "1") return go("/my/?e=agree");
  const back = BACK[url.searchParams.get("back")] ? url.searchParams.get("back") : "my", state = random();
  const q = new URLSearchParams({ response_type: "code", client_id: env[p.id], redirect_uri: `${url.origin}/api/login/${who}/callback`, state });
  return go(`${at(env, p.auth)}?${q}`, [cookie(O, `${who}.${state}.${back}`, 600)]);
}
async function loginEnd(request, url, env, who) {
  const p = LOGIN[who], drop = cookie(O, "", 0);
  const [who0, state, back] = readCookie(request, O).split(".");
  if (!p || !state || who0 !== who || state !== url.searchParams.get("state")) return go("/my/?e=login", [drop]);
  const code = url.searchParams.get("code");
  if (!code) return go("/my/?e=cancel", [drop]);        // 동의 화면에서 취소
  try {
    const r = await fetch(at(env, p.token), {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded;charset=utf-8" }, signal: AbortSignal.timeout(8000),
      body: new URLSearchParams({ grant_type: "authorization_code", client_id: env[p.id], client_secret: env[p.secret], redirect_uri: `${url.origin}/api/login/${who}/callback`, code, state }),
    });
    const t = await r.json();
    if (!t.access_token) throw new Error(`token ${r.status} ${t.error || ""} ${t.error_code || ""}`);
    const m = await fetch(at(env, p.me), { headers: { authorization: `Bearer ${t.access_token}` }, signal: AbortSignal.timeout(8000) });
    const { uid, nick } = p.read(await m.json());
    if (!m.ok || !uid) throw new Error(`me ${m.status}`);
    // 카카오·네이버 토큰은 여기서 버린다(저장하지 않음)
    const mine = random();
    await rpc(env, "member_login", { p_provider: who, p_uid: String(uid), p_nick: String(nick || ""), p_token: await sha(mine), p_days: DAYS });
    return go(BACK[back] || BACK.my, [drop, cookie(S, mine, DAYS * 86400)]);
  } catch (e) {
    console.log("login error", who, e && e.message);
    return go("/my/?e=login", [drop]);
  }
}

// ── 저장할 정보 확인 ──
export function cleanPerson(v) {
  if (!v || typeof v !== "object") return null;
  const name = typeof v.name === "string" ? v.name.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 12) : "";
  const birth = String(v.birth || "");
  if (!/^(19|20)\d{6}$/.test(birth) || !["solar", "lunar", "leap"].includes(v.cal)) return null;
  const m = +birth.slice(4, 6), d = +birth.slice(6);
  if (m < 1 || m > 12 || d < 1 || d > (v.cal === "solar" ? new Date(Date.UTC(+birth.slice(0, 4), m, 0)).getUTCDate() : 30)) return null;
  return {
    name: name || "나", birth, cal: v.cal, late: v.late === true,
    time: typeof v.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v.time) ? v.time : null,
    gender: v.gender === "F" || v.gender === "M" ? v.gender : null,
    char: typeof v.char === "string" && /^[a-z_]{1,20}$/.test(v.char) ? v.char : null,
  };
}

// ── 카카오페이 ──
async function kakaopay(env, what, test, body) {
  const r = await fetch(at(env, PAY + what), {
    method: "POST", signal: AbortSignal.timeout(12000),
    headers: { authorization: `SECRET_KEY ${env.KAKAOPAY_SECRET_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ cid: test ? TEST_CID : env.KAKAOPAY_CID, ...body }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`kakaopay ${what} ${r.status} ${j.error_code || ""} ${j.error_message || ""}`), { refused: r.status >= 400 && r.status < 500 && j.error_code !== undefined });
  return j;
}
const settle = (env, id, from, to, j = {}) => run(env, "order_settle", { p_id: id, p_from: from, p_to: to, p_aid: j.aid || null, p_method: j.payment_method_type || null });

async function payReady(request, url, env, body, tok) {
  const mode = payMode(env), item = itemOf(body.item);
  if (mode === "off") return json(503, { error: "closed" }, NO);
  if (!item || !UUID.test(body.person || "") || body.agree !== true) return json(400, { error: "bad_request" }, NO);
  const o = await rpc(env, "order_new", { p_token: tok, p_item: item.id, p_item_name: item.name, p_amount: item.price, p_person: body.person, p_test: mode === "test" });
  if (o.error) return json(o.error === "login" ? 401 : 409, o, NO);
  const back = (k) => `${url.origin}/api/pay/${k}?o=${o.id}`;
  try {
    const j = await kakaopay(env, "ready", mode === "test", {
      partner_order_id: o.id, partner_user_id: o.buyer, item_name: item.name, item_code: item.id, quantity: 1,
      total_amount: item.price, tax_free_amount: 0, approval_url: back("done"), cancel_url: back("stop"), fail_url: back("fail"),
    });
    await run(env, "order_ready", { p_id: o.id, p_tid: j.tid });
    const phone = /Android|iPhone|iPad|iPod|Mobile/i.test(request.headers.get("user-agent") || "");
    return json(200, { url: phone ? j.next_redirect_mobile_url : j.next_redirect_pc_url }, NO);
  } catch (e) {
    console.log("pay error", e && e.message);
    await settle(env, o.id, "new", "failed").catch(() => {});
    return json(502, { error: "pay" }, NO);
  }
}
// 카카오톡에서 결제하고 다른 브라우저로 돌아올 수도 있어서 로그인 없이 승인까지는 끝낸다. 편지는 로그인한 본인만 연다.
async function payDone(url, env, id) {
  const pg = url.searchParams.get("pg_token") || "";
  if (!UUID.test(id) || !pg || !hasStore(env)) return go("/my/?e=pay");
  const o = await rpc(env, "order_claim", { p_id: id });
  if (!o || !o.id) return go(`/my/?o=${id}`);            // 새로고침 등으로 두 번 온 경우. 화면이 지금 상태를 보여 준다
  try {
    const j = await kakaopay(env, "approve", o.test, { tid: o.tid, partner_order_id: o.id, partner_user_id: o.buyer, pg_token: pg, total_amount: o.amount });
    await settle(env, id, "approving", "paid", j);
  } catch (e) {
    console.log("approve error", e && e.message);
    if (e && e.refused) { await settle(env, id, "approving", "failed").catch(() => {}); return go("/my/?e=payfail"); }
    // 답을 못 받았다: 돈이 나갔을 수도 있으니 실패로 적지 않는다. fixStuck이 결제사에 다시 물어본다
  }
  return go(`/my/?o=${id}`);
}
async function ask(env, o) {
  const s = (await kakaopay(env, "order", o.test, { tid: o.tid }));
  if (s.status === "SUCCESS_PAYMENT") return ["paid", s];
  if (s.status === "CANCEL_PAYMENT") return ["canceled", s];
  if (["FAIL_PAYMENT", "QUIT_PAYMENT", "FAIL_AUTH_PASSWORD"].includes(s.status)) return ["failed", s];
  return [null, s];
}
export async function fixStuck(env) {
  if (!hasStore(env) || !env.KAKAOPAY_SECRET_KEY) return;
  for (const o of await rpc(env, "order_stuck")) {
    // 카카오페이 인증은 15분이면 끝난다. 30분이 지나도 완료가 아니면 승인되지 않은 결제다
    try { let [to, s] = await ask(env, o); if (!to && o.old && o.status === "approving") to = "failed"; if (to) await settle(env, o.id, o.status, to, { payment_method_type: s.payment_method_type }); }
    catch (e) { console.log("stuck error", e && e.message); }
  }
}
async function payRefund(env, body, tok) {
  const o = UUID.test(body.o || "") ? await rpc(env, "order_refund", { p_token: tok, p_id: body.o }) : null;
  if (!o || !o.id) return json(409, { error: "refund" }, NO);
  try {
    await kakaopay(env, "cancel", o.test, { tid: o.tid, cancel_amount: o.amount, cancel_tax_free_amount: 0 });
    await settle(env, o.id, "refunding", "canceled");
    return json(200, { ok: true }, NO);
  } catch (e) {
    console.log("refund error", e && e.message);
    // 결제사가 거절했으면 되돌리고, 답을 못 받았으면 fixStuck이 확인할 때까지 '환불 중'으로 둔다
    if (e && e.refused) await settle(env, o.id, "refunding", "paid").catch(() => {});
    return json(502, { error: e && e.refused ? "refund" : "wait" }, NO);
  }
}

// 산 편지 아래 'AI 깊은 풀이'. 연 편지마다 한 통(끊기면 세 번까지). 무료 횟수(하루 한도)와는 따로 센다.
// 글은 그대로 흘려보내고(무료 플랜 CPU 10ms), 다 받은 화면이 pay/deep/save로 돌려보내 저장한다.
async function payDeep(env, ctx, body, tok) {
  if (!hasAI(env)) return json(503, { error: "down" }, NO);
  if (!UUID.test(body.o || "") || typeof body.prompt !== "string" || !body.prompt) return json(400, { error: "bad_request" }, NO);
  const d = await rpc(env, "deep_take", { p_token: tok, p_id: body.o });
  if (d.text) return json(200, { text: d.text }, NO);
  if (d.error) return json(409, d, NO);
  return stream(env, ctx, NO, [{ role: "user", content: body.prompt }], "add", { day: kstDay(), who: null, tier: "deep", kind: (itemOf(d.item) || {}).kind || null }, () => run(env, "deep_undo", { p_id: body.o }));
}

export async function handleApi(request, env, ctx) {
  const url = new URL(request.url), path = url.pathname.slice(5).replace(/\/$/, ""), get = request.method === "GET";
  try {
    if (get) {
      if (path === "config") return json(200, { login: providers(env).filter((k) => !hidden(env).includes(k)), hidden: providers(env).filter((k) => hidden(env).includes(k)), pay: payMode(env), biz: biz(env), items: ITEMS, deep: hasStore(env) && hasAI(env) }, NO);
      let m;
      if ((m = path.match(/^login\/(kakao|naver)$/))) return loginStart(url, env, m[1]);
      if ((m = path.match(/^login\/(kakao|naver)\/callback$/))) return await loginEnd(request, url, env, m[1]);
      if (path === "pay/done") return await payDone(url, env, url.searchParams.get("o") || "");
      if (path === "pay/stop") return go("/my/?e=paystop");
      if (path === "pay/fail") return go("/my/?e=payfail");
      if (path === "me") {
        const tok = await token(request);
        if (!tok || !hasStore(env)) return json(200, { member: null }, NO);
        let me = await rpc(env, "member_me", { p_token: tok });
        if ((me.orders || []).some((o) => o.status === "approving" || o.status === "refunding")) { await fixStuck(env); me = await rpc(env, "member_me", { p_token: tok }); }
        return json(200, me, NO);
      }
      return json(404, { error: "none" }, NO);
    }
    if (request.method !== "POST") return json(405, { error: "method" }, NO);
    // 다른 사이트에서 몰래 누르게 하는 것 막기: 같은 주소에서 온 요청만
    if (request.headers.get("origin") !== url.origin) return json(403, { error: "origin" }, NO);
    if (!hasStore(env)) return json(503, { error: "off" }, NO);
    const text = await request.text();
    if (text.length > (path === "pay/deep" || path === "pay/deep/save" ? 16000 : 2000)) return json(413, { error: "bad_request" }, NO);
    let body; try { body = JSON.parse(text || "{}"); } catch { body = null; }
    if (!body || typeof body !== "object") return json(400, { error: "bad_request" }, NO);
    const tok = await token(request);
    if (!tok) return json(401, { error: "login" }, NO);
    if (path === "person") {
      const info = cleanPerson(body);
      if (!info || (body.id && !UUID.test(body.id))) return json(400, { error: "bad_request" }, NO);
      const r = await rpc(env, "person_save", { p_token: tok, p_id: body.id || null, p_info: info });
      return json(r.error === "login" ? 401 : r.error ? 409 : 200, r, NO);
    }
    if (path === "person/delete") {
      if (!UUID.test(body.id || "")) return json(400, { error: "bad_request" }, NO);
      await run(env, "person_delete", { p_token: tok, p_id: body.id });
      return json(200, { ok: true }, NO);
    }
    if (path === "logout") { await run(env, "member_logout", { p_token: tok }); return json(200, { ok: true }, { ...NO, "set-cookie": cookie(S, "", 0) }); }
    if (path === "leave") {
      const r = await rpc(env, "member_leave", { p_token: tok });
      return r.error ? json(r.error === "login" ? 401 : 409, r, NO) : json(200, r, { ...NO, "set-cookie": cookie(S, "", 0) });
    }
    if (path === "pay/ready") return await payReady(request, url, env, body, tok);
    if (path === "pay/refund") return await payRefund(env, body, tok);
    if (path === "pay/deep") return await payDeep(env, ctx, body, tok);
    if (path === "pay/deep/save") {
      const t = typeof body.text === "string" ? body.text.trim() : "";
      if (!UUID.test(body.o || "") || t.length < 80 || t.length > 6000) return json(400, { error: "bad_request" }, NO);
      const ok = await rpc(env, "deep_save", { p_token: tok, p_id: body.o, p_text: t });
      return json(ok ? 200 : 409, ok ? { ok: true } : { error: "gone" }, NO);
    }
    if (path === "pay/open") {
      const r = UUID.test(body.o || "") ? await rpc(env, "order_open", { p_token: tok, p_id: body.o }) : { error: "gone" };
      return json(r.error ? 409 : 200, r.error ? r : { ...r, kind: (itemOf(r.item) || {}).kind, now: (itemOf(r.item) || {}).now }, NO);
    }
    return json(404, { error: "none" }, NO);
  } catch (e) {
    console.log("api error", path, e && e.message);
    return get && path !== "me" ? go("/my/?e=busy") : json(503, { error: "store" }, NO);
  }
}
