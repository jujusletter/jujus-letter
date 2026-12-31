/* ===== 내 보관함 /my/ (로그인, 저장한 사람, 편지 상품, 산 편지). 빌드: python3 scripts/build_ilgan.py ===== */
var M=window.JujuMe, conf=null, me=null, sheet=null, reading=null, busy=false;
var qs=new URLSearchParams(location.search), $sheet=document.getElementById('sheet');
var STEM='甲乙丙丁戊己庚辛壬癸', STEM_IC=['gan_gap','gan_eul','gan_byeong','gan_jeong','gan_mu','gan_gi','gan_gyeong','gan_sin','gan_im','gan_gye'];
var CAL={solar:'양력',lunar:'음력',leap:'윤달'};
var SAY={off:'로그인은 아직 준비 중이에요', agree:'동의를 먼저 눌러 주세요', login:'로그인이 안 됐어요. 한 번만 다시 해 주세요', cancel:'로그인을 그만뒀어요',
  paystop:'결제를 그만뒀어요. 돈은 안 나갔어요', payfail:'결제가 안 됐어요. 돈은 안 나갔어요', pay:'결제를 확인하지 못했어요. 아래 산 편지를 확인해 주세요', busy:'지금 잠깐 바빠요. 조금 뒤에 다시 해 주세요',
  net:'인터넷 연결을 확인해 주세요', store:'지금 잠깐 바빠요. 조금 뒤에 다시 해 주세요', full:'열 명까지 저장할 수 있어요', bad_request:'생년월일을 다시 확인해 주세요',
  person:'편지 받을 사람을 골라 주세요', gender:'이 사람의 성별을 먼저 적어 주세요', many:'결제를 너무 자주 눌렀어요. 한 시간 뒤에 다시 해 주세요', closed:'편지는 1월 10일에 열려요',
  refund:'환불할 수 없는 편지예요', wait:'환불을 확인하고 있어요. 1분 뒤에 다시 열어 봐 주세요', gone:'편지를 찾지 못했어요. 새로 고침해 주세요'};
function say(k){ toast(SAY[k]||SAY.store); }
function won(n){ return n.toLocaleString('ko-KR')+'원'; }
function itemOf(id){ return conf.items.find(function(x){ return x.id===id; }); }
function chart(p, now){
  var t=p.time?p.time.split(':'):p.late?['23','45']:null;
  return SajuEngine.compute({name:p.name, gender:p.gender||'F', calendar:p.cal==='solar'?'solar':'lunar', leap:p.cal==='leap', y:+p.birth.slice(0,4), m:+p.birth.slice(4,6), d:+p.birth.slice(6), h:t?+t[0]:null, mi:t?+t[1]:null, opts:{localCorrection:true,yajasi:false}});
}
function ilgan(p){ try{ var c=chart(p); return {ko:c.dayGanKo, i:STEM.indexOf(c.pillars[1].gan)}; }catch(e){ return null; } }
function birthLine(p){ return p.birth.slice(0,4)+'.'+p.birth.slice(4,6)+'.'+p.birth.slice(6)+' '+CAL[p.cal]+(p.time?' '+p.time:p.late?' 밤 11시 반 이후':'')+(p.gender?p.gender==='F'?' · 여자':' · 남자':''); }

