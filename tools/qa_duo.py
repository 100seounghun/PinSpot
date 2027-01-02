# 점검 방법 ⑬ — 두(세) 계정으로 서로 해 보기(12-30 밤 점검).
#  진짜 시험용 서버는 건드리지 않는다: 서버 규칙(server/sql)을 그대로 넣은 연습 서버(tools/fake_sb.mjs)를 일터에 띄우고,
#  계정마다 따로 연 브라우저(휴대폰 크기)에서 서버로 가는 요청을 그 연습 서버로 돌린다. 앱 파일은 이 폴더의 test/ (python3 tools/build_test.py).
#  쓰는 법(파이썬):
#     import sys; sys.path.insert(0,'tools'); from qa_duo import *
#     d=Duo(); a=d.user('A'); b=d.user('B')
#     d.signup(a,'kakao','ka1','가나다','김가나'); d.signup(b,'google','gg1','라마바','박라마')     # 카카오·구글에서 돌아온 순간부터 진짜 길 그대로
#     … a.tap(…) / b.js(…) / d.sql("update …")(연습 서버의 시간을 돌리는 뒷문) …   d.close()
#  · 한 번: mkdir -p /tmp/sb && cd /tmp/sb && npm i @electric-sql/pglite
import sys, os, re, json, time, subprocess, mimetypes, hashlib, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qa_user import App, REAL, REPO, HOME, OUT
from playwright.sync_api import sync_playwright
SB='https://gvdhlsuhnvwgbrirgodw.supabase.co'
PGLITE=os.environ.get('PGLITE','/tmp/sb/node_modules/@electric-sql/pglite/dist/index.js')
CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'*'}

