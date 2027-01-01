// 초대 링크(1-1, 로그인·서버 대화) — 시험용 주소에만 들어간다. 규칙은 server/sql/019_invite.sql.
//  · 설정 › 운영자 › 초대: 운영자 계정에만 보인다. 여기서 가리는 것은 화면일 뿐이고, 운영자가 아니면 서버가 아예 내주지 않는다.
//  · '초대받은 사람만 가입'을 켜면 초대 링크(…/?inv=코드)로 온 사람만 새로 가입된다. 이미 가입한 사람은 그대로 쓴다.
//  · 가입하는 쪽 화면(초대 코드 적기)은 server/19-login.js.
document.head.insertAdjacentHTML('beforeend',`<style>
.iv-top{display:flex;align-items:center;gap:12px;padding:14px 0;border-bottom:1px solid var(--border)}.iv-top div{flex:1;min-width:0}.iv-top b{display:block;font-size:15px}.iv-top span{font-size:12.5px;color:var(--text3)}
.iv-sw{flex:none;width:52px;height:30px;border-radius:15px;border:none;background:var(--soft);position:relative}.iv-sw::after{content:'';position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:left .15s}.iv-sw.on{background:var(--text)}.iv-sw.on::after{left:25px}
.iv-new{width:100%;height:46px;margin:14px 0 4px;border:none;border-radius:12px;background:var(--text);color:#fff;font:inherit;font-size:15px;font-weight:700}
.iv-c{padding:14px 0;border-bottom:1px solid var(--border)}.iv-c.over{opacity:.5}.iv-h{display:flex;justify-content:space-between;gap:8px;font-size:14.5px}.iv-h b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.iv-h span{flex:none;color:var(--text2)}
.iv-s{font-size:12.5px;color:var(--text3);margin-top:4px;line-height:1.5;word-break:break-all}.iv-b{display:flex;gap:8px;margin-top:10px}.iv-b button{flex:1;min-width:0;height:40px;border:none;border-radius:12px;background:var(--soft);color:var(--text);font:inherit;font-size:14px;font-weight:700}</style>`);
document.body.insertAdjacentHTML('beforeend',`<div class="overlay" id="mo-inv" onclick="if(event.target===this)history.back()"><div class="modal" style="height:88vh;max-height:88vh"><div class="m-handle"></div>
  <div class="m-head"><span class="m-title">초대</span><button class="m-close" onclick="history.back()" aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="width:18px;height:18px"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <div class="m-body" id="ivBody" style="overflow-y:auto;flex:1;padding:0 16px 24px"></div></div></div>`);
document.querySelector('#opSet .s-card').insertAdjacentHTML('beforeend',`<div class="s-row" onclick="openInv()"><div class="s-ico" style="background:var(--primary-l)">🔗</div><div class="s-txt"><div class="t">초대</div><div class="sub" id="ivSetSub">초대 링크를 만들고 누가 들어왔는지 봐요</div></div><span class="s-arr">›</span></div>`);
try{ _lineIcons(document.getElementById('opSet')); }catch(e){}
let _iv=null, _ivBusy=false;
const _ivLink=c=>location.origin+location.pathname+'?inv='+c;
function openInv(){ if(!_opStaff()) return; _iv=null; openM('inv'); _ivRender(); _ivLoad(); }
async function _ivLoad(){ const r=await _svRpc('inv_list'); _iv=r.ok&&r.v&&Array.isArray(r.v.list)?r.v:'bad'; _ivRender(); }
function _ivRender(){ const w=document.getElementById('ivBody');
  if(_iv===null){ w.innerHTML='<div class="op-bak">불러오는 중</div>'; return; }
  if(_iv==='bad'){ w.innerHTML='<div class="empty"><h4>초대를 불러오지 못했어요</h4><div class="eacts"><button class="ebtn" onclick="_iv=null;_ivRender();_ivLoad()">다시 불러오기</button></div></div>'; return; }
  const day=t=>new Date(t).toLocaleDateString('ko-KR',{month:'long',day:'numeric'}), y=w.scrollTop;
  w.innerHTML=`<div class="iv-top"><div><b>초대받은 사람만 가입</b><span>${_iv.only?'켜짐 · 초대 링크로 온 사람만 새로 가입돼요':'꺼짐 · 지금은 누구나 가입할 수 있어요'}</span></div><button class="iv-sw${_iv.only?' on':''}" role="switch" aria-checked="${!!_iv.only}" aria-label="초대받은 사람만 가입" onclick="ivGate()"></button></div>
    <button class="iv-new" onclick="ivNew()">초대 링크 만들기</button>`+(_iv.list.length?_iv.list.map((x,i)=>{ const full=x.used>=x.max, dead=x.over||full;
      return `<div class="iv-c${dead?' over':''}"><div class="iv-h"><b>${esc(x.memo||'이름 없는 초대')}</b><span>${x.used}/${x.max}명</span></div><div class="iv-s">${x.over?'끝난 초대':full?'자리가 다 찼어요':x.ends?day(x.ends)+'까지':'기한 없음'} · ${day(x.at)}에 만듦${x.who.length?'<br>들어온 사람: '+x.who.map(esc).join(', '):''}${dead?'':'<br>'+esc(_ivLink(x.code))}</div>${dead?'':`<div class="iv-b"><button onclick="ivCopy(${i})">링크 복사</button><button onclick="ivEnd(${i})">끝내기</button></div>`}</div>`; }).join(''):'<div class="op-bak">아직 만든 초대가 없어요</div>'); w.scrollTop=y; }
