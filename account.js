/* 로그인·저장·사업자 정보 조각. /ilgan/, /my/, 약관·개인정보 페이지가 같이 쓴다. 서버는 worker/api.js, 설명은 PAY.md.
   예전 GitHub Pages 주소에는 서버가 없어서 저장 버튼은 안 뜨고, 아래 링크만 새 주소로 보낸다. */
(function(){
'use strict';
var OLD=/\.github\.io$/.test(location.hostname), HOME=OLD?'https://jujus-letter.jujusletter.workers.dev/':'/';
var FLAG='jl-in', KEEP='jl-save';
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function ask(path, body){
  return fetch('/api/'+path, body===undefined?{credentials:'same-origin'}:{method:'POST',credentials:'same-origin',headers:{'content-type':'text/plain'},body:JSON.stringify(body)})
    .then(function(r){ return r.json().then(function(j){ j.status_=r.status; return j; }); }).catch(function(){ return {error:'net'}; });
}
var OFF={login:[],pay:'off',biz:{},items:[]};
var config=OLD?Promise.resolve(OFF):ask('config').then(function(c){ return c&&c.items?c:OFF; });
function flag(on){ try{ on?localStorage.setItem(FLAG,'1'):localStorage.removeItem(FLAG); }catch(e){} }
function flagged(){ try{ return localStorage.getItem(FLAG)==='1'; }catch(e){ return false; } }

/* 맨 아래: 파는 사람 정보(BIZ_INFO에 넣은 것만)와 약관 링크 */
function footer(el){
  if(!el) return;
  config.then(function(c){
    var b=c.biz||{}, l=[b.name&&esc(b.name), b.owner&&'대표 '+esc(b.owner), b.no&&'사업자등록번호 '+esc(b.no), b.report&&'통신판매업 '+esc(b.report)].filter(Boolean),
      l2=[b.addr&&esc(b.addr), b.tel&&esc(b.tel), b.mail&&'<a href="mailto:'+esc(b.mail)+'">'+esc(b.mail)+'</a>'].filter(Boolean);
    el.innerHTML='<p><a href="'+HOME+'my/#shop">편지 상품</a><a href="'+HOME+'terms.html">이용약관</a><a href="'+HOME+'terms.html#refund">환불 규정</a><a href="'+HOME+'privacy.html">개인정보 안내</a></p>'+
      (l.length?'<p>'+l.join(' · ')+'</p>':'')+(l2.length?'<p>'+l2.join(' · ')+'</p>':'');
  });
}
/* 일간 결과 아래 '저장하기'. 로그인 전이면 /my/에서 로그인하고 나서 저장된다 */
function saveRow(el, person, ic){
  if(!el||OLD) return;
  config.then(function(c){
    if(!c.login.length||!document.contains(el)) return;
    el.innerHTML='<button type="button" class="row" id="meSave" style="margin-top:12px"><span class="ic">'+ic('star_noble',40)+'</span><span class="t"><b>이 정보 저장해 두기</b><span>다음엔 생일 안 넣어도 돼요 · 카카오·네이버 로그인</span></span><span class="check">SAVE</span></button>';
    document.getElementById('meSave').addEventListener('click',function(){
      try{ sessionStorage.setItem(KEEP,JSON.stringify(person)); }catch(e){}
      location.href='/my/?save=1';
    });
  });
}
/* 첫 화면: 로그인해 둔 브라우저면 저장한 사람을 눌러서 바로 넣는다 */
function pickRow(el, use){
  if(!el||OLD||!flagged()) return;
  ask('me').then(function(m){
    if(m.member===null) flag(false);
    if(!m.people||!m.people.length||!document.contains(el)) return;
    el.innerHTML='<span class="l">저장한 사람</span><div class="me-pick">'+m.people.map(function(p,i){ return '<button type="button" data-i="'+i+'">'+esc(p.name)+'</button>'; }).join('')+'</div>';
    el.addEventListener('click',function(e){ var b=e.target.closest('[data-i]'); if(b) use(m.people[+b.dataset.i]); });
  });
}
window.JujuMe={config:config, ask:ask, esc:esc, flag:flag, footer:footer, saveRow:saveRow, pickRow:pickRow,
  taken:function(){ var p=null; try{ p=JSON.parse(sessionStorage.getItem(KEEP)); sessionStorage.removeItem(KEEP); }catch(e){} return p; }};
document.addEventListener('DOMContentLoaded',function(){ footer(document.getElementById('biz')); });
})();