class Duo:
    def __init__(s, port=8787, w=393, h=742, fresh=True):
        s.port=port; s.w=w; s.h=h; s.users={}; s.srv=None; s.down=False; s.slow=0
        if fresh:
            subprocess.run(['pkill','-f','fake_sb.mjs']); time.sleep(.4)
            s.srv=subprocess.Popen(['node',os.path.join(REPO,'tools','fake_sb.mjs'),str(port)],env={**os.environ,'PGLITE':PGLITE},stdout=open('/tmp/fake_sb.log','w'),stderr=subprocess.STDOUT)
        for _ in range(80):
            try: urllib.request.urlopen(f'http://127.0.0.1:{port}/auth/v1/settings',timeout=1); break
            except Exception: time.sleep(.25)
        else: raise RuntimeError('연습 서버가 안 떴어요: '+open('/tmp/fake_sb.log').read()[-600:])
        s.pw=sync_playwright().start(); s.b=s.pw.chromium.launch()
    # 연습 서버에 바로 묻기(뒷문). uid를 주면 그 사람으로, None이면 로그인 안 한 사람으로, 안 주면 관리자로
    def sql(s, q, args=None, **kw):
        body={'sql':q,'args':args or []}
        if 'uid' in kw: body['uid']=kw['uid']
        try: r=urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{s.port}/__admin/sql',data=json.dumps(body).encode(),method='POST'),timeout=20)
        except urllib.error.HTTPError as e: raise RuntimeError('연습 서버: '+e.read().decode()[:300]) from None
        return json.loads(r.read())['rows']
    def one(s, q, args=None, **kw):
        r=s.sql(q,args,**kw); return (list(r[0].values())[0] if r else None)
    def log(s, since=0): return json.loads(urllib.request.urlopen(f'http://127.0.0.1:{s.port}/__admin/log?since={since}',timeout=10).read())
    def user(s, name, loc=HOME, acc=20, dpr=2, tour='cache', w=None, h=None, ua=None):
        a=App.__new__(App); a.mode='real'; a.w=w or s.w; a.h=h or s.h; a.loc=loc; a.errs=[]; a.logs=[]; a.pw=s.pw; a.b=s.b; a.name=name; a.sb=[]
        kw=dict(service_workers='block',viewport={'width':a.w,'height':a.h},has_touch=True,is_mobile=True,device_scale_factor=dpr,locale='ko-KR',timezone_id='Asia/Seoul',geolocation={'latitude':loc[0],'longitude':loc[1],'accuracy':acc},permissions=['geolocation'])
        if ua: kw['user_agent']=ua
        a.ctx=s.b.new_context(**kw); a.p=a.ctx.new_page(); a.cdp=a.ctx.new_cdp_session(a.p)
        a.p.on('pageerror',lambda e: a.errs.append((getattr(e,'stack',None) or str(e))[:700]))
        a.p.on('console',lambda m: a.logs.append(m.type+': '+m.text[:300]) if m.type in('error','warning') else None)
        def tourroute(route, req=None):
            u=re.sub(r'serviceKey=[^&]+','serviceKey=K',route.request.url); f='/tmp/qa2/tourcache/'+hashlib.md5(u.encode()).hexdigest()+'.json'
            if tour=='off': return route.abort()
            if os.path.isfile(f): return route.fulfill(path=f, content_type='application/json', headers={'access-control-allow-origin':'*'})
            try:
                r=route.fetch(timeout=12000)
                if r.status==200 and r.text().lstrip().startswith('{'):
                    os.makedirs('/tmp/qa2/tourcache',exist_ok=True); open(f,'w').write(r.text())
                    return route.fulfill(response=r, headers={**r.headers,'access-control-allow-origin':'*'})
                return route.abort()
            except Exception: return route.abort()
        a.ctx.route(re.compile(r'^https://apis\.data\.go\.kr/.*'), tourroute)
        def serve(route, req=None):
            u=route.request.url.split('?')[0].split('#')[0]; rel=u[len(REAL):] or 'index.html'
            if rel.endswith('/'): rel+='index.html'
            f=os.path.join(REPO,rel)
            if os.path.isfile(f): route.fulfill(path=f, content_type=mimetypes.guess_type(f)[0] or 'text/plain')
            else: route.continue_()
        a.ctx.route(re.compile(r'^https://100seounghun\.github\.io/PinSpot/.*'), serve)
        def sb(route, req=None):
            rq=route.request
            if rq.method=='OPTIONS': return route.fulfill(status=204, headers=CORS)
            if s.down or getattr(a,'offline_sb',False): return route.abort()
            if s.slow: time.sleep(s.slow)
            url=f'http://127.0.0.1:{s.port}'+rq.url[len(SB):]
            hd={k:v for k,v in rq.headers.items() if k in('authorization','content-type','x-upsert','accept','prefer','apikey')}
            try:
                r=urllib.request.urlopen(urllib.request.Request(url,data=rq.post_data_buffer,method=rq.method,headers=hd),timeout=30); st=r.status; body=r.read(); ct=r.headers.get('content-type','application/json')
            except urllib.error.HTTPError as e: st=e.code; body=e.read(); ct=e.headers.get('content-type','application/json')
            except Exception as e: return route.abort()
            a.sb.append((rq.method, rq.url[len(SB):].split('?')[0], st))
            route.fulfill(status=st, headers={**CORS,'content-type':ct}, body=body)
        a.ctx.route(re.compile(r'^https://gvdhlsuhnvwgbrirgodw\.supabase\.co/.*'), sb)
        s.users[name]=a; return a
    def open(s, a, q='', wait=3000):
        a.p.goto(REAL+'test/index.html'+q); a.wait(wait)
        a.js("()=>{ if(typeof toast==='function'&&!window._tlh){ window._tlh=1; const _t=window.toast; window.toast=function(m){ (window._tl=window._tl||[]).push(String(m)); return _t.apply(this,arguments); }; } }")
    # 카카오(?code=)·구글(#id_token=)에서 돌아온 순간을 만든다 → 그 뒤는 앱의 진짜 길(약관 → 닉네임·이름 → 위치 → 홈)
    def back_from(s, a, kind, pid, wait=4500):
        if 'test/index.html' not in a.p.url: s.open(a,'?r=qa')
        a.js("(k)=>S.s('auGo',{k,state:'st1',nonce:'n1',ts:Date.now()})",kind)
        a.p.goto('about:blank'); s.open(a,('?code=%s&state=st1'%pid) if kind=='kakao' else ('#id_token=%s&state=st1'%pid), wait)
    def signup(s, a, kind, pid, nick, real, shot=None):
        s.back_from(a,kind,pid)
        if shot: a.shot(shot+'_1agree')
        if not a.tap('.au-ck.all',quiet=True): print(' [약관 화면이 아님]', a.name, a.js("()=>typeof _auCur==='function'?_auCur():'?'"), a.toasts() if hasattr(a,'toasts') else ''); return False
        a.tap('#auOk',wait=900)
        a.tap('#auName',wait=300); a.type(nick); a.tap('#auReal',wait=300); a.type(real); a.wait(900)
        if shot: a.shot(shot+'_2nick')
        a.tap('#auOk',wait=2500)
        st=a.js("()=>({cur:typeof _auCur==='function'?_auCur():'', msg:(document.getElementById('auMsg')||{}).textContent||'', msg2:(document.getElementById('auMsg2')||{}).textContent||''})")
        if st['cur']=='nick': return st
        if shot: a.shot(shot+'_3guide')
        for _ in range(2):   # 핀스팟 사용법 두 장(server/38-guide.js)
            if a.p.query_selector('#guidePg.on'): a.tap('#guidePg .au-ok',wait=700)
        b=a.p.query_selector('#locPrompt .btn-pri')
        if b and b.is_visible(): a.tap('#locPrompt .btn-pri',wait=6000)
        else: a.wait(3000)
        a.uid=a.js("()=>(_auAcct()||{}).uid"); return True
    def login(s, a, kind, pid, wait=6500):
        s.back_from(a,kind,pid,wait)
        b=a.p.query_selector('#locPrompt .btn-pri')
        if b and b.is_visible(): a.tap('#locPrompt .btn-pri',wait=6000)
        a.uid=a.js("()=>(_auAcct()||{}).uid"); return a.uid
    def close(s):
        for a in s.users.values():
            try: a.ctx.close()
            except Exception: pass
        try: s.b.close(); s.pw.stop()
        except Exception: pass
        if s.srv: s.srv.terminate()

