// 앱인토스 미니앱 점검 + 콘솔에 올릴 스크린샷(636x1048) 만들기: npm test. 스크린샷은 SHOTS 폴더(기본 toss/dist-shots)
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
let playwright;
try { playwright = createRequire(import.meta.url)("playwright"); } catch { playwright = createRequire("/opt/node22/lib/node_modules/")("playwright"); }
const dir = join(import.meta.dirname, "dist"), out = process.env.SHOTS || join(import.meta.dirname, "dist-shots");
mkdirSync(out, { recursive: true });
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".webp": "image/webp", ".svg": "image/svg+xml" };
const srv = createServer((q, r) => { const p = join(dir, q.url === "/" ? "index.html" : q.url.split("?")[0]); if (!existsSync(p)) return r.writeHead(404).end(); r.writeHead(200, { "content-type": TYPE[extname(p)] }).end(readFileSync(p)); }).listen(0);
const url = `http://127.0.0.1:${srv.address().port}/`, b = await playwright.chromium.launch();
const c = await b.newContext({ viewport: { width: 318, height: 524 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: "Asia/Seoul" });
const p = await c.newPage(), errs = [], out3 = [];
p.on("pageerror", (e) => errs.push(e.message)); p.on("requestfailed", (q) => { if (!q.url().endsWith(".woff2")) errs.push("실패 " + q.url()); });
// 글꼴 CDN이 막힌 곳에서는 FONT=부크크 명조 Bold 파일 경로를 주면 스크린샷에 그 글꼴을 쓴다
if (process.env.FONT) await p.route("**/BookkMyungjo-Bd.woff2", (r) => r.fulfill({ body: readFileSync(process.env.FONT), headers: { "access-control-allow-origin": "*" } }));
p.on("request", (q) => { if (!q.url().startsWith(url) && !q.url().includes("cdn.jsdelivr.net/gh/projectnoonnu")) out3.push(q.url()); });
const shot = async (n) => { await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250); await p.screenshot({ path: join(out, n + ".png") }); };
const wide = async (v) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), v + " 가로로 넘침");
await p.goto(url); await p.waitForSelector("#b"); await wide("home"); await shot("1_생일넣기");
await p.fill("#b", "19981324"); assert.match(await p.textContent("#err"), /다시 확인/); assert.ok(await p.isDisabled(".main"));
await p.fill("#b", "19980124"); await p.click(".main"); await p.waitForSelector(".wk"); await wide("today"); await shot("2_오늘점수");
await p.evaluate(() => document.querySelector(".wk").previousElementSibling.scrollIntoView()); await shot("3_이번주");
await p.reload(); await p.waitForSelector(".wk"); // 저장해 둔 생일로 바로 열린다
await p.click("[data-go=pair]"); await p.fill("#b", "19990301"); await p.click(".main"); await p.waitForSelector(".two"); await wide("result"); await shot("4_궁합");
await p.screenshot({ path: join(out, "full_궁합.png"), fullPage: true });
await p.evaluate(() => { localStorage.getItem("birth") || (() => { throw new Error("저장 안 됨"); })(); });
await p.goto(url); await p.waitForSelector(".wk"); await p.screenshot({ path: join(out, "full_오늘.png"), fullPage: true });
await p.click("[data-act=wipe]"); await p.waitForSelector("#b"); assert.equal(await p.evaluate(() => localStorage.getItem("birth")), null);
assert.deepEqual(errs, []); assert.deepEqual(out3, [], "생일을 넣은 화면에서 밖으로 나가는 요청");
await b.close(); srv.close(); console.log("앱인토스 화면 점검 통과");
