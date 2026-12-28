/* ===== 일간 찾기 화면 (주주스 레터 앱 컴포넌트 그대로). 빌드: python3 scripts/build_ilgan.py ===== */
var G='甲乙丙丁戊己庚辛壬癸', J='子丑寅卯辰巳午未申酉戌亥';
var ELK={'목':'목','화':'화','토':'토','금':'금','수':'수'};
var JEL={'子':'수','丑':'토','寅':'목','卯':'목','辰':'토','巳':'화','午':'화','未':'토','申':'금','酉':'금','戌':'토','亥':'수'};
var ICON={'甲':'gan_gap','乙':'gan_eul','丙':'gan_byeong','丁':'gan_jeong','戊':'gan_mu','己':'gan_gi','庚':'gan_gyeong','辛':'gan_sin','壬':'gan_im','癸':'gan_gye'};
var LITE=!!window.LITE;   /* 간소화 스위치는 src/app.html 머리에. 켜져 있으면 아래 메뉴와 앱으로 가는 길을 숨긴다 */
var fd={cal:'solar', late:false}, res=null, tab='find';
function jdn(y,m,d){var a=Math.floor((14-m)/12),Y=y+4800-a,M=m+12*a-3;return d+Math.floor((153*M+2)/5)+365*Y+Math.floor(Y/4)-Math.floor(Y/100)+Math.floor(Y/400)-32045;}
function idxOf(y,m,d){ return ((jdn(y,m,d)+49)%60+60)%60; }
function cell(ch, el, me, sub){ return '<div class="ch el-'+el+(me?' me':'')+'"><div class="hz">'+ch+'</div><div class="k">'+sub+'</div></div>'; }
function stars(n){ return '★'.repeat(n)+'☆'.repeat(3-n); }