def toasts(a, clear=True):
    t=a.js("()=>{ const t=(window._tl||[]).slice(); %s return t; }" % ("window._tl=[];" if clear else ""))
    return t
App.toasts=toasts
# 서버에서 새로 받기(홈 탭을 다시 누른 것과 같은 일) — 기다리지 않고 바로 확인하려고
def sync(a, wait=1800):
    a.js("()=>{ try{ _svAt=0; _svSync(); }catch(e){} try{ _fwLoad&&_fwLoad(); }catch(e){} }"); a.wait(wait)
App.sync=sync
# 누르기 전에 자리가 멈출 때까지 기다린다(화면이 미끄러지는 중에 재면 엉뚱한 곳을 누른다 — 점검 도구의 문제이지 앱 고장이 아니다)
_tap0=App.tap
def _tap_steady(s, sel, nth=0, wait=450, pos=None, quiet=False):
    e=s.el(sel,nth)
    if e:
        try: e.scroll_into_view_if_needed(timeout=1500)
        except Exception: pass
        last=None
        for _ in range(12):
            bb=e.bounding_box()
            if bb and last and abs(bb['x']-last['x'])<.5 and abs(bb['y']-last['y'])<.5: break
            last=bb; s.p.wait_for_timeout(120)
    return _tap0(s, sel, nth, wait, pos, quiet)
App.tap=_tap_steady
