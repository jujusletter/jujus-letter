s=open('app.html').read()
# 편지 서버 주소. Cloudflare에선 같은 사이트의 /letter (worker/letter.js).
# 서버가 없거나 키가 없으면 앱이 알아서 예전 '질문 복사 → Claude 붙여넣기' 방식으로 돌아간다.
LETTER_API='/letter'
# 같은 사이트에 편지 서버가 없을 때(예전 GitHub Pages 주소) 대신 부를 주소.
# Cloudflare에 올린 뒤 그 주소를 적는다. 예: 'https://jujus-letter.<계정>.workers.dev/letter'. 비워 두면 안 부른다.
LETTER_API_ALT='https://jujus-letter.jujusletter.workers.dev/letter'
def rep(a,b):
    global s
    assert a in s, a[:70]; s=s.replace(a,b,1)
# AI: claude.ai runtime → else Anthropic API with user's key (only stored in this browser)
rep("try{ aiNS = (window.claude && window.claude.use) ? await window.claude.use('sample') : null; }catch(e){ aiNS=null; }\n  return aiNS;",
r"""try{ if(window.claude && window.claude.use){ aiNS = await window.claude.use('sample'); return aiNS; } }catch(e){}
  if(LETTER_API && await serverReady()) return serverSample;
  return getKey() ? webSample : null;""")