async function ivGate(){ if(_ivBusy||!_iv||_iv==='bad') return; const on=!_iv.only;
  if(!await uiAsk(on?'초대받은 사람만 가입하게 할까요?\n초대 링크 없이 온 사람은 가입할 수 없어요. 이미 가입한 사람은 그대로 써요.':'누구나 가입할 수 있게 할까요?\n초대 링크가 없어도 가입돼요.',{ok:on?'켜기':'끄기'})) return;
  _ivBusy=true; try{ const r=await _svRpc('gate_set',{p_on:on}); if(!r.ok) return _svBad(); toast(on?'초대받은 사람만 가입돼요':'누구나 가입할 수 있어요'); await _ivLoad(); }finally{ _ivBusy=false; } }
async function ivNew(){ if(_ivBusy||!_iv||_iv==='bad') return;
  const n=await uiAsk('몇 명까지 이 링크로 들어올 수 있게 할까요?\n30일 동안 쓸 수 있어요.',{input:'10',inputmode:'numeric',ok:'다음'}); if(n===null) return;
  const max=parseInt(n,10); if(!(max>=1&&max<=500)){ toast('1명부터 500명까지 정할 수 있어요'); return; }
  const memo=await uiAsk('누구에게 줄 초대인지 적어 두세요\n나만 보는 메모예요. 안 적어도 돼요.',{input:'',placeholder:'예: 대학 친구',ok:'만들기'}); if(memo===null) return;
  _ivBusy=true; try{ const r=await _svRpc('inv_make',{p_max:max,p_memo:(memo||'').trim().slice(0,40),p_days:30}); if(!r.ok) return _svBad(); if(!r.v){ toast('초대를 만들지 못했어요'); return; }
    await _ivLoad(); _copyToClipboard(_ivLink(r.v),'초대 링크를 복사했어요'); }finally{ _ivBusy=false; } }
function ivCopy(i){ const x=_iv&&_iv.list&&_iv.list[i]; if(x) _copyToClipboard(_ivLink(x.code),'초대 링크를 복사했어요'); }
async function ivEnd(i){ const x=_iv&&_iv.list&&_iv.list[i]; if(!x||_ivBusy) return;
  if(!await uiAsk(`이 초대를 끝낼까요?\n이 링크로는 더 가입할 수 없어요. 이미 들어온 ${x.used}명은 그대로 써요.`,{ok:'끝내기',danger:true})) return;
  _ivBusy=true; try{ const r=await _svRpc('inv_end',{p_code:x.code}); if(!r.ok) return _svBad(); toast('초대를 끝냈어요'); await _ivLoad(); }finally{ _ivBusy=false; } }