function hello(sub){ return '<header class="hello"><div><h1>Hello,<span class="nm">내 보관함.</span></h1><div class="date">'+sub+'</div></div><img class="hl-rab" src="'+ART+'deco_rabbit_run.webp" alt=""><a class="iconbtn" href="../ilgan/" aria-label="일간 찾기로">'+ic('head_other',26)+'</a></header>'; }
function sec(en, ko){ return '<div class="sec-h"><h2>'+en+'</h2><span class="sel">'+ko+'</span></div>'; }
var K_IC='<svg viewBox="0 0 18 18" aria-hidden="true"><path fill="#000" d="M9 1.2C4.6 1.2 1 4 1 7.4c0 2.200 1.500 4.200 3.700 5.300l-.9 3.400c-.1.3.2.5.5.4l4-2.700.7.05c4.400 0 8-2.800 8-6.300S13.400 1.200 9 1.200z"/></svg>';
var N_IC='<svg viewBox="0 0 18 18" aria-hidden="true"><path fill="#fff" d="M11.300 9.600 6.500 2.700H2.600v12.600h4.100V8.400l4.800 6.900h3.900V2.700h-4.100z"/></svg>';
function loginBox(){
  if(!conf.login.length) return win('login.exe','<p style="text-align:center">로그인은 곧 열려요.<br>일간 확인은 로그인 없이 지금도 돼요.</p><a class="btn" style="display:block;text-align:center;text-decoration:none;color:inherit;margin-top:14px" href="../ilgan/">내 일간 확인하기</a>');
  return win('login.exe','<p>로그인하면 나랑 친구 생일을 저장해 두고, 산 편지를 어느 폰에서든 다시 열 수 있어요.</p>'+
    '<label class="my-ok"><input type="checkbox" id="ok"><span>만 14세 이상이고, <a href="../terms.html" target="_blank">이용약관</a>과 <a href="../privacy.html#login" target="_blank">개인정보 수집·이용</a>에 동의해요 (필수)</span></label>'+
    (conf.login.indexOf('kakao')>=0?'<button type="button" class="my-log k" data-login="kakao">'+K_IC+'카카오 로그인</button>':'')+
    (conf.login.indexOf('naver')>=0?'<button type="button" class="my-log n" data-login="naver">'+N_IC+'네이버 로그인</button>':'')+
    '<p class="tiny muted" style="margin:12px 0 0;text-align:center">카카오·네이버에서는 별명만 받아 와요. 생일은 여기서 직접 저장한 것만 남아요.</p>');
}
function people(){
  return sec('People','저장한 사람 · '+me.people.length+'/10')+me.people.map(function(p,i){ var g=ilgan(p);
    return '<button type="button" class="row" data-edit="'+i+'"><span class="ic">'+ic(g&&g.i>=0?STEM_IC[g.i]:'topic_me',40)+'</span><span class="t"><b>'+esc(p.name)+(g?' · '+g.ko+' 일간':'')+'</b><span>'+birthLine(p)+'</span></span><span class="check">EDIT</span></button>'; }).join('')+
    (me.people.length<10?'<button type="button" class="btn ghost" data-edit="new">+ 사람 더하기</button>':'');
}
function shop(){
  var open=conf.pay==='live'||(conf.pay==='test'&&me&&me.member&&me.member.tester);
  return '<div id="shop">'+sec('Letters','편지 한 통씩')+conf.items.map(function(x){
    return '<button type="button" class="row" data-buy="'+x.id+'"><span class="ic">'+ic(x.icon,40)+'</span><span class="t"><b>'+esc(x.name)+'</b><span>'+esc(x.desc)+'</span></span><span class="my-won">'+won(x.price)+'</span></button>'; }).join('')+
    '<p class="note">'+(open?(conf.pay==='test'?'<b>테스트 결제예요. 돈이 나가지 않아요.</b> ':''):'<b>1월 10일에 열려요.</b> ')+'가격은 부가세를 포함한 금액이에요. 결제하면 바로 열 수 있고, 열기 전에는 7일 안에 전액 환불돼요. <a href="../terms.html#refund">환불 규정</a></p></div>';
}
function orders(){
  if(!me.orders.length) return '';
  return '<div id="mine">'+sec('My letters','산 편지')+me.orders.map(function(o){
    var x=itemOf(o.item)||{}, st={approving:'결제 확인 중이에요. 1분 뒤에 새로 고침해 주세요', refunding:'환불하는 중이에요', canceled:'환불했어요'}[o.status], who=o.person?esc(o.person.name)+'에게 · ':'';
    return '<div class="my-ord'+(qs.get('o')===o.id?' now':'')+'"><div class="my-ord-t"><span class="ic">'+ic(x.icon||'home_letter',40)+'</span><span class="t"><b>'+esc(o.item_name)+(o.test?' (테스트)':'')+'</b><span>'+who+won(o.amount)+(o.paid_at?' · '+new Date(o.paid_at).toLocaleDateString('ko-KR'):'')+'</span></span></div>'+
      (st?'<p class="note">'+st+'</p>':'<button type="button" class="btn'+(o.opened_at?'':' ink')+'" data-open="'+o.id+'">'+(o.opened_at?'편지 다시 읽기':'편지 열기')+'</button>'+
        (o.refundable?'<p class="note">열고 나면 단순 변심으로는 환불되지 않아요. 아직 안 열었으면 <button type="button" class="my-a" data-refund="'+o.id+'">환불하기</button></p>':''))+'</div>'; }).join('')+'</div>';
}
function letterView(){
  var text=letterText(reading), n=0, heads=(text.match(/^## .+$/gm)||[]).map(function(l){ return l.slice(3); });
  var toc='<nav class="my-toc" aria-label="편지 차례"><b>이 편지에 들어 있는 것</b><ol>'+heads.map(function(t,i){ return '<li><a href="#s'+(i+1)+'"><span>'+(i+1)+'</span>'+esc(t)+'</a></li>'; }).join('')+'</ol></nav>';
  return '<button type="button" class="btn ghost" data-act="back" style="margin-bottom:14px">← 내 보관함</button><article class="paper flow">'+toc+md(text).replace(/&lt;&lt; ([^.<]+)/g,function(_,t){ return '<span class="kp">&lt;&lt; '+t+'</span>'; }).replace(/ㄹㅇ|ㅈㅉ/g,'<span class="jm">$&</span>').replace(/<details class="tg"( open)?/g,function(){ return '<details id="s'+(++n)+'" class="tg" open'; })+'<div class="sign">Juju</div></article><div id="deep">'+deepHtml(reading)+'</div>';
}
/* ── 산 편지 아래 AI 깊은 풀이: 눌러야 AI로 보낸다. 이름과 생일 숫자는 안 보낸다(질문은 quick.js deepPrompt). 받은 글은 결제 줄에 저장돼서 다시 열면 그대로 나온다 ── */
var deeps={};
function letterText(o){ return JujuQuick.long(o.kind, chart(o.person), {now:new Date(o.now||o.paid_at)}); }
var DEEP_ERR={wait:'앞에서 쓰던 풀이가 아직 안 끝났어. 1분 뒤에 다시 눌러 줘.', used:'세 번 다 끊겼어. 미안해. 맨 아래 연락처로 알려 주면 바로 봐 줄게.', down:'지금은 깊은 풀이를 못 쓰고 있어. 산 편지는 그대로 있으니까 나중에 다시 열어 봐 줘.'};
function deepHtml(o){
  var st=deeps[o.id]||{}, head='<div class="add-h"><b>주주가 더 깊게 읽어 봤어</b></div>', paper=function(t){ return '<article class="paper">'+md(t).replace(/<details class="tg"( open)?/g,'<details class="tg" open')+'</article>'; };
  if(o.deep) return head+paper(o.deep)+'<p class="note" style="text-align:right">네 사주 계산 결과를 보고 AI가 쓴 풀이야</p>';
  if(st.on) return st.text.length<20?'<div class="add-wait"><b>주주가 네 사주를 더 깊게 읽는 중<span class="loading-dots"></span></b><span>위 편지 먼저 읽고 있어. 쓰는 대로 여기에 붙여 줄게.</span></div>':head+paper(st.text);
  if(!conf.deep) return '';
  return '<div class="add-wait"><b>AI 깊은 풀이도 들어 있어</b><span>'+(st.err?(DEEP_ERR[st.err]||'깊은 풀이를 못 받았어. 1분 뒤에 다시 눌러 줘.'):'이 편지에 없는 얘기를 네 사주에서 1,300자쯤 더 써 줘. 돈은 더 안 들어.')+' 누르면 성별, 사주 계산 결과, 이 편지 내용이 AI(미국 Anthropic)로 전송돼. 이름과 생일 숫자는 안 보내. <a href="../privacy.html#deep" target="_blank">개인정보 안내</a></span><label class="l" for="worry" style="margin-top:14px">지금 제일 답답한 거 하나 <span class="muted">(안 써도 돼)</span></label><input class="inp" id="worry" maxlength="100" autocomplete="off" placeholder="예: 연락이 왜 뜸해졌는지 모르겠어" value="'+esc(st.worry||'')+'"><p class="note">쓰면 풀이가 이것부터 답해 줘. 이 한 줄도 AI로 가니까 이름이나 연락처는 쓰지 마. 우리 쪽에는 따로 저장하지 않아.</p><button type="button" class="btn ink" data-act="deep" style="margin-top:12px">깊은 풀이 받기</button></div>';
}
function deepPaint(o){ if(reading&&reading.id===o.id){ if(o.deep) reading.deep=o.deep; var e=document.getElementById('deep'); if(e){ e.innerHTML=deepHtml(reading); glueIn(e); } } }
async function deepRun(o){
  if(deeps[o.id]&&deeps[o.id].on) return;
  var wi=document.getElementById('worry'), worry=wi?wi.value.trim():'', st=deeps[o.id]={on:true, text:''}, raf=0, fail=function(k){ deeps[o.id]={err:k, worry:worry}; }; deepPaint(o);
  try{
    var x=conf.items.find(function(i){ return i.id===o.item; })||{};
    var r=await fetch('/api/pay/deep',{method:'POST',credentials:'same-origin',headers:{'content-type':'text/plain'},body:JSON.stringify({o:o.id, prompt:JujuQuick.deepPrompt(chart(o.person),{kind:x.kind, title:x.name||o.item_name, letter:letterText(o).replace(/^(\||근거:).*\n?/gm,''), name:o.person.name, worry:worry, now:new Date(o.now||o.paid_at)})})});
    if(/json/.test(r.headers.get('content-type')||'')){ var j=await r.json(); j.status_=r.status; if(j.text){ o.deep=j.text; delete deeps[o.id]; } else { fail(j.error); if(lost(j)) return; } }
    else {
      var rd=r.body.getReader(), dec=new TextDecoder(), buf='', stop='';
      for(;;){ var c=await rd.read(); if(c.done) break; buf+=dec.decode(c.value,{stream:true}); var ls=buf.split('\n'); buf=ls.pop();
        ls.forEach(function(l){ if(l.indexOf('data:')) return; var e; try{ e=JSON.parse(l.slice(5)); }catch(z){ return; }
          if(e.type==='content_block_delta'&&e.delta&&e.delta.text) st.text+=e.delta.text; else if(e.type==='message_delta'&&e.delta&&e.delta.stop_reason) stop=e.delta.stop_reason; });
        if(!raf) raf=requestAnimationFrame(function(){ raf=0; if(st.on) deepPaint(o); }); }
      if((stop!=='end_turn'&&stop!=='max_tokens')||st.text.trim().length<80) fail('cut');
      else { o.deep=st.text.trim(); delete deeps[o.id]; st.on=false; var body={o:o.id,text:o.deep}, s=await M.ask('pay/deep/save',body); if(s.error) s=await M.ask('pay/deep/save',body); if(s.error) toast('풀이를 저장하지 못했어요. 화면을 닫기 전에 읽어 주세요'); }
    }
  }catch(e){ fail('cut'); }
  st.on=false; deepPaint(o);
}
function render(){
  if(!conf) return;
  var h;
  if(reading) h=letterView();
  else if(me&&me.member) h=hello(esc(me.member.nick||'너')+', 어서 와요')+orders()+people()+shop()+
    '<p class="my-end">'+(me.member.provider==='kakao'?'카카오':'네이버')+'로 로그인함 · <button type="button" class="my-a" data-act="logout">로그아웃</button> · <button type="button" class="my-a" data-act="leave">탈퇴</button></p>';
  else h=hello('생일도 편지도 여기 모아 둬요')+loginBox()+shop();
  $app.innerHTML=h; glueIn($app);
}
/* ── 아래에서 올라오는 창 ── */
function openSheet(kind, data){ sheet={kind:kind, d:data}; drawSheet(); }
function closeSheet(){ sheet=null; $sheet.innerHTML=''; document.body.style.overflow=''; }
function drawSheet(){
  var d=sheet.d, body='', title='';
  if(sheet.kind==='edit'){
    title='person.exe'; var on=function(k,v){ return ' aria-pressed="'+((d[k]||'')===v)+'"'; };
    body='<form class="form first my-f" id="pform" novalidate><div><label class="l" for="p_name">이름</label><input class="inp" id="p_name" maxlength="12" autocomplete="off" placeholder="별명도 돼요" value="'+esc(d.name||'')+'"></div>'+
      '<div><div class="first-l"><label class="l" for="p_birth">생년월일 8자리</label><span class="seg"><button type="button" data-set="cal:solar"'+on('cal','solar')+'>양력</button><button type="button" data-set="cal:lunar"'+on('cal','lunar')+'>음력</button><button type="button" data-set="cal:leap"'+on('cal','leap')+'>윤달</button></span></div><input class="inp birth" id="p_birth" inputmode="numeric" maxlength="10" placeholder="19980124" autocomplete="off" value="'+esc(d.birth||'')+'"></div>'+
      '<div><label class="l" for="p_time">태어난 시간 (몰라도 돼요)</label><input class="inp" id="p_time" inputmode="numeric" maxlength="5" placeholder="예: 14:30" autocomplete="off" value="'+esc(d.time||'')+'"></div>'+
      '<div class="first-l"><span class="l">성별 (편지 쓸 때 필요해요)</span><span class="seg"><button type="button" data-set="gender:F"'+on('gender','F')+'>여자</button><button type="button" data-set="gender:M"'+on('gender','M')+'>남자</button></span></div>'+
      '<button class="btn ink" type="submit">저장하기</button>'+(d.id?'<button type="button" class="btn ghost" data-act="drop">이 사람 지우기</button>':'')+
      '<p class="tiny muted" style="margin:0;text-align:center">다른 사람 생일은 그 사람한테 물어보고 저장해 주세요.</p></form>';
  } else {
    var x=itemOf(d.item); title='pay.exe';
    body='<div class="my-pay"><b>'+esc(x.name)+'</b><b>'+won(x.price)+'</b></div><p>'+esc(x.desc)+(conf.deep?'. 편지를 연 다음 AI가 쓰는 깊은 풀이도 한 통 받을 수 있어요.':'')+'</p><p class="l" style="margin-top:14px">누구 편지예요?</p><div class="me-pick">'+me.people.map(function(p){ return '<button type="button" data-who="'+p.id+'" aria-pressed="'+(p.id===d.person)+'">'+esc(p.name)+'</button>'; }).join('')+'<button type="button" data-act="who">+ 더하기</button></div>'+
      '<label class="my-ok"><input type="checkbox" id="payok"'+(d.agree?' checked':'')+'><span>편지를 여는 순간 제공이 시작돼서, 연 뒤에는 단순 변심으로 환불되지 않아요. 확인했고 동의해요. <a href="../terms.html#refund" target="_blank">환불 규정</a></span></label>'+
      '<button type="button" class="btn ink" data-act="pay">'+(conf.pay==='test'?'테스트로 ':'카카오페이로 ')+won(x.price)+' 결제하기</button>';
  }
  $sheet.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="'+(sheet.kind==='edit'?'사람 정보':'결제')+'">'+win(title, body+'<button type="button" class="my-x" data-act="close">닫기</button>')+'</div>';
  document.body.style.overflow='hidden'; glueIn($sheet);
}
function keepForm(){ if(!sheet) return; var d=sheet.d, v=function(i){ var e=document.getElementById(i); return e?e.value.trim():''; }; if(sheet.kind==='edit'){ d.name=v('p_name'); d.birth=v('p_birth').replace(/\D/g,''); d.time=v('p_time'); } else { var k=document.getElementById('payok'); if(k) d.agree=k.checked; } }
function reload(){ return M.ask('me').then(function(m){ if(m.error){ say(m.error); if(!me) me={member:null}; } else { me=m; M.flag(!!m.member); } render(); }); }
/* 한 번에 하나씩만 */
function once(fn){ if(busy) return; busy=true; Promise.resolve(fn()).then(function(){ busy=false; },function(){ busy=false; say('store'); }); }
function lost(r){ if(r.status_===401){ me={member:null}; M.flag(false); closeSheet(); render(); toast('다시 로그인해 주세요'); return true; } return false; }
function savePerson(d){ return M.ask('person',d).then(function(r){ if(r.error){ if(!lost(r)) say(r.error); return null; } return reload().then(function(){ return r.id; }); }); }
function openLetter(id){ return M.ask('pay/open',{o:id}).then(function(r){ if(r.error){ if(!lost(r)) say(r.error); return; } reading=r; render(); window.scrollTo(0,0); }); }

document.addEventListener('submit',function(e){
  if(e.target.id!=='pform') return; e.preventDefault(); keepForm(); var d=sheet.d, t=d.time.replace(/\D/g,'');
  if(d.time){ if(t.length===3) t='0'+t; if(!/^([01]\d|2[0-3])[0-5]\d$/.test(t)){ toast('시간은 14:30처럼 적어 주세요'); return; } d.time=t.slice(0,2)+':'+t.slice(2); d.late=false; }
  if(d.birth.length!==8){ say('bad_request'); return; }
  try{ chart(d); }catch(x){ say('bad_request'); return; }
  var back=d.back; once(function(){ return savePerson({id:d.id,name:d.name,birth:d.birth,cal:d.cal,time:d.time||null,late:!!d.late,gender:d.gender||null,char:d.char||null}).then(function(id){ if(!id) return; closeSheet(); toast('저장했어요'); if(back) openSheet('pay',{item:back,person:id}); }); });
});
document.addEventListener('click',function(e){
  if(e.target.classList.contains('sheet')){ closeSheet(); return; }
  var t=e.target.closest('[data-login],[data-edit],[data-buy],[data-open],[data-refund],[data-act],[data-set],[data-who]'); if(!t) return; var D=t.dataset;
  if(D.login){ if(!document.getElementById('ok').checked){ say('agree'); return; } if(save){ try{ sessionStorage.setItem('jl-save',JSON.stringify(save)); }catch(x){} } location.href='/api/login/'+D.login+'?agree=1&back=my'; return; }
  if(D.edit){ openSheet('edit', D.edit==='new'?{cal:'solar'}:Object.assign({},me.people[+D.edit])); return; }
  if(D.set){ keepForm(); var kv=D.set.split(':'); sheet.d[kv[0]]=kv[1]; drawSheet(); return; }
  if(D.who){ keepForm(); sheet.d.person=D.who; drawSheet(); return; }
  if(D.buy){
    if(conf.pay==='off'||(conf.pay==='test'&&!(me.member&&me.member.tester))){ say('closed'); return; }
    if(!me.member){ toast('로그인하고 편지를 받을 수 있어요'); window.scrollTo({top:0,behavior:'smooth'}); return; }
    openSheet('pay',{item:D.buy, person:(me.people[0]||{}).id}); return; }
  if(D.open){ once(function(){ return openLetter(D.open); }); return; }
  if(D.refund){ if(t.dataset.sure){ once(function(){ return M.ask('pay/refund',{o:D.refund}).then(function(r){ if(lost(r)) return; if(r.error) say(r.error); else toast('환불했어요'); return reload(); }); }); } else { t.dataset.sure=1; t.textContent='정말 환불할까요? 한 번 더 누르기'; } return; }
  var a=D.act;
  if(a==='close') closeSheet();
  if(a==='deep'&&reading) deepRun(reading);
  if(a==='back'){ reading=null; reload(); window.scrollTo(0,0); }
  if(a==='who') openSheet('edit',{cal:'solar',back:sheet.d.item});
  if(a==='drop'){ if(!D.sure){ t.dataset.sure=1; t.textContent='정말 지울까요? 한 번 더 누르기'; return; } once(function(){ return M.ask('person/delete',{id:sheet.d.id}).then(function(r){ if(lost(r)) return; closeSheet(); if(r.error) say(r.error); return reload(); }); }); }
  if(a==='logout') once(function(){ return M.ask('logout',{}).then(function(){ me={member:null}; M.flag(false); render(); }); });
  if(a==='leave'){ if(!D.sure){ t.dataset.sure=1; t.textContent='저장한 생일과 산 편지가 모두 사라져요. 한 번 더 누르면 탈퇴'; return; }
    once(function(){ return M.ask('leave',{}).then(function(r){ if(lost(r)) return; if(r.error){ toast('결제를 확인하는 중이라 조금 뒤에 탈퇴할 수 있어요'); return; } me={member:null}; M.flag(false); render(); toast('탈퇴했어요. 저장한 정보는 지웠어요'); }); }); }
  if(a==='pay'){ keepForm(); var d=sheet.d, p=me.people.find(function(x){ return x.id===d.person; });
    if(!p){ say('person'); return; }
    if(!p.gender){ say('gender'); openSheet('edit',Object.assign({},p,{back:d.item})); return; }
    if(!d.agree){ toast('환불 안내에 동의해 주세요'); return; }
    once(function(){ return M.ask('pay/ready',{item:d.item,person:d.person,agree:true}).then(function(r){
      if(r.url){ location.href=r.url; return; }
      if(lost(r)) return; if(r.error==='have'){ closeSheet(); toast('이미 산 편지예요'); return reload().then(function(){ var m=document.getElementById('mine'); if(m) m.scrollIntoView(); }); }
      say(r.error==='pay'?'busy':r.error); }); }); }
});
/* 뒤로 가기로 돌아오면(결제하다 그만둔 경우) 새로 읽는다 */
window.addEventListener('pageshow',function(e){ if(e.persisted){ busy=false; closeSheet(); reload(); } });

/* 일간 찾기에서 '저장해 두기'를 누르고 온 사람: 로그인하면 바로 저장 */
var save=M.taken();
$app.innerHTML=hello('불러오는 중이에요');
M.config.then(function(c){ conf=c; var h=qs.get('login'); if(h&&(c.hidden||[]).indexOf(h)>=0) c.login=c.login.concat(h); return reload(); }).then(function(){
  var err=qs.get('e'); if(err) say(err);
  if(me.member&&save) return savePerson(save).then(function(id){ if(id){ save=null; toast('저장했어요'); } });
  if(location.hash==='#shop'){ var s=document.getElementById('shop'); if(s) s.scrollIntoView(); }
}).then(function(){ var o=qs.get('o'); if(o||qs.get('e')||qs.get('save')) history.replaceState(null,'',location.pathname);
  if(o){ var el=document.getElementById('mine'); if(el) el.scrollIntoView(); else if(!me.member) toast('결제한 계정으로 로그인하면 편지가 있어요'); } });
