// Supabase(Postgres)에 하루 횟수와 편지 기록을 남긴다. 표와 함수는 supabase/migrations/.
// 필요한 비밀 값: SUPABASE_URL, SUPABASE_SECRET_KEY (대시보드 Settings > API Keys의 secret 키)
const TIMEOUT_MS = 4000;

export const hasStore = (env) => !!(env.SUPABASE_URL && env.SUPABASE_SECRET_KEY);

async function call(env, path, body, prefer) {
  const key = env.SUPABASE_SECRET_KEY;
  const headers = { apikey: key, "content-type": "application/json", "user-agent": "jujus-letter-worker" };
  // 예전 방식 키(eyJ로 시작하는 service_role JWT)는 Authorization에도 넣어야 한다.
  if (key.startsWith("eyJ")) headers.authorization = `Bearer ${key}`;
  if (prefer) headers.prefer = prefer;
  const r = await fetch(`${env.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/${path}`, {
    method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!r.ok) throw new Error(`supabase ${path} ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.status === 204 || prefer === "return=minimal" ? null : r.json();
}

// 한국 날짜 (자정에 횟수가 새로 시작).
export const kstDay = (now = Date.now()) => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);

// 접속 주소와 기기 번호는 그대로 저장하지 않고, 날마다 달라지는 해시로 바꾼다.
async function tag(env, kind, day, value) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.SUPABASE_SECRET_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`${day}|${kind}|${value}`)));
  return `${kind}:${btoa(String.fromCharCode(...sig.slice(0, 15))).replace(/\+/g, "-").replace(/\//g, "_")}`;
}

// IPv6는 집·폰마다 /64 묶음을 통째로 받으므로 앞 네 마디만 본다.
export function ipKey(ip) {
  if (!ip.includes(":")) return ip;
  const [h, t] = ip.split("::");
  const head = h ? h.split(":") : [], tail = t ? t.split(":") : [];
  const full = ip.includes("::") ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill("0"), ...tail] : head;
  return full.slice(0, 4).join(":");
}

export async function whoIs(env, ip, device) {
  const day = kstDay();
  const ipTag = await tag(env, "i", day, ipKey(ip));
  // 기기 번호가 없는 요청은 접속 주소를 기기로 친다.
  const devTag = device ? await tag(env, "d", day, device) : ipTag;
  return { day, dev: devTag, ip: ipTag };
}

const num = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? n : d; };
export const limits = (env) => ({
  device: num(env.FREE_PER_DAY, 3),   // 한 사람(기기)이 하루에 받는 무료 편지
  ip: num(env.IP_PER_DAY, 30),        // 같은 접속 주소에서 하루 합계 (기기 번호를 바꿔 가며 받는 것 막기)
  all: num(env.DAILY_CAP, 100),       // 사이트 전체 하루 합계 (비용 상한). 0이면 제한 없음
});

export async function takeLetter(env, who) {
  const l = limits(env);
  return call(env, "rpc/take_letter", {
    p_day: who.day, p_dev: who.dev, p_ip: who.ip, p_dev_limit: l.device, p_ip_limit: l.ip, p_all_limit: l.all,
  });
}

export const refundLetter = (env, who) =>
  call(env, "rpc/refund_letter", { p_day: who.day, p_dev: who.dev, p_ip: who.ip });

export const logLetter = (env, row) => call(env, "letter_log", row, "return=minimal");

export const cleanup = (env) => call(env, "rpc/letter_cleanup", { p_day: kstDay() });
