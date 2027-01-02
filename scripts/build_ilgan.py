# 일간 찾기 페이지(ilgan/index.html) 만들기. 저장소 맨 위에서: python3 scripts/build_ilgan.py
# 앱(src/app.html)의 CSS와 화면 조각(esc, ic, win, barcode, 줄바꿈 다듬기 등)을 그대로 가져와서
# src/ilgan/data.js(일간·일지 문구) + src/ilgan/view.js(화면)와 합친다. 앱 디자인을 바꾸면 이것도 다시 돌린다.
# 같은 조각으로 내 보관함(my/index.html, src/my/view.js)도 만든다.
# 그림·테두리는 앱 것(../art/)을 같이 쓴다. GitHub Pages 하위 주소에서도 돌게 모든 주소는 상대 경로.
import re, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rd(p): return open(os.path.join(ROOT, p), encoding='utf-8').read()

app = rd('src/app.html')
head = app[:app.index('</style>')]
head = head.replace("<title>Juju's Letter · 주주스 레터</title>", "<title>내 일간 확인하기 · 주주스 레터</title>")
head = re.sub(r'(<meta property="og:title" content=")[^"]*', r'\1내 일간 확인하기 · 주주스 레터', head)
head = re.sub(r'(<meta property="og:description" content=")[^"]*', r'\1생일만 넣으면 무료로 바로 나오는 내 일간. 태어난 날 위 글자가 진짜 나예요.', head)
head = re.sub(r'(<meta property="og:url" content="[^"]*/)"', r'\1ilgan/"', head)
# 같은 폴더 기준 주소(art/, icon, manifest)를 한 단계 위로
head = head.replace('url(art/', 'url(../art/').replace('href="manifest.webmanifest"', 'href="../manifest.webmanifest"').replace('href="icon-', 'href="../icon-')

