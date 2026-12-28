// 앱인토스에 올릴 화면 파일을 toss/dist/로 모은다. 계산과 글은 카카오톡 봇과 같은 src/bot/core.js.
import { build } from "esbuild";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { ILGAN } from "../src/bot/core.js";

process.chdir(import.meta.dirname);
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/art", { recursive: true });
await build({ entryPoints: ["src/main.js"], bundle: true, minify: true, format: "esm", target: "es2020", outfile: "dist/main.js", legalComments: "none" });
cpSync("src/index.html", "dist/index.html");
for (const g of ILGAN) cpSync(`../art/gan_${g.icon}.webp`, `dist/art/gan_${g.icon}.webp`);
cpSync("../art/deco_rabbit_run.webp", "dist/art/rabbit.webp");
