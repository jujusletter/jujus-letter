/* 주주스 레터 유입·행동 측정 (앱과 /ilgan/이 같이 쓴다). 설명은 TRACKING.md.
   원칙: 아래 목록에 적힌 이벤트와 값만 나간다. 이름·생일·질문·편지 내용은 넣을 자리가 없다.
   토큰은 배포할 때 scripts/build.mjs가 넣는다. 토큰이 없으면 아무것도 보내지 않는다. */
(function(){
'use strict';
var TOKEN='__MIXPANEL_TOKEN__', API='https://api-js.mixpanel.com/track/?ip=0';
var STORE='jl-track', OFF='jl-track-off', SESSION_MS=30*60*1000;
var SLUG=/^[a-z0-9가-힣][a-z0-9가-힣_-]{0,39}$/;
var ILGAN=['갑','을','병','정','무','기','경','신','임','계'];
var LETTERS=['life','ask','reunion','match','squad','luck','muse','weekly','today','chat','other'];
var num=function(v){ return typeof v==='number'&&isFinite(v); };
var bool=function(v){ return typeof v==='boolean'; };
var oneOf=function(list){ return function(v){ return list.indexOf(v)>=0; }; };
var LANDING=oneOf(['none','love','year','luck','squad','muse','reunion','month','today']);
var PLACE=oneOf(['app','ilgan']);
var GIFT=oneOf(['year','love','reunion','month','luck','muse']);
var HOOK=function(v){ return !!(window.JujuHooks&&JujuHooks.find(v)); };
/* 이벤트 목록 = 보낼 수 있는 전부 */
var EVENTS={
  visit:{place:PLACE,landing:LANDING,is_returning:bool,visit_day_n:num,days_since_first:num},
  start_clicked:{landing:LANDING},
  saju_created:{place:PLACE,landing:LANDING,ilgan:oneOf(ILGAN),is_first:bool},
  hook_shown:{question:HOOK,position:num,place:PLACE},   /* 일간 결과 아래 후킹 질문 (hooks.js) */
  hook_clicked:{question:HOOK,position:num,place:PLACE},
  app_opened_from_ilgan:{to:oneOf(['today','home','hook'])},
  daily_letter_opened:{ilgan:oneOf(ILGAN),streak:num},
  mood_answered:{slot:oneOf(['am','pm','night']),skipped:bool}, /* 고른 답 자체는 안 보냄 */
  card_viewed:{card:oneOf(['daily'])},
  share_clicked:{card:oneOf(['daily'])},
  letter_received:{letter:oneOf(LETTERS),ilgan:oneOf(ILGAN),mode:oneOf(['quick','ai','add'])}, /* quick = AI 없이 바로 쓴 편지, add = 바로 편지 아래 AI 덧붙임 */
  letter_failed:{letter:oneOf(LETTERS),reason:oneOf(['quota','rate_limited','network','bad_key','other'])},
  letter_finished:{letter:oneOf(LETTERS),ilgan:oneOf(ILGAN)},
  letter_rated:{letter:oneOf(LETTERS),good:bool,mode:oneOf(['quick','ai'])}, /* 편지 아래 '맞아/아쉬워' 버튼. 편지 내용은 안 보냄 */
  gift_created:{letter:GIFT},   /* 보낸 사람 이름·메시지는 안 보냄 */
  gift_opened:{letter:GIFT},
  gift_redeemed:{letter:GIFT,is_new:bool},
  price_clicked:{price:oneOf([800,1900,2900]),letter:oneOf(LETTERS)} /* 버튼 만들면 사용 */
};

function read(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
function write(k,v){ try{ if(v===null) localStorage.removeItem(k); else localStorage.setItem(k,v); return true; }catch(e){ return false; } }
function uuid(){
  if(window.crypto&&crypto.randomUUID) return crypto.randomUUID();
  var s=''; for(var i=0;i<32;i++) s+=Math.floor(Math.random()*16).toString(16); return s;
}
function slug(v){ v=String(v||'').trim().toLowerCase(); return !v?'':SLUG.test(v)?v:'invalid'; }
function kstDay(t){ return Math.floor((t+9*3600e3)/864e5); }

/* ---- 어디서 왔나: 링크 이름표 → 인앱 브라우저·이전 페이지 → direct ---- */
function detect(search, referrer, ua, host){
  var q=new URLSearchParams(search), src=slug(q.get('src'));
  if(q.get('utm_source')) return {source:slug(q.get('utm_source')),medium:slug(q.get('utm_medium'))||'none',content:slug(q.get('utm_content'))||'none',tagged:true};
  if(src==='ilgan') return null;            /* 일간 찾기에서 앱으로 넘어옴 */
  if(src==='share') return {source:'friend',medium:'share',content:'daily_card',tagged:true};
  if(src) return {source:src,medium:'none',content:'none',tagged:true};
  var h=''; try{ h=new URL(referrer).hostname; }catch(e){}
  if(h&&h===host) return null;              /* 우리 사이트 안에서 이동 */
  var known=[[/(^|\.)instagram\.com$/,'instagram'],[/(^|\.)threads\.(net|com)$/,'threads'],[/(^|\.)(youtube\.com|youtu\.be)$/,'youtube'],[/(^|\.)naver\.com$/,'naver'],[/(^|\.)google\./,'google']];
  for(var i=0;i<known.length;i++) if(known[i][0].test(h)) return {source:known[i][1],medium:'untagged',content:'none',tagged:false};
  if(/Barcelona/.test(ua)) return {source:'threads',medium:'untagged',content:'none',tagged:false};
  if(/Instagram/.test(ua)) return {source:'instagram',medium:'untagged',content:'none',tagged:false};
  return {source:h?'other_site':'direct',medium:'none',content:'none',tagged:false};
}

var st=null, place='app', landing='none', off=false, now=Date.now();
var q=new URLSearchParams(location.search);
/* 내 폰은 빼기: ?me=1 로 한 번 열면 이 브라우저는 측정에서 빠진다. ?me=0 이면 다시 켜짐 */
function saveOff(v){ write(OFF,v?'1':null); write('skipgc',v?'t':null); } /* skipgc = GoatCounter도 같이 끄는 값 */
if(q.get('me')==='1') saveOff(true); else if(q.get('me')==='0') saveOff(false);
off=read(OFF)==='1'||navigator.globalPrivacyControl===true;
/* 첫 주소(/)에서 일간 찾기로 넘어온 경우: 그 전 페이지 주소를 이어받는다 (한 번 읽고 지움) */
var ref=document.referrer; try{ var r0=sessionStorage.getItem('jl-ref'); if(r0){ ref=r0; sessionStorage.removeItem('jl-ref'); } }catch(e){}
var from=detect(location.search, ref, navigator.userAgent, location.hostname);

function send(name, props){
  if(!TOKEN||TOKEN.indexOf('__')===0) return;
  var p={token:TOKEN,ip:0,time:Date.now(),$insert_id:uuid(),$device_id:st.id,distinct_id:'$device:'+st.id};
  for(var k in props) p[k]=props[k];
  var body='data='+encodeURIComponent(JSON.stringify([{event:name,properties:p}]));
  try{ fetch(API,{method:'POST',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,headers:{'content-type':'application/x-www-form-urlencoded'},body:body}).catch(function(){}); }catch(e){}
}
function track(name, props){
  if(off||!st) return;
  var spec=EVENTS[name]; if(!spec) return;
  var out={source:st.last.source,medium:st.last.medium,content:st.last.content,first_source:st.first.source,first_medium:st.first.medium,first_content:st.first.content};
  for(var k in props||{}) if(spec[k]&&spec[k](props[k])) out[k]=props[k];
  st.seen=Date.now(); write(STORE,JSON.stringify(st));
  send(name,out);
}
/* 30분 넘게 비었거나, 날짜가 바뀌었거나, 다른 콘텐츠 링크로 들어오면 새 방문 */
function visit(arrival){
  if(off) return;
  var t=Date.now(), day=kstDay(t), isNew=false;
  /* 저장이 막힌 브라우저에서는 메모리에 든 값으로 이번 방문만 이어 센다 */
  var raw=read(STORE); if(raw){ try{ st=JSON.parse(raw); }catch(e){ st=null; } }
  if(!st||!st.id||!st.first||!st.last){
    var f=arrival||{source:'direct',medium:'none',content:'none'};
    st={id:uuid(),first:pick(f),last:pick(f),firstDay:day,lastDay:day,days:1,seen:t}; isNew=true;
  } else {
    var other=arrival&&arrival.tagged&&['source','medium','content'].some(function(k){ return arrival[k]!==st.last[k]; });
    if(t-st.seen>SESSION_MS||day!==st.lastDay||other){
      isNew=true;
      /* 이름표 없이 바로 들어온 재방문은 마지막 콘텐츠를 지우지 않는다 */
      if(arrival&&arrival.source!=='direct') st.last=pick(arrival);
    }
    if(day!==st.lastDay){ st.days++; st.lastDay=day; }
  }
  if(isNew) track('visit',{place:place,landing:landing,is_returning:day>st.firstDay,visit_day_n:st.days,days_since_first:day-st.firstDay});
}
function pick(a){ return {source:a.source,medium:a.medium,content:a.content}; }

window.JL={
  start:function(where, go){
    place=where; landing=LANDING(go)?go:'none'; visit(from);
    document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible') visit(null); });
    /* 주소를 복사해 친구에게 보내도 내 유입 이름표가 따라가지 않게 지운다 */
    window.addEventListener('load',function(){ setTimeout(function(){
      try{ var u=new URL(location.href), n=0; ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','me'].forEach(function(k){ if(u.searchParams.has(k)){ u.searchParams.delete(k); n++; } }); if(n) history.replaceState(history.state,'',u.pathname+u.search+u.hash); }catch(e){}
    },4000); });
  },
  track:track,
  /* GoatCounter의 ?src= 에 넣을 짧은 이름 (예: story.ep03_soltal) */
  tag:from&&from.tagged&&q.get('utm_source')?[from.source,from.medium,from.content].join('.'):'',
  /* 마지막으로 들어온 콘텐츠 이름표 (예: instagram.story.ep03_soltal). 이름표 없이 왔으면 instagram 같은 곳 이름만, 직접 왔으면 '' */
  src:function(){ var l=st&&st.last; return !l?'':l.content!=='none'?[l.source,l.medium,l.content].join('.'):(l.source==='direct'||l.source==='invalid')?'':l.source; },
  isOff:function(){ return off; },
  setOff:function(v){ off=!!v; saveOff(off); if(v){ write(STORE,null); st=null; } }
};
})();