function hello(){
  var d=new Date();
  return '<header class="hello"><div><h1>Hello,<span class="nm">내 일간 확인하기.</span></h1>'+
    '<div class="date">'+DAYS[d.getDay()]+', '+MONTHS[d.getMonth()]+' '+d.getDate()+' · 생일만 넣으면 무료로 바로 나와요</div></div>'+
    '<img class="hl-rab" src="'+ART+'deco_rabbit_run.webp" alt=""><img class="hl-spk" src="'+ART+'s/common_sparkle_white.webp" alt="" style="right:150px;top:20px;width:14px"><img class="hl-spk" src="'+ART+'s/common_sparkle_white.webp" alt="" style="right:52px;top:88px;width:9px">'+
    '<a class="iconbtn" href="'+APP_URL+'" data-ev="to_app" aria-label="주주스 레터 앱 열기">'+ic('head_other',26)+'</a></header>';
}
/* 첫 화면: 앱과 같은 동물 고르기(firstHTML) + 생일 */
function findForm(){
  function sb(v,l){ return '<button type="button" data-cal="'+v+'" aria-pressed="'+(fd.cal===v)+'">'+l+'</button>'; }
  return '<form class="form" id="fform" novalidate><div id="mePick"></div>'+
   '<div><label class="l" for="f_name">이름</label><input class="inp" id="f_name" placeholder="안 적어도 돼요" maxlength="12" autocomplete="off" value="'+esc(fd.name||'')+'"></div>'+
   '<div><div class="first-l"><label class="l" for="f_birth">생년월일 8자리</label><span class="seg">'+sb('solar','양력')+sb('lunar','음력')+sb('leap','윤달')+'</span></div>'+
   '<input class="inp birth" id="f_birth" inputmode="numeric" placeholder="19980124" maxlength="10" autocomplete="off" value="'+esc(fd.birth||'')+'"></div><div id="live" aria-live="polite"></div>'+
   '<label class="toggle"><span>밤 11시 30분 ~ 자정 사이에 태어났어요</span><input type="checkbox" id="f_late"'+(fd.late?' checked':'')+'></label>'+
   '<button class="btn ink" type="submit">더 자세히 보기 ♡</button>'+
   '<p class="tiny muted" style="margin:0;text-align:center">태어난 시간은 몰라도 돼요. <a href="../privacy.html" style="color:inherit">개인정보 안내</a></p></form>';
}
/* quiet = 입력 중에 미리 보여줄 때. 안내 문구를 띄우지 않는다 */
function solve(quiet){
  function toast2(m){ if(!quiet) toast(m); }
  var b=(fd.birth||'').replace(/\D/g,'');
  if(b.length!==8){ toast2('생년월일을 8자리로 적어주세요 (예: 19980124)'); return null; }
  var y=+b.slice(0,4), m=+b.slice(4,6), d=+b.slice(6,8);
  if(!(y>=1900&&y<=2100&&m>=1&&m<=12&&d>=1&&d<=31)){ toast2('날짜를 다시 확인해주세요'); return null; }
  var sy=y, sm=m, sd=d;
  if(fd.cal!=='solar'){
    try{ var s=Lunar.fromYmd(y, fd.cal==='leap'?-m:m, d).getSolar(); sy=s.getYear(); sm=s.getMonth(); sd=s.getDay(); }
    catch(e){ toast2(fd.cal==='leap'?'그해엔 그 윤달이 없어요':'음력에 없는 날짜예요'); return null; }
  } else { var t=new Date(y,m-1,d); if(t.getMonth()!==m-1){ toast2('없는 날짜예요'); return null; } }
  var i=idxOf(sy,sm,sd), prev=null;
  if(fd.late){ prev=i; i=(i+1)%60; }
  return {i:i, prev:prev, sol:[sy,sm,sd], input:[y,m,d], cal:fd.cal};
}
function live(){
  keep(); var r=solve(true); if(!r){ ilganLive(null); return; }
  if(window.JujuHooks) JujuHooks.step('birth'); /* 생일을 넣어 일간이 보인 순간. '더 자세히 보기'까지 누르면 step_ilgan */
  var g=G[r.i%10], jd=JI[J[r.i%12]], gd=GAN[g];
  ilganLive({hz:g, icon:ICON[g], name:gd.ko+', '+gd.thing, sub:gd.ko[0]+jd.ko+'일주 · '+jd.tags.join(' · '), one:'“'+esc(gd.hook)+'”'});
}
/* 누른 질문의 한 줄 맛보기 (quick.js taste). 엔진 파일을 못 불러왔으면 일주 한 줄로 대신한다 */
function tasteFor(r){
  var c=null;
  try{ c=SajuEngine.compute({name:'나',gender:'F',calendar:'solar',y:r.sol[0],m:r.sol[1],d:r.sol[2],h:r.prev!=null?23:null,mi:r.prev!=null?45:0,opts:{localCorrection:true,yajasi:false}}); }catch(e){}
  return function(topic){ try{ return JujuQuick.taste(c,topic); }catch(e){ var j=JI[J[r.i%12]]; return {t:j.line, y:'일지 '+j.ko}; } };
}
function result(r){
  var g=G[r.i%10], j=J[r.i%12], ilju=g+j, gd=GAN[g], jd=JI[j], kj=gd.ko[0]+jd.ko;
  var pv=r.prev!=null?G[r.prev%10]+J[r.prev%12]:'';
  var hero=ilganHero({char:pickC, hz:g, icon:ICON[g], who:fd.name?esc(fd.name)+'의 일간은':'나의 일간은', name:gd.ko+', '+gd.thing, sub:kj+'일주 · '+jd.tags.join(' · '), one:'“'+esc(gd.hook)+'”', more:'<p class="ig-desc">'+esc(ILJU[ilju]||'')+'</p>'});
  var hooks=window.JujuHooks?JujuHooks.html({place:'ilgan', ic:ic, taste:LITE?tasteFor(r):null, href:function(id){ return '../?q='+id+'&src=ilgan'; }}):'';
  var pill='<table class="manse"><thead><tr><th>일간</th><th>일지</th></tr></thead><tbody><tr><td>'+cell(g,gd.el,true,gd.ko)+'</td><td>'+cell(j,JEL[j],false,jd.ko+' · '+jd.ani)+'</td></tr></tbody></table>';
  var traits=gd.traits.map(function(t,k){ return '<div class="row"><span class="ic">'+ic(['badge_top','deco_cameo','deco_pearls'][k],36)+'</span><span class="t"><b>'+esc(t)+'</b><span>'+gd.ko+' 특징 '+(k+1)+'</span></span><span class="check">'+(k+1)+'/3</span></div>'; }).join('');
  var tags=jd.tags.map(function(t){ return '<div class="star-card good"><b>'+t+'</b> <span class="w">일지 '+j+'('+jd.ani+')</span><p>'+esc(TAG[t])+'</p></div>'; }).join('');
  var notes=(r.prev!=null?'<p class="note">밤 11시 반 이후 출생이라 다음 날 일주로 봤어요. 자정 기준으로 보는 만세력이면 <b>'+pv+'일주</b>예요.</p>':'')+
    (r.cal!=='solar'?'<p class="note">양력으로는 '+r.sol[0]+'년 '+r.sol[1]+'월 '+r.sol[2]+'일이에요.</p>':'');
  return '<div id="res"><div class="first"><div class="first-top res-top"><svg class="flap-h" viewBox="0 0 26 24" aria-hidden="true"><path d="M13 22C5 15.5 1.5 12 1.5 7.4 1.5 4 4 1.6 7 1.6c2.6 0 4.8 1.5 6 4 1.2-2.5 3.4-4 6-4 3 0 5.5 2.4 5.5 5.800C24.5 12 21 15.5 13 22z" fill="#fff" stroke="#161616" stroke-width=".9"/></svg><div class="logo"><span class="s">Juju\'s</span><span class="p">LET<br>TER</span></div></div></div>'+hero+hooks+'<div id="meSlot"></div>'+
    (LITE?'<details class="fold"><summary>'+gd.ko+' 일간 더 읽기</summary>':'')+
    win('result.exe', pill+notes)+
    '<div class="sec-h"><h2>Traits</h2><span class="sel">'+gd.ko+'(' +g+') = '+gd.thing+'</span></div>'+traits+
    '<div class="memo"><span class="memo-t">LOVE · 연애할 때</span>'+esc(gd.love)+'</div>'+
    '<div class="sec-h"><h2>Day</h2><span class="sel">'+ilju+' · 일지 '+jd.ani+'</span></div>'+
    '<div class="star-card"><b>'+esc(jd.line)+'</b></div>'+tags+
    '<div class="sec-h"><h2>2027</h2><span class="sel">정미년 체감 '+stars(gd.y27)+'</span></div>'+
    '<div class="paper"><p><strong>'+esc(gd.y27t)+'</strong></p><p>일지 '+j+' · '+esc(jd.y27)+'</p><p>개운템 · '+esc(gd.item)+'</p><div class="sign">Juju</div></div>'+
    (LITE?'</details>':lace())+
    '<div class="sec-h"><h2>Share</h2><span class="sel">꾹 눌러서 저장</span></div>'+
    '<div class="lace-frame"><img id="card" alt="'+gd.ko+' 일간 결과 카드" style="width:100%;display:block;border-radius:var(--r)"></div>'+
    '<div class="grid2"><a class="btn" style="text-align:center;text-decoration:none;color:inherit" href="https://www.instagram.com/jujusletter/" target="_blank" rel="noopener">@jujusletter</a><button class="btn ghost" data-act="again">친구 일간 찾기</button></div>'+
    (LITE?'</div>':'<a class="row daily" data-ev="to_today" href="'+TODAY_URL+'" style="margin-top:12px;text-decoration:none;color:inherit;background:#FFD6E8"><span class="ic">'+ic('home_letter',40)+'</span><span class="t"><b>내일도 와, 매일 편지 한 장 줄게</b><span>오늘의 편지 뽑기 · 연애·일·돈 점수 · 무료</span></span><span class="check">GO</span></a>'+'<a class="row" href="'+APP_URL+'" data-ev="to_app" style="margin-top:12px;text-decoration:none;color:inherit"><span class="ic">'+ic('nav_manse',40)+'</span><span class="t"><b>내 사주 전체 펼쳐보기</b><span>만세력 · 평생 편지 · 궁합은 주주스 레터 앱에서</span></span><span class="check">GO</span></a></div>');
}
function ganList(){
  return '<div class="sec-h"><h2>Ilgan</h2><span class="sel">10가지 일간</span></div>'+
   win('ilgan_list.exe','<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px">'+G.split('').map(function(g){ var x=GAN[g]; return '<button class="ch el-'+x.el+'" data-act="peek" data-g="'+g+'" style="font:inherit;width:100%"><div class="hz">'+g+'</div><div class="k">'+x.ko+'</div></button>'; }).join('')+'</div>'+
   '<p class="note" id="peek">글자를 누르면 그 일간 한 줄이 나와요.</p>');
}
function howTo(){
  return '<div class="sec-h"><h2>How</h2><span class="sel">일간이 뭐예요?</span></div>'+
   '<div class="paper"><p>사주는 <strong>태어난 해·달·날·시</strong> 네 기둥이에요. 그중 <strong>태어난 날의 윗글자</strong>가 일간, 나 자신을 뜻해요.</p>'+
   '<table class="manse"><thead><tr><th>시</th><th>일</th><th>월</th><th>년</th></tr></thead><tbody><tr><td>'+cell('?','금',false,'시간')+'</td><td>'+cell('甲','목',true,'일간 = 나')+'</td><td>'+cell('庚','금',false,'월')+'</td><td>'+cell('辛','금',false,'년')+'</td></tr></tbody></table>'+
   '<p style="margin-top:8px">일간 + 아래 글자(일지)를 합쳐 <strong>일주</strong>라고 불러요. 60가지가 있어요.</p></div>';
}
function render(){
  var body;
  if(tab==='list') body=hello()+ganList()+howTo();
  else body=res?result(res):firstHTML('내 일간 확인하기','생일 8자리만 넣으면 바로 나와요', findForm())+(LITE?'<details class="fold"><summary>일간이 뭐예요?</summary>'+howTo()+'</details><div class="first-end" aria-hidden="true"></div>':howTo());
  $app.innerHTML=body;
  /* 첫 화면에서는 아래 메뉴를 숨겨 고르기와 생일 칸만 보이게 */
  document.querySelector('.nav').style.display=LITE||(tab==='find'&&!res)?'none':'';
  if(!LITE) document.getElementById('nav').innerHTML=[['find','nav_home','Find'],['list','nav_manse','Ilgan']].map(function(n){ return '<a href="#'+n[0]+'" data-tab="'+n[0]+'"'+(tab===n[0]?' aria-current="page"':'')+'>'+ic(n[1],27,'nv')+n[2]+'</a>'; }).join('')+
    '<a href="'+APP_URL+'" data-ev="to_app">'+ic('nav_letter',27,'nv')+'App</a>';
  if(res&&tab==='find') drawCard(res);
  if(!window.JujuMe) return;
  if(res) JujuMe.saveRow(document.getElementById('meSlot'), {name:fd.name||'', birth:fd.birth.replace(/\D/g,''), cal:fd.cal, late:!!fd.late, char:pickC}, ic);
  else JujuMe.pickRow(document.getElementById('mePick'), function(p){ fd.name=p.name; fd.birth=p.birth; fd.cal=p.cal; fd.late=!!p.late||(p.time||'')>='23:30'; if(p.char) pickC=p.char; render(); live(); });
}
/* 앱으로 넘어갈 때 방금 넣은 생일을 이 탭에만 잠깐 맡겨 둔다. 앱이 읽고 바로 지운다 (주소에는 안 넣음) */
function handBirth(){ if(!res) return; try{ sessionStorage.setItem('jl-birth',JSON.stringify({b:res.input.map(function(n){ return String(n).padStart(2,'0'); }).join(''), cal:res.cal, late:res.prev!=null})); }catch(e){} }
document.addEventListener('click',function(e){
  if(!LITE&&e.target.closest('[data-ev],[data-hook]')) handBirth();
  if(!LITE&&e.target.closest('[data-hook]')) jl('app_opened_from_ilgan',{to:'hook'});
  var ev=e.target.closest('[data-ev]'); if(ev){ track(ev.dataset.ev); jl('app_opened_from_ilgan',{to:ev.dataset.ev==='to_today'?'today':'home'}); }
  var fc=e.target.closest('[data-first]'); if(fc){ pickFirst(fc.dataset.first); return; }
  var t=e.target.closest('[data-cal],[data-act],[data-tab]'); if(!t) return;
  if(t.dataset.tab){ e.preventDefault(); tab=t.dataset.tab; render(); window.scrollTo(0,0); return; }
  if(t.dataset.cal){ fd.cal=t.dataset.cal; t.parentNode.querySelectorAll('[data-cal]').forEach(function(x){ x.setAttribute('aria-pressed',String(x===t)); }); live(); return; }
  var a=t.dataset.act;
  if(a==='again'){ fd.birth=''; fd.name=''; res=null; fd.late=false; render(); window.scrollTo(0,0); }
  if(a==='peek'){ var x=GAN[t.dataset.g]; document.getElementById('peek').innerHTML='<b>'+x.ko+' · '+x.thing+'</b><br>'+esc(x.hook); }
});
function keep(){ var n=document.getElementById('f_name'); if(n) fd.name=n.value.trim(); var i=document.getElementById('f_birth'), l=document.getElementById('f_late'); if(i) fd.birth=i.value; if(l) fd.late=l.checked; }
document.addEventListener('input',function(e){ if(e.target.id==='f_birth'||e.target.id==='f_late') live(); });
document.addEventListener('submit',function(e){ if(e.target.id!=='fform') return; e.preventDefault(); keep(); var r=solve(); if(!r) return; res=r; track('form_done'); if(window.JujuHooks) JujuHooks.step('ilgan'); jl('saju_created',{place:'ilgan',ilgan:GAN[G[r.i%10]].ko.charAt(0),is_first:!made++}); render(); window.scrollTo(0,0); });

