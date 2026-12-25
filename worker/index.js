// 주주스 레터 Worker. 화면(dist/)은 Cloudflare가 바로 내주고, 여기는 /letter(편지 서버)와 /hook(후킹 질문 세기)만 맡는다.
import { handleHook } from "./hook.js";
import { handleLetter } from "./letter.js";
import { cleanup, hasStore } from "./store.js";

export default {
  fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (path === "/letter") return handleLetter(request, env, ctx);
    if (path === "/hook") return handleHook(request, env);
    return env.ASSETS.fetch(request);
  },
  // 여섯 시간마다: 지난 횟수 줄 지우기 + Supabase가 멈추지 않게 깨워 두기 (wrangler.jsonc의 triggers.crons)
  scheduled(controller, env, ctx) {
    if (hasStore(env)) ctx.waitUntil(cleanup(env).catch((e) => console.log("cleanup error", e && e.message)));
  },
};