extra = '''
a.iconbtn{color:inherit}
.ch .k{font-size:10px}
button.ch{cursor:pointer}
#res{scroll-margin-top:12px}
.nav-in{grid-template-columns:repeat(3,1fr)}
.paper table.manse{background:none;margin:10px 0 4px;font-family:var(--body)}
.paper .manse th,.paper .manse td{border:none;background:none;text-align:center;padding:2px 0}
.paper .manse th{font-weight:500;color:#7a5866}
.fold{border-top:1px dashed #E3B4C4;margin:18px 0 0;padding:14px 2px 0}
.fold>summary{cursor:pointer;list-style:none;text-align:center;font-size:13.5px;color:#595959}
.fold>summary::-webkit-details-marker{display:none}.fold>summary:after{content:' ▾'}.fold[open]>summary:after{content:' ▴'}
.fold[open]>summary{margin-bottom:14px}
button.row{width:100%;font:inherit;text-align:left;cursor:pointer}
.row[aria-expanded=true]{margin-bottom:0;border-bottom-left-radius:0;border-bottom-right-radius:0}
.row[aria-expanded=true] .check{font-size:0}.row[aria-expanded=true] .check:after{content:'닫기';font-size:12px}
.hk{margin-bottom:12px;padding:17px 16px 15px;border:1px solid #161616;border-top:0;border-radius:0 0 var(--r) var(--r);background:#fff;animation:lvIn .28s ease-out}
.hk p{margin:0}
.hk-s{font-size:16.5px;font-weight:700;line-height:1.62}.hk-s span{padding:3px 8px 4px;background:#FFE1EB;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.hk .hk-t{margin-top:9px;font-family:var(--point);font-size:17px;line-height:1.5}
.hk-t b{font-weight:inherit;color:#AD2459;font-family:var(--title);font-synthesis-weight:none}
.hk .hk-y{margin-top:8px;font-size:12.5px;color:#6b6066}
.hk .hk-o{display:flex;align-items:center;gap:9px;margin-top:14px;padding-top:13px;border-top:1px solid #F3C9D7;font-size:13.5px;line-height:1.4}
.hk-o b{flex:none;padding:3px 9px 4px;background:#161616;color:#FFE1EB;font-weight:600}
.hk-a{display:inline-block;margin-top:9px;font-size:13px;color:#161616}
.lace-frame{border:none;background:none;padding:0}
'''
# 로그인·저장·사업자 정보 (/ilgan/과 /my/ 같이)
extra += '''
.biz{max-width:440px;margin:0 auto;padding:0 20px 34px;font-size:12px;line-height:1.7;color:#595959;text-align:center}
.biz p{margin:0 0 4px}.biz a{color:inherit;margin:0 7px;text-underline-offset:3px}
#mePick:empty{display:none}.me-pick{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
.me-pick button{font:inherit;font-size:14px;padding:6px 13px;border:1px solid #161616;border-radius:var(--r);background:#fff;color:#161616;cursor:pointer}
.me-pick button[aria-pressed=true]{background:#161616;color:#fff}
'''
my_css = '''
.app{padding-bottom:30px}.note a,.my-ok a,.win a{color:inherit;text-underline-offset:3px}.btn{cursor:pointer}
.my-ok{display:flex;gap:9px;align-items:flex-start;margin:16px 0 14px;font-size:14px;line-height:1.5}.my-ok input{flex:none;width:19px;height:19px;margin:1px 0 0;accent-color:#161616}
.my-log{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:48px;margin-top:9px;border:0;border-radius:var(--r);font:inherit;font-size:16px;font-weight:600;cursor:pointer}
.my-log svg{width:18px;height:18px}.my-log.k{background:#FEE500;color:rgba(0,0,0,.85)}.my-log.n{background:#03C75A;color:#fff}
.my-won{flex:none;font-weight:600;font-size:15px}
.my-a{font:inherit;letter-spacing:inherit;padding:4px 0;border:0;background:none;color:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.my-end{margin:26px 0 20px;text-align:center;font-size:13px;color:#595959}
.my-ord{border:1.5px solid #161616;border-radius:var(--r);background:#fff;padding:14px;margin-bottom:10px}.my-ord.now{background:#FFE1EB}
.my-ord-t{display:flex;align-items:center;gap:12px;margin-bottom:12px}.my-ord-t .t{flex:1;min-width:0}.my-ord-t .t b{display:block;font-family:var(--title);font-weight:400;font-size:18px}.my-ord-t .t span{font-size:13px;color:#595959}
.my-ord .note{margin:9px 0 0}
.my-toc{margin:0 0 22px;padding:14px 0;border-top:1.5px solid #161616;border-bottom:1.5px solid #161616}.my-toc b{display:block;margin-bottom:6px;font-family:var(--title);font-weight:700;font-size:18px}.my-toc ol{margin:0;padding:0;list-style:none}
.my-toc a{display:flex;gap:10px;padding:6px 0;font-size:15px;line-height:1.4;color:inherit;text-decoration:none}.my-toc a span{flex:none;width:22px;color:#595959}.paper .tg{scroll-margin-top:12px}
.flow{font-size:14.5px;line-height:1.72}.flow .tg-b>p{margin:0 0 15px}.flow .tg-b>p:not(.why){font-size:14.5px;line-height:1.72;text-align:left}.flow li{font-size:14.5px;line-height:1.6}
.paper.flow details.tg summary{font-size:18.5px;padding:14px 0 10px}.paper.flow details.tg summary::after{display:none}.paper.flow .tg-i{width:30px}
.paper.flow blockquote{font-size:14.5px;line-height:1.55}.flow .tg-b>.why{font-size:12px;line-height:1.5}.flow .tldr-l,.flow .tldr-sc{font-size:14px}.flow .memo{font-size:14.5px}
.fx{margin:4px 0 20px;border:1px solid #161616;border-radius:3px;background:#fff;padding:0 14px 14px;font-size:14px;line-height:1.45;letter-spacing:-.045em}.fx-h{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin:0 -14px 12px;padding:8px 14px;background:#161616;color:#fff}.fx-h b{font-size:13.5px}.fx-h small{font-size:12px;color:#FFD6E8;text-align:right}
.fx-1,.fx-2,.fx-0{display:flex;margin-top:6px}.fx-1{justify-content:flex-end}.fx-1 span,.fx-2 span{max-width:78%;padding:7px 11px;border-radius:3px;background:#FFE1EB}.fx-2 span{background:#F1F1F1}.fx-0{justify-content:center;margin:11px 0 5px}.fx-0 span{font-size:12.5px;color:#595959}
.fx-q{padding:9px 0;border-bottom:1px solid #E6E6E6}.fx-q:last-child{border:0;padding-bottom:0;font-weight:700}
.fx-r{display:flex;justify-content:space-between;gap:14px;padding:6px 0}.fx-r b{text-align:right;flex:none;max-width:55%}.fx-sum{border-top:1px dashed #161616;margin-top:7px;padding-top:11px;font-weight:700}.fx-sum b{color:#AD2459;max-width:78%}
.flow .jm{font-weight:inherit}.flow .kp{white-space:nowrap;font-weight:700;color:#AD2459}
.flow .mrow-k{font-size:19px}.flow .mrow-t b{font-size:15.5px}.flow .mrow-l p{font-size:14px!important}.paper.flow table{font-size:13.5px}
.flow .my-toc a{font-size:14px;padding:5px 0}.flow .my-toc b{font-size:16px}
.my-pay{display:flex;justify-content:space-between;gap:12px;font-family:var(--title);font-size:21px}.my-pay b{font-weight:400}
.my-f{display:grid;gap:18px;margin:0;padding:0;background:none;border:0}.my-f .btn.ink{margin:0}
.my-x{display:block;width:100%;margin-top:10px;padding:10px;border:0;background:none;font:inherit;font-size:14px;color:#595959;cursor:pointer}
.l{font-size:14px}
'''
out_head = head + extra + '</style>\n<script src="../track.js"></script>\n<script src="../hooks.js"></script>\n<script src="../account.js"></script>\n' \
    '<script data-goatcounter="https://jujusletter.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>\n</head>\n'

