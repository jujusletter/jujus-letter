/* 일간 결과 아래 '후킹 질문'과 질문별 클릭률 재기 (앱과 /ilgan/이 같이 쓴다). 설명은 TRACKING.md.
   누르면(간소화 화면) 그 자리에서 한 줄 맛보기와 오픈 날짜가 펼쳐진다. 맛보기 주제는 t(quick.js taste의 topic).
   질문을 바꾸는 곳은 LIST 하나. 문구를 바꾸면 id도 새로 짓는다(같은 id로 두면 옛 문구 숫자와 섞인다).
   보내는 값: 질문 id, '봤다/눌렀다', 들어온 링크 이름표(예: instagram.story.ep03_soltal)뿐. 이름·생일·일간·기기 번호는 보내지 않는다. */
(function(){
'use strict';
var SHOW=3, DAY_KEY='jl-hooks';
var OPEN_DAY='1월 10일';
/* go = 앱 화면, sub = 편지 id, t = 누르면 보일 한 줄 맛보기 주제(quick.js taste: love·charm·reunion·money·fact·home·alone·weapon·year·luck·marry·when). 12/26 2판: 스레드에서 자주 올라오는 주제(남편복·결혼 시기·도화살·이별 뒤·2027·재물복)와 영은이 모아둔 주제로 새로 씀.
   3판(같은 날): 영은이 12/14에 모은 스레드 글 반응 숫자(jujus_sources/threads_topics_1214.md) 큰 순으로 다시 맞춤. 2판에서 뺀 id(marry_when, fated_type, charm_star, money_age, home_quiet)도 다시 쓰지 않는다.
   1판 id(ex_contact, love_pattern, money_leak, flaw_honest, year_2027, luck_first)는 다시 쓰지 않는다 */
var LIST=[
  {id:'spouse_solo', t:'when', q:'배우자복은 좋다는데 왜 아직 혼자일까?', a:'결혼운 · 배우자 자리와 인연이 들어오는 때', ic:'topic_marriage', go:'letters', sub:'c6'},
  {id:'husband_luck', t:'marry', q:'내 사주에 남편복, 진짜 있을까?', a:'결혼운 · 배우자 자리부터 확인', ic:'match_hap', go:'letters', sub:'c6'},
  {id:'luck_drain', t:'luck', q:'요즘 이유 없이 짜증 난다면, 운이 빠지는 중일까?', a:'개운법 · 이번 주에 할 것', ic:'home_luck', go:'luck'},
  {id:'alone_star', t:'alone', q:'약속 취소되면 속으로 신나는 나, 사주 때문일까?', a:'내 사주 원국 · 타고난 별 찾기', ic:'star_noble', go:'letters', sub:'c1'},
  {id:'mom_weapon', t:'weapon', q:'내 사주에 엄마가 몰래 넣어둔 무기는?', a:'내 사주 원국 · 물려받은 강점', ic:'topic_me', go:'letters', sub:'c1'},
  {id:'charm_two', t:'charm', q:'도화살일까 홍염살일까, 내 사주의 매력 별은?', a:'연애운 · 내 매력 별 찾기', ic:'score_heart', go:'letters', sub:'c5'},
  {id:'avoid_man', t:'love', q:'내 일간이 유독 약해지는 남자는?', a:'연애운 · 끌리는 사람과 반복되는 패턴', ic:'topic_love', go:'letters', sub:'c5'},
  {id:'ex_only_me', t:'reunion', q:'왜 나만 못 잊고 걔는 멀쩡할까?', a:'재회운 · 연락이 오가기 쉬운 달', ic:'topic_reunion', go:'reunion'},
  {id:'turn_2027', t:'year', q:'안 풀리던 일, 2027년엔 풀리는 사주일까?', a:'신년 편지 · 월별 흐름', ic:'menu_newyear', go:'letters', sub:'s_new2027'}
];
var API=(/\.github\.io$/.test(location.hostname)?'https://jujus-letter.jujusletter.workers.dev':'')+'/hook';
var picks=null, place='app', timers={};

function find(id){ return LIST.filter(function(x){ return x.id===id; })[0]||null; }
/* 순서 때문에 유리해지지 않게 방문마다 섞어서 세 개만 보여 준다 */
function pick(){
  if(picks) return picks;
  var l=LIST.slice(); for(var i=l.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)), t=l[i]; l[i]=l[j]; l[j]=t; }
  return picks=l.slice(0,SHOW);
}
/* 한국 날짜로 하루에 한 번만: 같은 브라우저가 여러 번 보고 눌러도 한 사람으로 센다 */
function once(key){
  var d=new Date(Date.now()+9*3600e3).toISOString().slice(0,10), s=null;
  try{ s=JSON.parse(localStorage.getItem(DAY_KEY)); }catch(e){}
  if(!s||s.d!==d||!s.k) s={d:d,k:{}};
  if(s.k[key]) return false;
  s.k[key]=1; try{ localStorage.setItem(DAY_KEY,JSON.stringify(s)); }catch(e){}
  return true;
}
function quiet(){ return (window.JL&&JL.isOff())||document.documentElement.classList.contains('cap'); }
function send(body){
  var src=''; try{ src=(window.JL&&JL.src&&JL.src())||''; }catch(e){} if(src) body.src=src;
  try{ fetch(API,{method:'POST',keepalive:true,credentials:'omit',headers:{'content-type':'text/plain'},body:JSON.stringify(body)}).catch(function(){}); }catch(e){}
}
function pos(id){ return pick().map(function(x){ return x.id; }).indexOf(id)+1; }
function seen(id){
  if(quiet()||!once('s:'+id)) return;
  send({seen:[id]}); if(window.JL) JL.track('hook_shown',{question:id,position:pos(id),place:place});
}
function clicked(id){
  if(quiet()) return; seen(id); if(!once('c:'+id)) return;
  send({clicked:[id]}); if(window.JL) JL.track('hook_clicked',{question:id,position:pos(id),place:place});
}
/* 화면에 반 넘게 0.5초 보여야 '봤다' */
function watch(){
  var els=document.querySelectorAll('[data-hook]'); if(!els.length) return;
  if(!window.IntersectionObserver){ els.forEach(function(el){ seen(el.dataset.hook); }); return; }
  var io=new IntersectionObserver(function(es){ es.forEach(function(e){
    var id=e.target.dataset.hook; clearTimeout(timers[id]);
    if(e.isIntersecting) timers[id]=setTimeout(function(){ if(document.contains(e.target)){ seen(id); io.unobserve(e.target); } },500);
  }); },{threshold:.6});
  els.forEach(function(el){ io.observe(el); });
}
/* 누른 질문 바로 아래에 맛보기 펼치기. 다시 누르면 접힌다 */
var tasteOf=null;
function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;'); }
function openTaste(btn){
  var box=btn.nextElementSibling, on=btn.getAttribute('aria-expanded')==='true';
  btn.setAttribute('aria-expanded',String(!on)); box.hidden=on; if(on||box.innerHTML) return;
  var r=tasteOf(find(btn.dataset.hook).t||'love');
  /* 첫 문장 = 요약 한 줄(분홍 띠), 나머지 = 설명 (글 짜임새는 CLAUDE.md '글 짜임새') */
  var m=/^([\s\S]*?[^0-9\s][.!?…~](?:\*\*)?)\s+([\s\S]+)$/.exec(r.t), s1=m?m[1]:r.t, s2=m?m[2]:'';
  box.innerHTML='<p class="hk-s"><span>'+esc(s1).replace(/\*\*/g,'')+'</span></p>'+(s2?'<p class="hk-t">'+esc(s2).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>')+'</p>':'')+'<p class="hk-y">'+esc(r.y)+'</p>'+
    '<p class="hk-o"><b>'+OPEN_DAY+' 오픈</b><span>나머지는 편지로 열려요</span></p>'+
    '<a class="hk-a" href="https://www.instagram.com/jujusletter/" target="_blank" rel="noopener">@jujusletter에서 오픈 소식 보기</a>';
}
document.addEventListener('click',function(e){ var h=e.target.closest&&e.target.closest('[data-hook]'); if(!h) return; clicked(h.dataset.hook); if(tasteOf) openTaste(h); },true);

window.JujuHooks={
  list:LIST, find:find,
  /* o.place = 'ilgan' | 'app', o.ic = 아이콘 함수, o.href(id) = 링크로 만들 때 주소. 없으면 앱 안에서 이동하는 버튼.
     o.taste(주제) = {t,y}를 주면 이동하지 않고 그 자리에 맛보기를 펼친다 */
  html:function(o){
    place=o.place; tasteOf=o.taste||null; setTimeout(watch,0);
    return '<div class="sec-h"><h2>Question</h2><span class="sel">혹시 이거 궁금했어?</span></div>'+pick().map(function(x){
      var tag=o.href&&!tasteOf?'a':'button', at=tasteOf?'type="button" aria-expanded="false"':o.href?'href="'+o.href(x.id)+'" style="text-decoration:none;color:inherit"':'data-go="'+x.go+'"'+(x.sub?' data-sub="'+x.sub+'"':'');
      return '<'+tag+' class="row" data-hook="'+x.id+'" '+at+'><span class="ic">'+o.ic(x.ic,40)+'</span><span class="t"><b>'+x.q+'</b><span>'+x.a+'</span></span><span class="check">GO</span></'+tag+'>'+(tasteOf?'<div class="hk" hidden></div>':'');
    }).join('');
  },
  /* 클릭률 앞 단계: 사이트에 온 사람(step_land), 생일을 넣어 일간이 보인 사람(step_birth, 12/28부터 일간 찾기에서만), '더 자세히 보기'까지 누른 사람(step_ilgan). 브라우저마다 하루 한 번 */
  step:function(name){ if(!quiet()&&once('p:'+name)) send({seen:['step_'+name]}); }
};
})();
