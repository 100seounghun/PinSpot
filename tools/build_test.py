# 시험용 주소(https://100seounghun.github.io/PinSpot/test/) 만들기 — 지금 앱을 그대로 복사해 test/ 폴더에 넣는다. 실제 앱 파일은 읽기만 한다.
#  · test/ 안의 파일은 직접 고치지 말 것(다시 만들면 덮어쓴다). 앱은 원래 파일에서, 서버 쪽은 server/ 폴더에서 고친 뒤 이것을 다시 돌린다.
#  · 같은 주소(github.io) 아래라 휴대폰 저장 공간을 실제 앱과 같이 쓴다 → 이름 앞에 'TEST:'를 붙여 따로 쓰고, '전부 지우기'도 TEST: 것만 지운다.
#  사용: python3 tools/build_test.py  (버전 시각은 시험용에만 지금 시각으로 찍는다 — 실제 앱의 index.html은 건드리지 않는다)
import os, re, shutil, subprocess, sys
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); T=os.path.join(R,'test')
DEMO='on'   # 데모 글: 'off' = 시험용에서 안 보인다, 'on' = 다시 보인다(1-2 사용자 — 지우지 않고 끄기만. 하는 일은 server/37-demo-off.js)
rd=lambda p: open(os.path.join(R,p),encoding='utf-8').read()
def wr(p,s):
    p=os.path.join(T,p); os.makedirs(os.path.dirname(p),exist_ok=True); open(p,'w',encoding='utf-8').write(s)
def rep(s,a,b,n=1):
    assert s.count(a)==n,(s.count(a),a[:80]); return s.replace(a,b)
shutil.rmtree(T,ignore_errors=True)
ISO='''<script>
// 시험용: 휴대폰 저장 공간을 실제 앱과 나눈다('TEST:' 이름표)
(function(){
  const P='TEST:';
  ['localStorage','sessionStorage'].forEach(n=>{
    let R=null; try{ R=window[n]; }catch(e){}
    const mem={}, keys=()=>{ const o=[]; try{ for(let i=0;i<R.length;i++){ const k=R.key(i); if(k&&k.startsWith(P)) o.push(k.slice(P.length)); } }catch(e){ return Object.keys(mem); } return o; };
    const S={
      getItem(k){ try{ return R.getItem(P+k); }catch(e){ return k in mem?mem[k]:null; } },
      setItem(k,v){ if(!R){ mem[k]=String(v); return; } R.setItem(P+k,v); },
      removeItem(k){ try{ R.removeItem(P+k); }catch(e){} delete mem[k]; },
      clear(){ keys().forEach(k=>S.removeItem(k)); },
      key(i){ return keys()[i]??null; },
      get length(){ return keys().length; }
    };
    Object.defineProperty(window,n,{value:S,configurable:true});
  });
})();
</script>
'''
h=rd('index.html')
h=rep(h,'<title>PinSpot — 내 주변 SNS</title>','<title>시험용 핀스팟</title>\n<meta name="robots" content="noindex">')
h=rep(h,'<meta charset="UTF-8">\n','<meta charset="UTF-8">\n'+ISO)
h=re.sub(r'(<div id="appVer"[^>]*>[^<]*</div>)',r'\1\n        <div id="srvState" style="text-align:center;font-size:11px;color:var(--text3);padding:0 0 4px">시험용 핀스팟</div>',h,count=1); assert 'srvState' in h
v=re.search(r'js/17-studio\.js\?v=(\d+)',h).group(1)
h=rep(h,'</body>',''.join('<script src="js/%s?v=%s"></script>\n'%(f,v) for f in sorted(os.listdir(os.path.join(R,'server'))) if f.endswith('.js'))+'</body>')
h=rep(h,'<title>시험용 핀스팟</title>','<title>시험용 핀스팟</title>\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icon-180.png">\n<link rel="icon" href="icon-192.png">\n<meta name="apple-mobile-web-app-title" content="핀스팟">')   # 홈 화면 아이콘(server/36-comeback.js)
wr('index.html',h); wr('css/app.css',rd('css/app.css'))
for f in os.listdir(os.path.join(R,'server','pwa')): shutil.copy(os.path.join(R,'server','pwa',f),T)
for f in sorted(os.listdir(os.path.join(R,'js'))):
    s=rd('js/'+f)
    if f=='03-base.js': s=rep(rep(s,"indexedDB.open('ps_img',1)","indexedDB.open('TEST_ps_img',1)"),"const used=new Set(); S.posts().forEach","const used=new Set(); S.g('posts',[]).forEach")   # 로그아웃한 사람의 글 사진은 '안 쓰는 사진'이 아니다(server/19-login.js의 box)
    if f=='06-social.js': s=rep(rep(s,"fetch('data/spot-imgs","fetch('../data/spot-imgs"),"fetch('data/spot-intro","fetch('../data/spot-intro")
    if f=='10-demo.js' and DEMO=='off': s=rep(s,'const DEMO_REAL=true;','const DEMO_REAL=false;')
    if f=='16-messages.js': s=rep(s,"document.querySelector('.overlay.on');\n      if(busy)","document.querySelector('.overlay.on,.ui-ask,body[data-augo],#au.on:not([data-v=wel])');\n      if(busy)")   # 가입하는 중에 새 버전으로 다시 열리지 않게
    assert "indexedDB.open('ps_img'" not in s and "fetch('data/" not in s, f
    wr('js/'+f,s)
for f in sorted(os.listdir(os.path.join(R,'server'))):
    if f.endswith('.js'): wr('js/'+f,rd('server/'+f))
shutil.copytree(os.path.join(R,'data','stk'),os.path.join(T,'data','stk'))   # 스티커 그림은 시험용에도 같이 둔다 — 실제 앱에 옮기기 전엔 바깥 data/에 없다
subprocess.run([sys.executable,os.path.join(R,'tools','stamp.py'),os.path.join('test','index.html')],check=True)
print('test/ 만듦')