rep("/* ============ AI ============ */", r"""/* ============ AI (web) ============ */
var KEY_STORE='saju-diary-apikey', lastPrompt='', lastOpts=null;
// 편지 서버 주소 (buildweb.py 맨 위에서 설정).
var LETTER_API='""" + LETTER_API + r"""', LETTER_APIS=[LETTER_API,'""" + LETTER_API_ALT + r"""'].filter(Boolean);
var serverOK, freeLimit=3;
// 하루 무료 편지권 (서버 IP 한도와 같은 수, 브라우저에서 대략 세기)
function freeLeft(){ var u=state.freeUse||{}; var n=u.d===todayKey()?u.n:0; return {left:Math.max(0,freeLimit-n), limit:freeLimit}; }
function useFree(all){ var u=state.freeUse||{}; if(u.d!==todayKey()) u={d:todayKey(),n:0}; u.n=all?freeLimit:u.n+1; state.freeUse=u; save(); }
if(LETTER_API) setTimeout(function(){ serverReady().then(function(ok){ if(ok && route==='home') render(); }); }, 0);
async function serverReady(){
  if(serverOK!==undefined) return serverOK;
  serverOK=false;
  for(var i=0;i<LETTER_APIS.length && !serverOK;i++){
    try{ var r=await fetch(LETTER_APIS[i],{cache:'no-store'}); var jj=await r.json(); if(r.ok && jj.ok){ serverOK=true; LETTER_API=LETTER_APIS[i]; if('free' in jj) freeLimit=+jj.free||0; } }catch(e){}
  }
  return serverOK;
}
// 하루 무료 횟수를 기기별로 세려고 편지 서버에 보내는 무작위 번호 (이 브라우저에서 만든 것, 이름·생일과 무관)
function devId(){ try{ var v=localStorage.getItem('jl-dev'); if(!v){ var a=new Uint8Array(12); crypto.getRandomValues(a); v=Array.prototype.map.call(a,function(x){ return ('0'+x.toString(16)).slice(-2); }).join(''); localStorage.setItem('jl-dev',v); } return v; }catch(e){ return ''; } }
async function serverSample(prompt, opts){
  opts=opts||{};
  var body={tier:opts.modelTier||'default'}, did=devId();
  if(did) body.did=did;
  try{ if(opts.kind) body.kind=opts.kind; else if(lastOpts) body.kind=letterKind(lastOpts[0]); }catch(e){}
  if(typeof prompt==='string') body.prompt=prompt; else body.messages=prompt;
  var r;
  try{ r = await fetch(LETTER_API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}); }
  catch(e){ throw {code:'network'}; }
  if(!r.ok){
    var j={}; try{ j=await r.json(); }catch(e){}
    if(j.error==='quota') useFree(true);
    // 서버가 쉬는 중(키·충전금·저장소 문제)이면 다음부터는 복사·붙여넣기 방식으로 넘어간다.
    var down = r.status===503 && j.error!=='busy'; if(down) serverOK=false;
    throw {code: j.error==='quota'?'quota':j.error==='sold_out'?'sold_out':down?'down':(r.status===429||j.error==='busy')?'rate_limited':'http', limit:j.limit};
  }
  useFree();
  return readSSE(r, opts);
}
function getKey(){ try{ return localStorage.getItem(KEY_STORE)||''; }catch(e){ return ''; } }
function setKey(k){ try{ if(k) localStorage.setItem(KEY_STORE,k); else localStorage.removeItem(KEY_STORE); }catch(e){} }
async function webSample(prompt, opts){
  opts=opts||{};
  var tier=opts.modelTier||'default';
  var model= tier==='quick' ? 'claude-haiku-5-5' : 'claude-sonnet-5-5';
  var max= tier==='quick' ? 3000 : (tier==='complex' ? 16000 : 8000);
  var r;
  try{
    r = await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':getKey(),'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
      body:JSON.stringify({model:model,max_tokens:max,stream:true,messages:[{role:'user',content:prompt}]})});
  }catch(e){ throw {code:'network'}; }
  if(!r.ok){ var code=r.status===401?'bad_key':r.status===429?'rate_limited':r.status===400?'bad_request':'http'; var body=''; try{ body=(await r.json()).error.message; }catch(e){} throw {code:code, detail:body}; }
  return readSSE(r, opts);
}
async function readSSE(r, opts){
  var reader=r.body.getReader(), dec=new TextDecoder(), buf='', text='', stop='';
  while(true){
    var x=await reader.read(); if(x.done) break;
    buf+=dec.decode(x.value,{stream:true});
    var lines=buf.split('\n'); buf=lines.pop();
    for(var i=0;i<lines.length;i++){
      var L=lines[i]; if(L.indexOf('data:')!==0) continue;
      var ev; try{ ev=JSON.parse(L.slice(5)); }catch(e){ continue; }
      if(ev.type==='content_block_delta' && ev.delta && ev.delta.text){ text+=ev.delta.text; if(opts.onText) opts.onText({text:text}); }
      else if(ev.type==='message_delta' && ev.delta && ev.delta.stop_reason) stop=ev.delta.stop_reason;
      else if(ev.type==='error') throw {code:(ev.error&&ev.error.type)==='overloaded_error'?'rate_limited':'http', detail:ev.error&&ev.error.message};
    }
  }
  return {text:text, truncated:stop==='max_tokens'};
}
function keyBox(){
  return '<div class="paper freebox">'+
   '<p style="margin:0 0 4px"><b class="hl">AI 답장 받는 법</b></p>'+
   '<p class="tiny muted" style="margin:0 0 12px">편지 서버 준비 중이라, 지금은 평소 쓰는 AI 앱(무료 계정 OK)이 대신 써 줘. 두 번이면 끝!</p>'+
   '<div class="fstep"><span class="fnum">1</span><div><b>AI 앱에서 물어보기</b><p class="tiny muted">누르면 질문이 복사되고 앱이 열려. 질문이 안 들어가 있으면 붙여넣고 보내기만 하면 돼.</p><button class="pill pk" data-act="openAI" data-app="claude">Claude에서 열기 ↗</button> <button class="pill pk" data-act="openAI" data-app="gpt">ChatGPT에서 열기 ↗</button> <button class="pill" data-act="copyLast">질문만 복사</button></div></div>'+
   '<div class="fstep"><span class="fnum">2</span><div style="flex:1"><b>답장 가져오기</b><p class="tiny muted">AI 답변 아래 복사 버튼을 누르고 돌아와서</p><button class="pill pk" data-act="pasteClip">복사한 답장 붙여넣기</button>'+
     '<textarea class="inp" id="pasteIn" rows="3" placeholder="안 되면 여기에 직접 붙여넣기" style="margin-top:8px"></textarea><button class="btn" style="margin-top:8px" data-act="pasteLetter">편지함에 넣기 ♡</button></div></div>'+
   '<details class="keyopt"><summary>API 키가 있다면 (선택 · 앱에서 바로 써짐)</summary>'+
     '<input class="inp" id="apiKeyIn" type="password" autocomplete="off" placeholder="sk-ant-..."><p style="margin-top:6px"><button class="pill dark" data-act="saveKey">저장하고 바로 받기</button></p>'+
     '<p class="tiny muted">쓴 만큼 Anthropic에서 과금돼. 키는 이 브라우저에만 저장.</p></details></div>';
}
function settingsWin(){
  var k=getKey();
  return win('settings.exe',
    '<p style="margin-top:0"><b>백업</b> · 사람·편지·체크 기록은 이 브라우저에 저장돼. 폰 바꾸기 전엔 꼭 백업!</p>'+
    '<p><button class="pill pk" data-act="exportData">백업 파일 저장</button> <button class="pill" data-act="importData">백업 불러오기</button></p>'+
    '<details class="keyopt" style="margin-top:12px"><summary>고급 · 내 API 키로 바로 받기 '+(k?'(저장됨)':'')+'</summary>'+
    (k?'<p class="tiny muted">저장된 키 ····'+esc(k.slice(-4))+'</p><p><button class="pill" data-act="clearKey">키 지우기</button></p>':'<input class="inp" id="apiKeyIn" type="password" autocomplete="off" placeholder="sk-ant-..."><p style="margin-top:6px"><button class="pill dark" data-act="saveKey">키 저장</button></p><p class="tiny muted">없어도 돼요. 쓴 만큼 Anthropic에서 과금되고, 키는 이 브라우저에만 저장돼요.</p>')+'</details>'+
    '<input type="file" id="importInput" accept="application/json" style="display:none">');
}
/* ============ AI ============ */""")
rep('.sqgrid{display:grid;','.freebox .fstep{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1.5px dashed #ecd3db}.freebox .fstep p{margin:2px 0 6px}.fnum{flex:none;width:26px;height:26px;border-radius:50%;background:var(--blush,#f8dfe7);display:grid;place-items:center;font-weight:800;font-size:12.5px}.freebox textarea{width:100%;resize:vertical;font:inherit}.keyopt{margin-top:10px;border-top:1.5px dashed #ecd3db;padding-top:10px}.keyopt summary{font-size:12px;color:#8b7f7c;cursor:pointer}.freebox a.pill{text-decoration:none;color:inherit;display:inline-block}\n.sqgrid{display:grid;')
# remember prompt for copy fallback; friendlier no-AI message
rep("  var s = await ai();\n  var out=document.getElementById(outId);\n  if(!s){ if(out) out.innerHTML='",
    "  lastPrompt=prompt; lastOpts=[outId,opts,wrapPaper];\n  var s = await ai();\n  var out=document.getElementById(outId);\n  if(!s){ if(out) out.innerHTML=keyBox()+(typeof memo!=='undefined'?memo:''); var pasted=await new Promise(function(res){ window.__pasteResolve=res; }); if(pasted) jl('letter_received',{letter:letterKind(outId),ilgan:ilganOf(cur())}); return pasted; if(0) out.innerHTML='")
