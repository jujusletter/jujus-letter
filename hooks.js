/* 일간 결과 아래 '후킹 질문'과 질문별 클릭률 재기 (앱과 /ilgan/이 같이 쓴다). 설명은 TRACKING.md.
   질문을 바꾸는 곳은 LIST 하나. 문구를 바꾸면 id도 새로 짓는다(같은 id로 두면 옛 문구 숫자와 섞인다).
   보내는 값: 질문 id와 '봤다/눌렀다'뿐. 이름·생일·일간·기기 번호는 보내지 않는다. */
(function(){
'use strict';
var SHOW=3, DAY_KEY='jl-hooks';
/* go = 앱 화면, sub = 편지 id */
var LIST=[
  {id:'ex_contact', q:'걔한테서 다시 연락이 올까?', a:'재회운 · 연락이 오가기 쉬운 달', ic:'topic_reunion', go:'reunion'},
  {id:'love_pattern', q:'나는 왜 맨날 비슷한 사람한테 끌릴까?', a:'연애운 · 반복되는 패턴', ic:'topic_love', go:'letters', sub:'c5'},
  {id:'money_leak', q:'버는데 왜 통장은 늘 비어 있을까?', a:'돈 버는 시기 · 나한테 맞는 돈 습관', ic:'topic_money', go:'letters', sub:'s_money'},
  {id:'flaw_honest', q:'친구들이 차마 말 못 한 내 단점, 들어볼래?', a:'팩폭 한 장 · 좋은 말 빼고', ic:'topic_me', go:'letters', sub:'s_fact'},
  {id:'year_2027', q:'2027년에 나한테 제일 크게 바뀌는 건?', a:'신년 편지 · 월별 흐름', ic:'menu_newyear', go:'letters', sub:'s_new2027'},
  {id:'luck_first', q:'요즘 되는 일이 없다면 뭐부터 바꿔야 할까?', a:'개운법 · 이번 주에 할 것', ic:'home_luck', go:'luck'}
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
document.addEventListener('click',function(e){ var h=e.target.closest&&e.target.closest('[data-hook]'); if(h) clicked(h.dataset.hook); },true);

window.JujuHooks={
  list:LIST, find:find,
  /* o.place = 'ilgan' | 'app', o.ic = 아이콘 함수, o.href(id) = 링크로 만들 때 주소. 없으면 앱 안에서 이동하는 버튼 */
  html:function(o){
    place=o.place; setTimeout(watch,0);
    return '<div class="sec-h"><h2>Question</h2><span class="sel">혹시 이거 궁금했어?</span></div>'+pick().map(function(x){
      var tag=o.href?'a':'button', at=o.href?'href="'+o.href(x.id)+'" style="text-decoration:none;color:inherit"':'data-go="'+x.go+'"'+(x.sub?' data-sub="'+x.sub+'"':'');
      return '<'+tag+' class="row" data-hook="'+x.id+'" '+at+'><span class="ic">'+o.ic(x.ic,40)+'</span><span class="t"><b>'+x.q+'</b><span>'+x.a+'</span></span><span class="check">GO</span></'+tag+'>';
    }).join('');
  },
  /* 클릭률 앞 단계: 일간 찾기를 연 사람(step_land), 일간을 확인한 사람(step_ilgan) */
  step:function(name){ if(!quiet()&&once('p:'+name)) send({seen:['step_'+name]}); }
};
})();
