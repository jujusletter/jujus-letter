// Cloudflare 빌드: 배포 파일을 dist/로 모으고, 환경 변수 MIXPANEL_TOKEN을 dist/track.js에 넣는다.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const FILES = ["index.html", "ilgan", "my", "bot", "privacy.html", "terms.html", "track.js", "hooks.js", "account.js", "stats.html", "_redirects", "icon-192.png", "icon-512.png", "manifest.webmanifest", "art", "og.png", "404.html"];
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist");
for (const f of FILES) cpSync(f, `dist/${f}`, { recursive: true });

cpSync("src/bot/core.js", "dist/bot/core.js"); // 봇 체험 화면이 서버와 같은 계산을 쓴다

const token = (process.env.MIXPANEL_TOKEN || "").trim();
if (token && !/^[a-f0-9]{32}$/i.test(token)) throw new Error("MIXPANEL_TOKEN은 32자리 프로젝트 토큰이어야 해요 (API Secret 아님).");
if (token) writeFileSync("dist/track.js", readFileSync("track.js", "utf8").replace("__MIXPANEL_TOKEN__", token));
console.log(token ? "측정 켜짐 (Mixpanel)" : "MIXPANEL_TOKEN 없음: Mixpanel 측정은 꺼진 채로 배포");
