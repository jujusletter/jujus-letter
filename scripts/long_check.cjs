/* 800원 긴 편지(src/long/) 검사.
   node scripts/long_check.cjs [명수]        가상 생일로 다섯 통을 다 써 보고 오류·빈 글자·같은 문장 반복·분량을 본다
   node scripts/long_check.cjs show c5       가상 인물 주주(1999.5.12 10시)의 편지를 그대로 찍는다 */
const fs = require('fs'), vm = require('vm'), path = require('path'), SRC = path.join(__dirname, '..', 'src');
const ctx = { console, Intl, Date, Math, JSON }; ctx.window = ctx; vm.createContext(ctx);
const LONG = ['core', 'love', 'marry', 'money', 'year', 'self', 'hit', 'meet', 'whole', 'fun', 'weave'].map(f => 'long/' + f + '.js').filter(f => fs.existsSync(path.join(SRC, f)));
['lunar.min.js', 'engine.js', 'quick.js'].concat(LONG).forEach(f => vm.runInContext(fs.readFileSync(path.join(SRC, f), 'utf8'), ctx, { filename: f }));
const E = ctx.SajuEngine, Q = ctx.JujuQuick, KINDS = ['c5', 'c6', 'new', 'money', 'c1'].filter(k => Q.longKinds[k]), now = new Date('2026-12-31T12:00:00+09:00');
/* 읽는 글자 수: 표시 기호와 '근거' 줄 이름은 빼고 센다 */
const plain = t => t.replace(/^~~[^|]*\||^~. /gm, '').replace(/^\|[-| ]+\|$/gm, '').replace(/^(@@|##+|>|!!) ?/gm, '').replace(/\*\*|\|/g, '').replace(/\n+/g, '\n');
if (process.argv[2] === 'show') { console.log(Q.long(process.argv[3], E.compute({ name: '주주', gender: process.argv[4] || 'F', calendar: 'solar', y: 1999, m: 5, d: 12, h: 10, mi: 0, opts: { localCorrection: true, yajasi: false } }), { now })); process.exit(); }
const N = +process.argv[2] || 300; let s = 7, bad = 0; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, len = {}, seen = {}, para = [], slang = {};
for (let i = 0; i < N; i++) {
  const p = { name: '주주', gender: r() < 0.7 ? 'F' : 'M', calendar: 'solar', y: 1980 + Math.floor(r() * 31), m: 1 + Math.floor(r() * 12), d: 1 + Math.floor(r() * 28), h: r() < 0.15 ? null : Math.floor(r() * 24), mi: 0, opts: { localCorrection: true, yajasi: false } }, c = E.compute(p);
  for (const k of KINDS) {
    let t; try { t = Q.long(k, c, { now }); } catch (e) { bad++; console.log('오류', k, JSON.stringify(p), e.stack.split('\n').slice(0, 3).join(' ')); continue; }
    (len[k] = len[k] || []).push(plain(t).length);
    if (Q.longKinds.left.length) { bad++; const id = k + '|안 쓴 카드 ' + Q.longKinds.left.join(', '); seen[id] = (seen[id] || 0) + 1; }
    // 문단 하나 = 400자쯤(영은 12/28)
    t.split('\n').filter(l => !/^(#|~|@@|>|!!|\||근거:|\d\. |길었지)/.test(l)).forEach(l => { const n = plain(l).length; para.push(n); if (n < 240 || n > 580) { bad++; const id = k + '|문단 길이 ' + (n < 240 ? '짧음' : '긺') + ' ' + l.slice(0, 18); seen[id] = (seen[id] || 0) + 1; } });
    const m = t.match(/undefined|NaN|\[object|null|\*\*\*\*|\.\.|  +|,\s*\.|\(\)|: \.|\n\n|· *$/m); if (m) { bad++; const ix = t.indexOf(m[0]); console.log('이상', k, JSON.stringify(m[0]), t.slice(Math.max(0, ix - 60), ix + 40).replace(/\n/g, '⏎')); }
    // 말투 규칙: 요즘 말은 한 문단에 둘까지, 리액션(<<)은 한 통에 셋까지, 밤티는 한 통에 하나 이상
    const SL = /밤티|영크크|늙크크|ㄹㅇ|ㅈㅉ|찐|감다살|감다뒤|폼이? 미|킹받|갓생|국룰|오히려 좋아|알잘딱깔센|사바사|도파민|레전드/g, tone = x => { bad++; seen[k + '|' + x] = (seen[k + '|' + x] || 0) + 1; };
    t.split('\n').filter(l => !/^(#|~|@@|>|!!|\||근거:)/.test(l)).forEach(l => { const n = (l.match(SL) || []).length; slang[n] = (slang[n] || 0) + 1; if (n > 3) tone('요즘 말 ' + n + '개 ' + l.slice(0, 18)); });
    if ((t.match(/<</g) || []).length > 3) tone('리액션이 셋 넘음'); if (!/밤티/.test(t)) tone('밤티 없음');
    // 한 편지 안에서 열두 자 넘는 같은 문장이 두 번 나오면 안 된다
    const cnt = {}; t.split('\n').filter(l => !/^(근거|@@|\|)/.test(l)).join('\n').split(/(?<=[.?!])\s+|\n/).forEach(x => { x = x.replace(/\*\*/g, '').trim(); if (x.length >= 12) cnt[x] = (cnt[x] || 0) + 1; });
    Object.keys(cnt).filter(x => cnt[x] > 1).forEach(x => { bad++; const id = k + '|' + x; seen[id] = (seen[id] || 0) + 1; });
  }
}
Object.keys(seen).sort((a, b) => seen[b] - seen[a]).slice(0, 25).forEach(x => console.log('반복', seen[x], x));
for (const k in len) { const a = len[k].sort((x, y) => x - y); console.log(k, '글자 수 최소', a[0], '중간', a[a.length >> 1], '최대', a[a.length - 1]); }
para.sort((x, y) => x - y); const at = q => para[Math.floor((para.length - 1) * q)]; console.log('문단 글자 수 최소', at(0), '10%', at(.1), '중간', at(.5), '90%', at(.9), '최대', at(1));
console.log('문단마다 요즘 말 개수', JSON.stringify(slang)); console.log('문제', bad, '건'); process.exit(bad ? 1 : 0);