rep("var msg = err && err.code==='rate_limited'","var msg = err && err.code==='quota' ? '오늘 무료 편지는 다 받았어'+(err.limit?' (하루 '+err.limit+'통)':'')+'. 내일 또 와줘 ♡' : err && err.code==='sold_out' ? '오늘 준비한 편지지가 다 나갔어. 내일 다시 와줘 ♡' : err && err.code==='down' ? '편지 서버가 잠깐 쉬고 있어. 한 번 더 누르면 다른 방법으로 받을 수 있어.' : err && err.code==='bad_key' ? 'API 키가 맞지 않아. 사람 탭 → settings에서 다시 넣어줘.' : err && err.code==='network' ? '인터넷 연결을 확인하고 다시 눌러줘.' : err && err.code==='rate_limited'")
# action handlers
rep("  var a=t.dataset.act;\n", r"""  var a=t.dataset.act;
  if(a && ['copyLast','openAI','pasteClip','pasteLetter','saveKey','clearKey','exportData','importData'].indexOf(a)<0) window.__lastAct={act:a,id:t.dataset.id||''};
  if(a==='copyLast'||a==='openAI'){
    var lp=Array.isArray(lastPrompt)?lastPrompt.map(function(m){ return (m.role==='user'?'':'[주주의 지난 답장]\n')+m.content; }).join('\n\n'):lastPrompt;
    copy(lp+'\n\n[답변 형식] 이 답변은 사용자가 그대로 복사해서 Juju\'s Letter 앱에 붙여넣는다. 위 형식(@@, ##, ###, >, !!)을 그대로 지켜서 편지 본문만 써라. 앞뒤 인사말이나 설명은 붙이지 마라.', a==='openAI'?'질문을 복사했어. 앱에 안 들어가 있으면 붙여넣어줘':'복사 완료! AI 앱 새 채팅에 붙여넣어줘');
    if(a==='openAI'){ var mq=(lastOpts&&lastOpts[1]&&lastOpts[1].ask)?miniPrompt(cur(), lastOpts[1].ask):''; var u=(t.dataset.app==='gpt'?'https://chatgpt.com/':'https://claude.ai/new')+(mq?'?q='+encodeURIComponent(mq):''); window.open(u,'_blank','noopener'); }
    return; }
  if(a==='pasteClip'){ var pin=document.getElementById('pasteIn'); if(!(navigator.clipboard&&navigator.clipboard.readText)){ toast('아래 칸에 직접 붙여넣어줘'); if(pin) pin.focus(); return; }
    navigator.clipboard.readText().then(function(tx){ tx=(tx||'').trim(); if(tx.length<30||tx.indexOf('[답변 형식]')>=0){ toast(tx.length<30?'복사한 답장이 없어. AI 답변을 먼저 복사해줘':'아직 질문이 복사돼 있어. AI 답변을 복사해줘'); return; } if(pin) pin.value=tx; if(window.__pasteResolve){ var r2=window.__pasteResolve; window.__pasteResolve=null; r2(tx); toast('편지함에 넣었어 ♡'); } }, function(){ toast('붙여넣기가 막혔어. 아래 칸에 직접 붙여넣어줘'); if(pin) pin.focus(); });
    return; }
  if(a==='pasteLetter'){ var tv=((document.getElementById('pasteIn')||{}).value||'').trim(); if(tv.length<30){ toast('AI 답장을 붙여넣어줘'); return; } if(window.__pasteResolve){ var r0=window.__pasteResolve; window.__pasteResolve=null; r0(tv); toast('편지함에 넣었어 ♡'); } return; }
  if(a==='saveKey'){ var v=((document.getElementById('apiKeyIn')||{}).value||'').trim(); if(!/^sk-ant-/.test(v)){ toast('sk-ant- 로 시작하는 키를 넣어줘'); return; } setKey(v); if(window.__pasteResolve){ var r1=window.__pasteResolve; window.__pasteResolve=null; r1(null); } toast('키 저장 완료! 편지 쓰는 중'); var la=window.__lastAct; render(); if(la){ var sel='[data-act="'+la.act+'"]'+(la.id?'[data-id="'+la.id+'"]':''); var el=document.querySelector(sel); if(el) el.click(); } return; }
  if(a==='clearKey'){ setKey(''); toast('키를 지웠어'); render(); return; }
  if(a==='exportData'){ var blob=new Blob([JSON.stringify(state)],{type:'application/json'}); var u=URL.createObjectURL(blob); var aa=document.createElement('a'); aa.href=u; aa.download='saju-diary-backup-'+new Date().toISOString().slice(0,10)+'.json'; document.body.appendChild(aa); aa.click(); aa.remove(); setTimeout(function(){URL.revokeObjectURL(u);},1000); return; }
  if(a==='importData'){ var fi=document.getElementById('importInput'); fi.onchange=function(){ var f=fi.files[0]; if(!f) return; var rd=new FileReader(); rd.onload=function(){ try{ var o=JSON.parse(rd.result); if(!o.profiles) throw 0; Object.keys(o).forEach(function(k){ state[k]=o[k]; }); save(); toast('백업 불러오기 완료'); render(); }catch(e){ toast('백업 파일이 아니야'); } }; rd.readAsText(f); }; fi.click(); return; }
""")
rep("    '<button class=\"btn\" style=\"margin-top:8px\" data-go=\"match\">♡ 두 사람 궁합 보기</button>';\n}",
    "    '<button class=\"btn\" style=\"margin-top:8px\" data-go=\"match\">♡ 두 사람 궁합 보기</button>'+settingsWin();\n}")
# PWA·링크 미리보기 태그(description, og:*, manifest, icon)는 12/25부터 app.html 머리에 직접 있음
out=s.replace('/*__ENGINE__*/', open('engine.js').read())
assert '/*__QUICK__*/' in out
out=out.replace('/*__QUICK__*/', open('quick.js').read())   # 바로 편지 글 틀
out=out.replace('<script src="https://cdn.jsdelivr.net/npm/lunar-javascript@1.7.8/lunar.js"></script>','<script>'+open('lunar.min.js').read()+'</script>')
import os; os.makedirs('web',exist_ok=True)
open('web/index.html','w').write(out); print('ok', len(out))