/* 공유 카드 1080x1920 (앱과 같은 새 디자인: 종이 질감 + 직접 만든 십자수 테두리 + 부크크 명조 Light, 굵게 안 씀) */
function cImg(src){ return new Promise(function(res){ var im=new Image(); im.onload=function(){ res(im); }; im.onerror=function(){ res(null); }; im.src=src; }); }
function wrapW(c,text,maxW){ var ws=String(text).split(' '), ls=[], l=''; ws.forEach(function(w){ var t=l?l+' '+w:w; if(c.measureText(t).width>maxW&&l){ ls.push(l); l=w; } else l=t; }); if(l) ls.push(l);
  if(ls.length>1 && ls[ls.length-1].indexOf(' ')<0){ var pv=ls[ls.length-2].split(' '); if(pv.length>2){ var w=pv.pop(), cand=w+' '+ls[ls.length-1]; if(c.measureText(cand).width<=maxW){ ls[ls.length-2]=pv.join(' '); ls[ls.length-1]=cand; } } } return ls; }
function drawCard(r){
  var g=G[r.i%10], j=J[r.i%12], gd=GAN[g], jd=JI[j], ilju=g+j, kj=gd.ko[0]+jd.ko;
  var M='BookkMyungjo,"Noto Serif KR",serif', F='"Pretendard Variable",sans-serif';
  var fonts=['300 60px BookkMyungjo','400 60px "Petit Formal Script"','400 30px "Pretendard Variable"','400 30px "Noto Serif KR"'];
  Promise.all(fonts.map(function(f){ return document.fonts.load(f,/Noto/.test(f)?'甲':'가Ju1').catch(function(){}); })).then(function(){ return Promise.all([cImg(ART+'st/card_dots.svg'),cImg(ART+ICON[g]+'.webp'),cImg(ART+'deco_rabbit_run.webp')]); }).then(function(im){
      var cv=document.createElement('canvas'); cv.width=1080; cv.height=1920; var c=tight(cv.getContext('2d'));
      c.fillStyle='#FFE1EB'; c.fillRect(0,0,1080,1920);
      var sd=11; function rnd(){ sd=(sd*16807)%2147483647; return sd/2147483647; }
      for(var k=0;k<14000;k++){ c.fillStyle='rgba(214,110,140,'+(0.03+rnd()*0.05).toFixed(3)+')'; c.fillRect(rnd()*1080,rnd()*1920,1.6,1.6); }
      c.fillStyle='#FFFFFF'; c.fillRect(96,236,888,1448); if(im[0]) c.drawImage(im[0],76,200);
      function rr(x,y,w,h,rad){ c.beginPath(); if(c.roundRect) c.roundRect(x,y,w,h,rad); else c.rect(x,y,w,h); }
      c.textAlign='center'; c.fillStyle='#161616'; c.font='400 66px "En Clair","Petit Formal Script",Georgia,serif'; c.fillText("Juju's Letter",540,150);
      c.font='600 26px '+F; var pt='MY ILGAN · '+ilju, pw=c.measureText(pt).width+56; rr(540-pw/2,358,pw,50,4); c.fillStyle='#161616'; c.fill(); c.fillStyle='#fff'; c.fillText(pt,540,392);
      c.beginPath(); c.arc(540,610,150,0,7); c.fillStyle='#FFE3EE'; c.fill(); c.lineWidth=2.5; c.strokeStyle='#161616'; c.stroke();
      if(im[1]) c.drawImage(im[1],420,490,240,240);
      c.fillStyle='#161616'; c.font='300 124px '+M; c.fillText(gd.ko+' 일간',540,900);
      c.font='300 44px '+M; var bt=kj+'일주 · '+gd.thing, bw=c.measureText(bt).width+80; rr(540-bw/2,948,bw,80,4); c.fillStyle='#FFD6E8'; c.fill(); c.lineWidth=2.5; c.strokeStyle='#161616'; c.stroke(); c.fillStyle='#161616'; c.fillText(bt,540,1003);
      c.strokeStyle='rgba(22,22,22,.18)'; c.lineWidth=2; c.setLineDash([6,8]); c.beginPath(); c.moveTo(170,1086); c.lineTo(910,1086); c.stroke(); c.setLineDash([]);
      c.fillStyle='#161616'; c.font='300 50px '+M; var ls=wrapW(c,'“'+gd.hook+'”',720).slice(0,3); ls.forEach(function(l,k){ c.fillText(l,540,1180+k*72); });
      var ty=1180+(ls.length-1)*72+96;
      c.fillStyle='#D6457E'; c.font='400 34px '+F; c.fillText(jd.tags.map(function(t){return '#'+t;}).join('  ')+'  #'+jd.ani+'일지',540,ty);
      c.fillStyle='#161616'; c.font='400 34px '+F; c.fillText('2027 정미년 체감  '+stars(gd.y27),540,ty+64);
      if(im[2]) c.drawImage(im[2],860,1736,120,120);
      c.fillStyle='#161616'; c.font='400 32px '+F; c.fillText('생일만 넣으면 나오는 내 일간',540,1790);
      c.fillStyle='#8A5568'; c.font='500 28px '+F; c.fillText('@JUJUSLETTER',540,1846);
      try{ var el=document.getElementById('card'); if(el) el.src=cv.toDataURL('image/jpeg',.92); }catch(e){}
  });
}

render();

