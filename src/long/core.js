/* 800원 긴 편지(12/28 영은 "800원 유료버전 내용은 길어야지", "7000자 정도").
   전역 JujuQuick.long(kind, chart, opts). 바로 편지(quick.js)를 뼈대로 두고, 첫 버전 앱 프롬프트(커밋 9612b4d의 index.html, 'steps' 항목)에 있던
   항목을 하나씩 채워 7,000자 안팎으로 쓴다. AI를 안 쓰고 만세력 계산만으로 나온다. 산 편지(/my/)에서만 쓴다.
   파일 순서: core → love → marry → money → year → self → hit → meet → whole → fun(카톡·검색 기록·영수증) → weave(카드를 400자 문단으로 엮기) (scripts/build_ilgan.py가 my/letter.js로 합친다)
   글을 고치면 node scripts/long_check.cjs */
(function (root) {
  var Q = root.JujuQuick, K = Q.kit, L = Q.longKinds = {};
  var EL = ['목', '화', '토', '금', '수'], GR = ['비겁', '식상', '재성', '관성', '인성'];
  function parts(text) { // 바로 편지를 머리(@@) · 단락(##) · 쪽지(!!)로 나눈다
    var i = text.lastIndexOf('\n!! '), tail = text.slice(i + 1), body = text.slice(0, i), a = body.split(/\n(?=## )/);
    return { head: a[0], secs: a.slice(1), tail: tail };
  }
  L.kit = {
    EL: EL, GR: GR, parts: parts,
    pick: function (p, title) { var s = p.secs.filter(function (x) { return x.indexOf('## ' + title) === 0; })[0]; return s || ''; },
    second: function (f) { return GR.slice().sort(function (a, b) { return f.groups[b] - f.groups[a] || GR.indexOf(a) - GR.indexOf(b); }).filter(function (k) { return k !== f.top; })[0]; },
    years: function (f, from, n) { return K.E.seun(f.c, from, from + n - 1).map(function (s) { return { s: s, r: K.flow(f, s.gz, s.unseong), sp: K.isSp(f, s.ganTen) || K.isSp(f, s.zhiTen), hap: K.pairIn(K.LH, s.gz[1], f.dzh), chung: K.pairIn(K.CH, s.gz[1], f.dzh) }; }); },
    /* 같은 표를 두 번째로 읽을 땐 두 번째 문장으로 넘어간다. 한 해에 같은 십성이 두 번 오기 때문 */
    turn: function () { var seen = {}; return function (table, key, id) { var k = (id || '') + key, v = table[key]; if (!Array.isArray(v)) return v; seen[k] = (seen[k] || 0) + 1; return v[(seen[k] - 1) % v.length]; }; },
    /* 맨 끝 정리. 긴 편지를 다 읽고 나서 하나만 기억하게 */
    wrap: function (list) { return K.sec('이것만 기억해', '길었지. 세 줄로 접어 줄게', K.card('세 줄 정리', list.filter(Boolean).slice(0, 3).map(function (t, i) { return (i + 1) + '. ' + t; }).join('\n'))); },
    /* 내 사주에서 어떤 묶음(관성 · 재성…)이 앉은 자리. 일주 천간은 나라서 뺀다 */
    seat: function (f, g) { var out = []; f.c.pillars.forEach(function (p) { if (!p.gz) return; if ((p.key !== 'day' && K.grp(p.ganTen) === g) || K.grp(p.zhiTen) === g) out.push(p.key); }); return out; },
    /* 배우자 자리(일지)가 원국의 다른 지지와 맺은 관계. 천간끼리의 합·충은 뺀다 */
    dayRel: function (f) { var r = f.c.relations.filter(function (x) { return /일주/.test(x.where) && x.type.indexOf('천간') < 0; }); function has(t) { return r.filter(function (x) { return x.type === t; })[0]; } return { chung: has('충'), hap: has('육합'), hyeong: has('형'), all: r }; }
  };
  Q.long = function (kind, chart, opts) {
    opts = opts || {};
    var base = Q.letter(kind, chart, opts), fn = L[kind === 'love' ? 'c5' : kind];
    if (!base || !fn) return base;
    var f = K.facts(chart, opts), text = fn(f, parts(base), opts);
    return L.weave && !opts.cards ? L.weave(kind, text, f) : text;
  };
})(typeof window !== 'undefined' ? window : this);
