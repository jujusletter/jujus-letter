# 일간 찾기 페이지(ilgan/index.html) 만들기. 저장소 맨 위에서: python3 scripts/build_ilgan.py
# 앱(src/app.html)의 CSS와 화면 조각(esc, ic, win, barcode, 줄바꿈 다듬기 등)을 그대로 가져와서
# src/ilgan/data.js(일간·일지 문구) + src/ilgan/view.js(화면)와 합친다. 앱 디자인을 바꾸면 이것도 다시 돌린다.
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
out_head = head + extra + '</style>\n<script src="../track.js"></script>\n<script src="../hooks.js"></script>\n' \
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
