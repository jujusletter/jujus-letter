// 주주스 레터 Worker. 화면(dist/)은 Cloudflare가 바로 내주고, 여기는 /letter(편지 서버), /hook(후킹 질문 세기), /api/*(로그인·내 정보·결제), /bot/hook·/bot/join(카카오톡 봇)만 맡는다.
import { fixStuck, handleApi } from "./api.js";
import { handleBot, syncBot } from "./bot.js";
import { handleHook } from "./hook.js";
import { handleLetter } from "./letter.js";
import { call, cleanup, hasStore } from "./store.js";

export default {
  fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (path === "/letter") return handleLetter(request, env, ctx);
    if (path === "/hook") return handleHook(request, env);
    if (path === "/bot/hook" || path === "/bot/join") return handleBot(request, env, ctx);
    if (path.startsWith("/api/")) return handleApi(request, env, ctx);
    return env.ASSETS.fetch(request);
  },
  // 여섯 시간마다: 지난 횟수 줄 지우기 + Supabase가 멈추지 않게 깨워 두기 (wrangler.jsonc의 triggers.crons)
  scheduled(controller, env, ctx) {
    if (!hasStore(env)) return;
    const jobs = [cleanup(env), call(env, "rpc/member_cleanup", {}, "return=minimal"), fixStuck(env), syncBot(env)];
    ctx.waitUntil(Promise.allSettled(jobs).then((r) => r.forEach((x) => x.reason && console.log("cleanup error", x.reason.message))));
  },
};
