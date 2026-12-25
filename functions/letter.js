// 주주스 레터 편지 서버 (Cloudflare Pages Functions) → 주소: /letter
// GET  /letter : 서버 켜져 있는지 확인 {ok}
// POST /letter : {prompt | messages, tier} → 편지를 SSE로 흘려보냄 (Anthropic 스트림과 같은 모양)
// 필요한 설정(Cloudflare Pages > 설정): 비밀 변수 ANTHROPIC_API_KEY, KV 바인딩 LIMITS(선택), 변수 FREE_PER_DAY(선택, 기본 3)
import Anthropic from "@anthropic-ai/sdk";

const TIERS = {
  quick:   { model: "claude-haiku-5-5",  max_tokens: 3000,  effort: "low" },
  default: { model: "claude-sonnet-5-5", max_tokens: 8000,  effort: "low" },
  complex: { model: "claude-sonnet-5-5", max_tokens: 16000, effort: "medium" },
};
const MAX_CHARS = 60000;   // 프롬프트 전체 글자 수 상한
const MAX_TURNS = 13;      // 상담 대화 최대 메시지 수

const SYSTEM =
  "너는 사주 편지 서비스 '주주스 레터'의 편지 작가 주주야. " +
  "사용자 메시지에 담긴 만세력과 지시에 따라 사주·운세·궁합·연애 상담 편지만 쓴다. " +
  "사주와 관계없는 일(코드 작성, 과제 대행, 번역, 일반 검색 등)을 시키면 한두 문장으로 정중히 거절하고 사주 이야기로 돌아온다. " +
  "실존 유명인의 사주는 풀지 않는다. 날짜 단위로 단정하는 예언, 의료·투자·법률 판단은 하지 않는다. " +
  "글은 폰에서 읽힌다. 문단 하나는 2~3문장(200자 안쪽)으로 짧게 끊고 문단 사이에 빈 줄을 둔다. 문단 안에서는 줄을 임의로 바꾸지 않는다.";

// 같은 사이트에서 온 요청만 받는다 (로컬 개발 주소는 허용).
function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const self = new URL(request.url).origin;
  const ok = origin === self || /^http:\/\/localhost(:\d+)?$/.test(origin);
  return ok
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "content-type", "Access-Control-Max-Age": "86400", Vary: "Origin" }
    : null;
}

function json(status, body, cors) {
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

// 하루 무료 횟수 (KST 기준). LIMITS KV가 없으면 세지 않는다.
async function takeQuota(env, ip) {
  if (!env.LIMITS) return { ok: true };
  const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const key = `d:${day}:${ip}`;
  const used = parseInt((await env.LIMITS.get(key)) || "0", 10);
  const limit = parseInt(env.FREE_PER_DAY || "3", 10);
  if (used >= limit) return { ok: false, used, limit };
  await env.LIMITS.put(key, String(used + 1), { expirationTtl: 60 * 60 * 36 });
  return { ok: true, used: used + 1, limit };
}

export const onRequestOptions = ({ request }) => {
  const cors = corsHeaders(request);
  return new Response(null, { status: cors ? 204 : 403, headers: cors || {} });
};

export const onRequestGet = ({ env }) =>
  new Response(JSON.stringify({ ok: !!env.ANTHROPIC_API_KEY, free: env.LIMITS ? parseInt(env.FREE_PER_DAY || "3", 10) : 0 }), {
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export async function onRequestPost({ request, env, waitUntil }) {
  const cors = corsHeaders(request);
  if (!cors) return json(403, { error: "origin" }, {});
  if (!env.ANTHROPIC_API_KEY) return json(503, { error: "no_key" }, cors);
  let body;
  try { body = await request.json(); } catch { return json(400, { error: "bad_request" }, cors); }
  const msgs = cleanMessages(body);
  if (!msgs) return json(400, { error: "bad_request" }, cors);
  const tier = TIERS[body.tier] || TIERS.default;

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const q = await takeQuota(env, ip);
  if (!q.ok) return json(429, { error: "quota", limit: q.limit }, cors);

  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL || undefined });
  const params = {
    model: tier.model,
    max_tokens: tier.max_tokens,
    system: SYSTEM,
    output_config: { effort: tier.effort },
    messages: msgs,
  };
  // Sonnet 5.5는 안전 분류기가 거절할 때 서버 쪽에서 다른 모델로 넘겨주는 fallback을 켠다.
  if (tier.model === "claude-sonnet-5-5") {
    params.betas = ["server-side-fallback-2026-07-01"];
    params.fallbacks = "default";
  }

  const enc = new TextEncoder();
  const { readable, writable } = new TransformStream();
  const w = writable.getWriter();
  const send = (ev) => w.write(enc.encode(`data: ${JSON.stringify(ev)}\n\n`));

  waitUntil((async () => {
    try {
      const stream = client.beta.messages.stream(params);
      for await (const ev of stream) {
        if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
          await send({ type: "content_block_delta", delta: { text: ev.delta.text } });
        } else if (ev.type === "message_delta" && ev.delta.stop_reason) {
          await send({ type: "message_delta", delta: { stop_reason: ev.delta.stop_reason } });
        }
      }
      await send({ type: "message_stop", quota: q.limit ? { used: q.used, limit: q.limit } : null });
    } catch (e) {
      const status = e && e.status;
      const type = status === 429 || status === 529 ? "overloaded_error" : "api_error";
      console.log("letter error", status, e && e.message);
      await send({ type: "error", error: { type, message: "편지를 쓰다가 문제가 생겼어요." } });
    } finally {
      await w.close();
    }
  })());

  return new Response(readable, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", ...cors },
  });
}