# 앱 스크립트에서 화면 조각 가져오기
lines = app.split('\n')
def grab(start, end=None):
    i = next(k for k, l in enumerate(lines) if l.startswith(start))
    if end is None: return lines[i]
    j = next(k for k in range(i, len(lines)) if lines[k].startswith(end))
    return '\n'.join(lines[i:j + 1])
def grab_block(start_pat, end_pat):
    i = app.index(start_pat); j = app.index(end_pat, i)
    return app[i:j]
parts = [
    grab('function esc('), grab('function pad('), grab('function toast('), grab('var DAYS='), grab('var MONTHS='),
    grab('function pearls('), grab('function lace('),
    grab('function ic(').replace('src="art/', 'src="\'+ART+\''),
    grab('function win(', '}'),
    grab('var CHARS=').replace("'art/ch/'", "ART+'ch/'"), grab('var pickC='), grab('function charById('),
    grab('function firstHTML('), grab('function pickFirst('), grab('function ilganLive('), grab('function ilganHero('),
    grab('function tight('),
    grab_block('/* 줄바꿈 다듬기', 'var STORE_KEY'),
]
assert "'+ART+'" in parts[7] and any("ART+'ch/'" in x for x in parts)

data = rd('src/ilgan/data.js')
view = rd('src/ilgan/view.js')
track_head = r"""var APP_URL='../?src=ilgan', TODAY_URL='../?go=today&src=ilgan', ART='../art/';
var SRC=((window.JL&&JL.tag)||new URLSearchParams(location.search).get('src')||'').toLowerCase(), evQ=[];
function jl(name, props){ if(window.JL) JL.track(name, props); }
var made=0;
function track(ev){ evQ.push('ev/ilgan/'+ev+(SRC?'?src='+SRC:'')); flushEv(); }
function flushEv(){ if(!(window.goatcounter&&window.goatcounter.count)) return; while(evQ.length){ var p=evQ.shift(); try{ window.goatcounter.count({path:p,title:p,event:true}); }catch(e){} } }
window.addEventListener('load',function(){ setTimeout(flushEv,800); setTimeout(flushEv,3000); });
/* 콘텐츠 링크에 붙은 주제(?go=love 등)는 화면은 같아도 방문 기록에 남긴다 */
var GO=(new URLSearchParams(location.search).get('go')||'').toLowerCase();
track('land'); if(window.JL) JL.start('ilgan',GO); if(window.JujuHooks) JujuHooks.step('land');
var $app=document.getElementById('app');
"""
body = '''<body>
<div class="app" id="app"></div>
<footer class="biz" id="biz"></footer>
<nav class="nav" aria-label="메뉴"><div class="nav-in" id="nav"></div></nav>
<div class="toast" id="toast" role="status"></div>
<script src="lunar.min.js"></script>
<script src="saju.js"></script>
<script>
''' + data + '''
</script>
<script>
(function(){
'use strict';
''' + track_head + '\n'.join(parts) + '\n' + view + '''
})();
</script>
</body>
</html>
'''
out = out_head + body
# 질문 맛보기에 쓰는 계산 엔진과 글 틀. 앱과 같은 파일을 그대로 묶는다
open(os.path.join(ROOT, 'ilgan/saju.js'), 'w', encoding='utf-8').write(rd('src/engine.js') + '\n' + rd('src/quick.js'))
open(os.path.join(ROOT, 'ilgan/index.html'), 'w', encoding='utf-8').write(out)
print('ilgan/index.html', len(out))

