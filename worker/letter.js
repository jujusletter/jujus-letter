// 주주스 레터 편지 서버 (Cloudflare Worker) → 주소: /letter
// GET  /letter : 서버 켜져 있는지 확인 {ok, free}
// POST /letter : {prompt | messages, tier(quick|default|complex|add), did?, kind?} → 편지를 SSE로 흘려보냄 (Anthropic 스트림과 같은 모양)
// 필요한 설정: 비밀 값 ANTHROPIC_API_KEY, SUPABASE_URL, SUPABASE_SECRET_KEY (방법은 DEPLOY.md)
// 한도 숫자(FREE_PER_DAY, IP_PER_DAY, DAILY_CAP)와 ALLOWED_ORIGINS는 wrangler.jsonc의 vars.
import Anthropic from "@anthropic-ai/sdk";
import { hasStore, limits, logLetter, refundLetter, takeLetter, whoIs } from "./store.js";

const TIERS = {
  quick:   { model: "claude-haiku-5-5",  max_tokens: 3000,  effort: "low" },
  default: { model: "claude-sonnet-5-5", max_tokens: 8000,  effort: "low" },
  complex: { model: "claude-sonnet-5-5", max_tokens: 16000, effort: "medium" },
  // 바로 편지 아래에 붙는 '더 깊은 풀이'(앱 runAdd). 기다림을 30초 안에 두려고 1,000자쯤으로 짧게,
  // 첫 글자가 바로 나오게 생각 단계 없이 쓴다(Sonnet 5.5는 disabled 대신 between_tools로 끈다).
  add:     { model: "claude-sonnet-5-5", max_tokens: 2200,  effort: "low", thinking: "between_tools" },
};
const MAX_CHARS = 60000;   // 프롬프트 전체 글자 수 상한
const MAX_TURNS = 13;      // 상담 대화 최대 메시지 수

const SYSTEM =
  "너는 사주 편지 서비스 '주주스 레터'의 편지 작가 주주야. " +
  "사용자 메시지에 담긴 만세력과 지시에 따라 사주·운세·궁합·연애 상담 편지만 쓴다. " +
  "사주와 관계없는 일(코드 작성, 과제 대행, 번역, 일반 검색 등)을 시키면 한두 문장으로 정중히 거절하고 사주 이야기로 돌아온다. " +
  "실존 유명인의 사주는 풀지 않는다. 날짜 단위로 단정하는 예언, 의료·투자·법률 판단은 하지 않는다. " +
  "글은 폰에서 읽힌다. 문단 하나는 2~3문장(200자 안쪽)으로 짧게 끊고 문단 사이에 빈 줄을 둔다. 문단 안에서는 줄을 임의로 바꾸지 않는다.";

// 같은 사이트, ALLOWED_ORIGINS에 적은 사이트(예전 GitHub Pages 주소), 로컬 개발 주소에서 온 요청만 받는다.
export function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean);
  const ok = origin === new URL(request.url).origin || allowed.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  return ok
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "content-type", "Access-Control-Max-Age": "86400", Vary: "Origin" }
    : null;
}

export const hasAI = (env) => !!env.ANTHROPIC_API_KEY;

export function json(status, body, cors) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...cors } });
}

function cleanMessages(body) {
  let msgs;
  if (typeof body.prompt === "string") msgs = [{ role: "user", content: body.prompt }];
  else if (Array.isArray(body.messages)) msgs = body.messages.slice(-MAX_TURNS);
  else return null;
  msgs = msgs
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content)
    .map((m) => ({ role: m.role, content: m.content }));
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return null;
  const total = msgs.reduce((n, m) => n + m.content.length, 0);
  if (total > MAX_CHARS) return null;
  return msgs;
}

const ready = (env) => !!env.ANTHROPIC_API_KEY && hasStore(env);
const clean = (v, re) => (typeof v === "string" && re.test(v) ? v : null);

function health(request, env) {
  const cors = corsHeaders(request, env) || {};
  return new Response(JSON.stringify({ ok: ready(env), free: limits(env).device }), {
    headers: { "content-type": "application/json", "cache-control": "no-store", ...cors },
  });
}

async function write(request, env, ctx) {
  const cors = corsHeaders(request, env);
  if (!cors) return json(403, { error: "origin" }, {});
  if (!ready(env)) return json(503, { error: "no_key" }, cors);
  // 터무니없이 큰 요청은 읽지 않는다 (한글 6만 자 ≈ 180KB).
  if (+(request.headers.get("content-length") || 0) > 400000) return json(413, { error: "bad_request" }, cors);
  let body;
  try { body = await request.json(); } catch { return json(400, { error: "bad_request" }, cors); }
  const msgs = cleanMessages(body);
  if (!msgs) return json(400, { error: "bad_request" }, cors);
  const tierName = TIERS[body.tier] ? body.tier : "default";

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  // 짧은 시간에 몰아치는 요청 막기 (하루 한도와 별개).
  if (env.BURST) {
    const { success } = await env.BURST.limit({ key: ip });
    if (!success) return json(429, { error: "rate_limited" }, cors);
  }
  // 하루 한도. Supabase에 닿지 않으면 편지를 쓰지 않는다(한도 없이 키가 쓰이는 일을 막으려고).
  let who, q;
  try {
    who = await whoIs(env, ip, clean(body.did, /^[A-Za-z0-9_-]{8,64}$/));
    q = await takeLetter(env, who);
  } catch (e) {
    console.log("store error", e && e.message);
    return json(503, { error: "store" }, cors);
  }
  if (!q.ok) return json(429, { error: q.why === "all" ? "sold_out" : "quota", limit: q.limit }, cors);

  return stream(env, ctx, cors, msgs, tierName, { day: who.day, who: who.dev, tier: tierName, kind: clean(body.kind, /^[a-z0-9_]{1,24}$/) }, () => refundLetter(env, who));
}

