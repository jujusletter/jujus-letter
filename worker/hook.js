// 후킹 질문 세기 → 주소: /hook
// POST /hook : {seen:[id], clicked:[id], src?} → 하루 합계에 1씩 더함. 누가 봤는지는 남기지 않는다.
// GET  /hook : 질문별 합계. x-code 헤더에 순위 화면(stats.html) 코드가 있어야 하고, 확인은 Supabase의 hook_stats가 한다.
// 키는 SUPABASE_SECRET_KEY가 있으면 그것, 없으면 SUPABASE_PUBLISHABLE_KEY(hook_ 함수 두 개만 부를 수 있음).
import { corsHeaders, json } from "./letter.js";
import { call, kstDay } from "./store.js";

const ID = /^[a-z][a-z0-9_]{1,31}$/;
const SRC = /^[a-z0-9가-힣_.-]{1,130}$/; // 들어온 링크 이름표 (track.js의 JL.src)
const ids = (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === "string" && ID.test(x)))].slice(0, 6) : []);

export async function handleHook(request, env) {
  const cors = corsHeaders(request, env) || {};
  const key = env.SUPABASE_SECRET_KEY || env.SUPABASE_PUBLISHABLE_KEY;
  if (!env.SUPABASE_URL || !key) return json(503, { error: "no_key" }, cors);
  try {
    if (request.method === "GET") {
      const code = (request.headers.get("x-code") || "").slice(0, 64);
      const rows = await call(env, "rpc/hook_stats", { p_code: code, p_day: kstDay() }, undefined, key);
      return rows ? json(200, rows, { "cache-control": "no-store" }) : json(403, { error: "code" }, {});
    }
    if (request.method !== "POST") return json(405, { error: "method" }, cors);
    if (!cors["Access-Control-Allow-Origin"]) return json(403, { error: "origin" }, {});
    const text = await request.text();
    if (text.length > 1000) return json(413, { error: "bad_request" }, cors);
    let body;
    try { body = JSON.parse(text); } catch { return json(400, { error: "bad_request" }, cors); }
    const seen = ids(body && body.seen), clicked = ids(body && body.clicked);
    if (!seen.length && !clicked.length) return json(400, { error: "bad_request" }, cors);
    const src = typeof body.src === "string" && SRC.test(body.src) ? body.src : "";
    const hit = { p_day: kstDay(), p_seen: seen, p_clicked: clicked };
    try { await call(env, "rpc/hook_hit", { ...hit, p_src: src }, "return=minimal", key); }
    catch (e) {
      // DB가 아직 예전 모양(이름표 칸 없음)이면 이름표 없이라도 센다.
      if (!/ 404 /.test(e.message)) throw e;
      await call(env, "rpc/hook_hit", hit, "return=minimal", key);
    }
    return new Response(null, { status: 204, headers: cors });
  } catch (e) {
    console.log("hook error", e && e.message);
    return json(503, { error: "store" }, cors);
  }
}