# ── 내 보관함 /my/ ──
my_head = re.sub(r'<title>[^<]*</title>', '<title>내 보관함 · 주주스 레터</title><meta name="robots" content="noindex">', head)
my_head = re.sub(r'(<meta property="og:title" content=")[^"]*', r'\1내 보관함 · 주주스 레터', my_head)
# 간소화 스위치(앱 숨김)는 이 페이지와 상관없다: 여기서 일간 찾기로 튕기지 않게 뺀다
i = my_head.index('<script>\n/* 간소화 스위치'); j = my_head.index('</script>', i) + 9
my_head = my_head[:i] + my_head[j:]
my_parts = parts[:2] + [grab('function toast('), grab('function ic(').replace('src="art/', 'src="\'+ART+\''), grab('function win(', '}'),
    grab_block('/* 줄바꿈 다듬기', 'var STORE_KEY'), grab('function joinBroken(', '}'), grab('function md(', '}'),
    grab('var OBJ=', '})();'), grab('var TOPIC_IC='), grab('function topicIc('), grab('function mdTable(', '}')]
my = my_head + extra + my_css + '</style>\n<script src="../track.js"></script>\n<script src="../account.js"></script>\n</head>\n' + '''<body>
<div class="app" id="app"></div>
<footer class="biz" id="biz"></footer>
<div id="sheet"></div>
<div class="toast" id="toast" role="status"></div>
<script src="../ilgan/lunar.min.js"></script>
<script src="../ilgan/saju.js"></script>
<script src="letter.js"></script>
<script>
(function(){
'use strict';
var ART='../art/', $app=document.getElementById('app');
''' + '\n'.join(my_parts) + '\n' + rd('src/my/view.js') + '''
})();
</script>
</body>
</html>
'''
os.makedirs(os.path.join(ROOT, 'my'), exist_ok=True)
# 파는 긴 편지(7,000자 안팎)의 글 틀. core가 먼저, 나머지는 순서 상관없음
open(os.path.join(ROOT, 'my/letter.js'), 'w', encoding='utf-8').write('\n'.join(rd('src/long/%s.js' % n) for n in ('core', 'love', 'marry', 'money', 'year', 'self', 'hit', 'meet', 'whole', 'fun', 'weave')))
open(os.path.join(ROOT, 'my/index.html'), 'w', encoding='utf-8').write(my)
print('my/index.html', len(my))