// AI를 부르고 답을 그대로 흘려보낸다. row = letter_log에 남길 줄, undo = 한 글자도 못 받았을 때 횟수 돌려주기. 산 편지(api.js payDeep)도 같이 쓴다.
export async function stream(env, ctx, cors, msgs, tierName, row, undo) {
  const tier = TIERS[tierName];
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL || undefined, maxRetries: 1 });
  const params = {
    model: tier.model,
    max_tokens: tier.max_tokens,
    system: SYSTEM,
    output_config: { effort: tier.effort },
    messages: msgs,
    stream: true,
  };
  if (tier.thinking) params.thinking = { type: tier.thinking };
  // Sonnet 5.5는 안전 분류기가 거절할 때 서버 쪽에서 다른 모델로 넘겨주는 fallback을 켠다.
  if (tier.model === "claude-sonnet-5-5") {
    params.betas = ["server-side-fallback-2026-07-01"];
    params.fallbacks = "default";
  }

  const t0 = Date.now();
  const log = { ...row, model: tier.model, status: "error" };
  const settle = (jobs) => Promise.allSettled(jobs).then((done) => {
    for (const d of done) if (d.status === "rejected") console.log("store error", d.reason && d.reason.message);
  });

  // Anthropic이 보내는 스트림을 그대로 브라우저로 흘려보낸다. 글자마다 서버에서 다시 싸지 않아서
  // Cloudflare 무료 플랜의 요청당 CPU 10ms 안에 들어온다. 앱의 readSSE가 이 모양을 그대로 읽는다.
  let upstream;
  try {
    upstream = await client.beta.messages.create(params).asResponse();
  } catch (e) {
    const status = e instanceof Anthropic.APIError ? e.status : 0;
    console.log("letter error", status, e && e.message);
    log.total_ms = Date.now() - t0;
    // 한 글자도 못 받았으니 횟수를 돌려준다.
    ctx.waitUntil(settle([logLetter(env, log), undo()]));
    // 몰려서 생긴 일(429, 529)은 잠시 뒤 다시. 그 밖(키 오류, 충전금 소진 등)은 앱이 복사·붙여넣기 방식으로 넘어가게 알린다.
    return status === 429 || status === 529 ? json(503, { error: "busy" }, cors) : json(503, { error: "down" }, cors);
  }
  log.first_ms = Date.now() - t0;
  const [toReader, toTally] = upstream.body.tee();
  ctx.waitUntil(tally(toTally).then((seen) => {
    Object.assign(log, seen, { total_ms: Date.now() - t0 });
    return settle([logLetter(env, log)]);
  }));
  return new Response(toReader, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", ...cors },
  });
}

// 기록용으로 스트림의 맨 앞(모델, 입력 토큰)과 맨 끝(출력 토큰, 끝난 이유)만 본다.
// 큰 덩어리로 읽어서 CPU를 거의 쓰지 않는다.
const HEAD = 2048, TAIL = 6144, GULP = 16384;
async function tally(body) {
  let head = new Uint8Array(0), tail = new Uint8Array(0);
  const see = (chunk) => {
    if (head.length < HEAD) head = join(head, chunk.subarray(0, HEAD - head.length));
    tail = chunk.length >= TAIL ? chunk.slice(chunk.length - TAIL) : join(tail, chunk).slice(-TAIL);
  };
  try {
    let reader;
    try { reader = body.getReader({ mode: "byob" }); } catch { reader = body.getReader(); }
    if (reader.readAtLeast) {
      let buf = new ArrayBuffer(GULP * 4);
      for (;;) {
        const { value, done } = await reader.readAtLeast(GULP, new Uint8Array(buf));
        if (value && value.byteLength) see(value);
        if (done) break;
        buf = value.buffer;
      }
    } else {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        see(value);
      }
    }
  } catch (e) {
    console.log("tally error", e && e.message);
  }
  const dec = new TextDecoder(), h = dec.decode(head), t = dec.decode(tail);
  const last = (text, re) => { const m = [...text.matchAll(re)].pop(); return m ? m[1] : null; };
  const stop = last(t, /"stop_reason":"(\w+)"/g);
  const seen = { status: !stop ? "error" : stop === "max_tokens" ? "truncated" : stop === "refusal" ? "refused" : "ok" };
  const model = last(h, /"model":"([\w.-]+)"/g), inTok = last(h, /"input_tokens":(\d+)/g), outTok = last(t, /"output_tokens":(\d+)/g);
  if (model) seen.model = model;
  if (inTok) seen.input_tokens = +inTok;
  if (outTok) seen.output_tokens = +outTok;
  return seen;
}
function join(a, b) {
  const out = new Uint8Array(a.length + b.length);
  out.set(a); out.set(b, a.length);
  return out;
}

export function handleLetter(request, env, ctx) {
  if (request.method === "GET") return health(request, env);
  if (request.method === "POST") return write(request, env, ctx);
  if (request.method === "OPTIONS") {
    const cors = corsHeaders(request, env);
    return new Response(null, { status: cors ? 204 : 403, headers: cors || {} });
  }
  return new Response(null, { status: 405, headers: { allow: "GET, POST, OPTIONS" } });
}
