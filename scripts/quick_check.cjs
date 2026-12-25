/* 바로 편지(src/quick.js) 검사와 신살 희귀도 세기.
   node scripts/quick_check.cjs          무작위 생일 300명 × 모든 편지 종류와 질문 답장 17개를 써 보고 오류·빈 글자를 찾는다
   node scripts/quick_check.cjs hits     뜨끔 포인트 규칙별 비율(HIT_PCT)과 편지 맨 위 묶음이 사람마다 얼마나 다른지 센다
   node scripts/quick_check.cjs stats    무작위 생일 40,000개로 신살 비율을 센다(몇 분 걸림). quick.js의 STAR_PCT·CHARM_PCT 숫자가 여기서 나왔다 */
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = path.join(__dirname, '..', 'src');
const ctx = { console, Intl, Date, Math, JSON }; ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
['lunar.min.js', 'engine.js', 'quick.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(SRC, f), 'utf8'), ctx));
const E = ctx.SajuEngine, Q = ctx.JujuQuick;
function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function people(n, seed, noTime) { const r = rnd(seed), out = []; for (let i = 0; i < n; i++) out.push({ id: 'p' + i, name: '주주', gender: r() < 0.75 ? 'F' : 'M', calendar: 'solar', y: 1980 + Math.floor(r() * 31), m: 1 + Math.floor(r() * 12), d: 1 + Math.floor(r() * 28), h: noTime && r() < 0.15 ? null : Math.floor(r() * 24), mi: Math.floor(r() * 60), opts: { localCorrection: true, yajasi: false } }); return out; }

if (process.argv[2] === 'stats') {
  const cnt = {}, charm = [0, 0, 0, 0]; let n = 0;
  for (const p of people(40000, 11, false)) { let c; try { c = E.compute(p); } catch (e) { continue; } n++; const names = new Set(c.stars.map(s => s.name)); names.forEach(x => cnt[x] = (cnt[x] || 0) + 1); charm[['도화살', '홍염살', '화개살'].filter(x => names.has(x)).length]++; }
  console.log('사주', n, '개'); Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).forEach(k => console.log(k, (cnt[k] / n * 100).toFixed(1) + '%'));
  console.log('매력살(도화·홍염·화개) 0/1/2/3개', charm.map(x => (x / n * 100).toFixed(1) + '%').join(' / '));
} else if (process.argv[2] === 'hits') {
  // 뜨끔 포인트 규칙마다 몇 %가 걸리는지(HIT_PCT), 한 사람에게 몇 개가 나오는지, 맨 위 묶음이 얼마나 겹치는지
  const KS = ['c1', 'c5', 'c4', 'c3', 'c8'], cnt = {}, sets = {}, per = []; let n = 0; KS.forEach(k => sets[k] = new Map());
  for (const p of people(20000, 11, false)) { let c; try { c = E.compute(p); } catch (e) { continue; } n++;
    const r = Q.hits(c, KS); per.push(r.all.length); new Set(r.all.map(h => h.h)).forEach(k => cnt[k] = (cnt[k] || 0) + 1);
    for (const k of KS) { const key = r[k].map(h => h.t).join('|'); sets[k].set(key, (sets[k].get(key) || 0) + 1); } }
  per.sort((a, b) => a - b);
  console.log('사주', n, '개 · 한 사람에게 걸리는 규칙 수: 최소', per[0], '중간', per[n >> 1], '최대', per[n - 1]);
  for (const k in sets) { const v = [...sets[k].values()]; console.log(k, '맨 위 묶음 종류', v.length, '· 같은 묶음을 받는 사람이 제일 많은 경우', (Math.max(...v) / n * 100).toFixed(2) + '%', '· 나만 받은 묶음', (v.filter(x => x === 1).length / n * 100).toFixed(1) + '%'); }
  console.log('HIT_PCT = ' + JSON.stringify(Object.fromEntries(Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).map(k => [k, +(cnt[k] / n * 100).toFixed(1)]))));
} else {
  const N = +process.argv[2] || 300, now = new Date(), P = people(N, 3, true), C = P.map(p => E.compute(p)); let bad = 0, cnt = 0; const len = {};
  // 앱이 넘겨주는 표(개운 처방, 무드, 질문 목록)는 src/app.html에서 그대로 읽어 온다
  const app = fs.readFileSync(path.join(SRC, 'app.html'), 'utf8');
  const grab = name => { const i = app.indexOf('var ' + name + '='); let j = i, d = 0, on = false; for (; j < app.length; j++) { const ch = app[j]; if (ch === '{' || ch === '[') { d++; on = true; } if (ch === '}' || ch === ']') { d--; if (on && d === 0) { j++; break; } } } return vm.runInNewContext('(' + app.slice(app.indexOf('=', i) + 1, j) + ')'); };
  const GAEUN = grab('GAEUN'), EXCESS_TIP = grab('EXCESS_TIP'), MOOD_EL = grab('MOOD_EL'), TOPICS = grab('TOPICS');
  const ASKS = []; TOPICS.forEach(T => (T.qs || []).forEach((q, n) => ASKS.push(T.k + n)));
  const NOTIME = P.map(p => E.compute(Object.assign({}, p, { h: null })));
  for (let i = 0; i < N; i++) for (const k of Q.kinds.concat(ASKS.map(a => 'q:' + a))) {
    const o = { now, tone: i % 2 ? 'fact' : 'soft', status: ['', 'solo', 'some', 'dating', 'after'][i % 5], job: ['', 'study', 'seek', 'work', 'free'][i % 5] };
    if (k === 'today' && i % 4) o.mood = { energy: ['hi', 'low', 'empty'][i % 3], focusKo: ['연애', '일 · 공부', '돈', '내 마음'][i % 4] };
    if (k === 'luck') { const g = E.gaeun(C[i]); o.gaeun = GAEUN[g.main]; o.excessTip = g.excess ? EXCESS_TIP[g.excess] : null; }
    if (k === 'squad') o.members = [0, 1, 2, 3, 4].slice(0, 2 + i % 4).map(j => ({ name: '친구' + j, c: C[(i + j) % N] }));
    if (k === 'muse') { const mc = NOTIME[(i + 7) % N]; o.other = mc; o.otherName = '뮤즈'; o.moods = MOOD_EL; o.weekly = !!(i % 2); o.want = ['목', '화', '토', '금', '수'].filter(e => mc.elements[e] >= 2 && C[i].elements[e] <= 1); }
    if (k === 'match' || (k === 'reunion' && i % 2)) o.other = C[(i + 1) % N];
    if (k === 'reunion') o.rel = { who: ['내가', '상대가', '서로', '흐지부지'][i % 4], status: ['완전 끊김', '가끔 연락', '차단', '친구처럼', '내가 기다리는 중'][i % 5], broke: i % 3 ? '2026.09.30' : '' };
    let t; try { t = k.slice(0, 2) === 'q:' ? Q.answer(k.slice(2), C[i], o) : Q.letter(k, C[i], o); } catch (e) { bad++; console.log('오류', k, JSON.stringify(P[i]), e.message); continue; }
    if (!t) { bad++; console.log('빈 편지', k, JSON.stringify(P[i])); continue; }
    cnt++; len[k] = (len[k] || 0) + t.length;
    const m = t.match(/undefined|NaN|\[object|null|\*\*\*\*|\.\.|  +|,\s*\.|\(\)|: \./);
    if (m) { bad++; const ix = t.indexOf(m[0]); console.log('이상', k, JSON.stringify(m[0]), t.slice(Math.max(0, ix - 50), ix + 30).replace(/\n/g, '⏎')); }
  }
  console.log('편지', cnt, '통, 문제', bad, '건'); console.log('평균 글자 수', Object.keys(len).map(k => k + ' ' + Math.round(len[k] / N)).join(' · '));
  process.exit(bad ? 1 : 0);
}
