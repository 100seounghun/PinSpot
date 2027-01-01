# 한 사람의 휴대폰: 브라우저 하나를 켜 두고, u.py가 보내는 손가락 동작을 받아 누른 뒤 화면 그림을 남긴다.
import sys,os,re,json,time,queue,threading,mimetypes,urllib.request,urllib.error
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
name,port,lat,lng=sys.argv[1],int(sys.argv[2]),float(sys.argv[3]),float(sys.argv[4]); W=int(sys.argv[5]) if len(sys.argv)>5 else 393; H=int(sys.argv[6]) if len(sys.argv)>6 else 742
REPO='/home/claude/pinspot-next'; REAL='https://100seounghun.github.io/PinSpot/'; SB='https://gvdhlsuhnvwgbrirgodw.supabase.co'; SRV='http://127.0.0.1:8787'; K=1.5
CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'*'}
Q=queue.Queue(); places=json.load(open('/tmp/pu/places.json')) if os.path.exists('/tmp/pu/places.json') else {}
pw=sync_playwright().start(); IOS=os.environ.get('ENG')=='ios'; b=(pw.webkit if IOS else pw.chromium).launch()
ctx=b.new_context(viewport={'width':W,'height':H},has_touch=True,is_mobile=True,device_scale_factor=K,**({'user_agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'} if os.environ.get('ENG')=='ios' else {}),locale='ko-KR',timezone_id='Asia/Seoul',geolocation={'latitude':lat,'longitude':lng,'accuracy':18},permissions=['geolocation'])
notes=[]; fc=[None]; n=[0]
lg=open(f'/tmp/pu/log/{name}.log','a',buffering=1)
def patch(rel,s):
    if rel.endswith('js/10-demo.js'):   # 데모 완전히 끄기(출시 때와 같게)
        for f in ('function _demoNearFest(){','function addFestivalStoryDemos(){','function ensureDemoPosts(){'):
            assert f in s,f; s=s.replace(f,f+' return;',1)
        s=re.sub(r'(function addDemo\([^)]*\)\{)',r'\1 return;',s,count=1); s=s.replace('const DEMO_REAL=true','const DEMO_REAL=false')
    if rel.endswith('js/01-core.js'): s=s.replace('const _EVENTS_DEMO = EVENTS.slice();','EVENTS=[]; const _EVENTS_DEMO = [];',1); assert 'EVENTS=[];' in s
    return s
def serve(route):
    u=route.request.url.split('?')[0].split('#')[0]; rel=u[len(REAL):] or 'index.html'
    if rel.endswith('/'): rel+='index.html'
    f=os.path.join(REPO,rel)
    if not os.path.isfile(f): return route.continue_()
    if rel.endswith('.js'): return route.fulfill(body=patch(rel,open(f,encoding='utf-8').read()),content_type='text/javascript; charset=utf-8')
    route.fulfill(path=f,content_type=mimetypes.guess_type(f)[0] or 'text/plain')
def sb(route):
    rq=route.request
    if rq.method=='OPTIONS': return route.fulfill(status=204,headers=CORS)
    hd={k:v for k,v in rq.headers.items() if k in('authorization','content-type','x-upsert','accept','prefer','apikey')}
    try: r=urllib.request.urlopen(urllib.request.Request(SRV+rq.url[len(SB):],data=rq.post_data_buffer,method=rq.method,headers=hd),timeout=40); st=r.status; body=r.read(); ct=r.headers.get('content-type','application/json')
    except urllib.error.HTTPError as e: st=e.code; body=e.read(); ct=e.headers.get('content-type','application/json')
    except Exception as e: lg.write('SRV '+str(e)+'\n'); return route.abort()
    if st>=400: lg.write(f'{time.strftime("%H:%M:%S")} HTTP {st} {rq.url[len(SB):][:90]} {body[:200]!r} req={(rq.post_data or "")[:160] if "json" in hd.get("content-type","") else ""}\n')
    route.fulfill(status=st,headers={**CORS,'content-type':ct},body=body)
def oauth(route):
    from urllib.parse import urlparse,parse_qs
    u=urlparse(route.request.url); q={k:v[0] for k,v in parse_qs(u.query).items()}; kk='kauth' in u.netloc
    if not q.get('redirect_uri'): return route.fulfill(status=204,body='')
    to=q['redirect_uri']+(f"?code=ka_{name}&state={q.get('state','')}" if kk else f"#id_token=gg_{name}&state={q.get('state','')}")
    no=q['redirect_uri']+(f"?error=access_denied&state={q.get('state','')}" if kk else f"#error=access_denied&state={q.get('state','')}")
    nm='카카오' if kk else '구글'
    route.fulfill(content_type='text/html; charset=utf-8',body=f'<meta name=viewport content="width=device-width"><body style="font-family:sans-serif;text-align:center;padding-top:160px"><h2>{nm} 로그인</h2><p>(진짜 {nm} 화면 대신 나오는 연습 화면)</p><p><a style="display:block;margin:30px;padding:16px;background:#fee500;color:#000;text-decoration:none;border-radius:8px" href="{to}">동의하고 계속하기</a><p><a href="{no}">취소</a>')
def tour(route): route.abort()
ctx.route(re.compile(r'^https://100seounghun\.github\.io/PinSpot/.*'),serve); ctx.route(re.compile(r'^https://gvdhlsuhnvwgbrirgodw\.supabase\.co/.*'),sb)
ctx.route(re.compile(r'^https://(kauth\.kakao\.com|accounts\.google\.com)/.*'),oauth); ctx.route(re.compile(r'^https://apis\.data\.go\.kr/.*'),tour)
p=None; cdp=None
def hook(pg):
    pg.on('pageerror',lambda e: lg.write(time.strftime('%H:%M:%S')+' ERR '+(getattr(e,'stack',None) or str(e))[:600]+'\n'))
    pg.on('filechooser',lambda c: (fc.__setitem__(0,c),notes.append('휴대폰의 사진 고르기 창이 열렸다 → photo 명령으로 사진을 고른다')))
    pg.on('dialog',lambda d: (notes.append('브라우저 창: '+d.message),d.accept()))
def newpage(pg):
    if p is None or pg==p: return
    try: pg.wait_for_timeout(600); notes.append('앱 밖의 새 창이 열렸다: '+pg.url[:160]+' (닫고 앱으로 돌아옴)'); pg.close()
    except Exception: pass
p=ctx.new_page(); cdp=None if IOS else ctx.new_cdp_session(p); hook(p); ctx.on('page',lambda pg: notes.append('__new__') if pg!=p else None)
def tidy():
    if '__new__' in notes:
        notes[:]=[x for x in notes if x!='__new__']
        for pg in list(ctx.pages):
            if pg!=p: newpage(pg)
def shot():
    n[0]+=1; f=f'/tmp/pu/shots/{name}_{n[0]:03d}.png'; p.screenshot(path=f); return f
IOSJS='''([t,pts])=>{const W=window;const ids=pts.map((p,i)=>p.id||i);
 const mk=(el,p,i)=>{const o={identifier:ids[i],target:el,clientX:p.x,clientY:p.y,pageX:p.x,pageY:p.y,screenX:p.x,screenY:p.y,radiusX:5,radiusY:5,force:1};try{return new Touch(o)}catch(e){return document.createTouch?document.createTouch(window,el,ids[i],p.x,p.y,p.x,p.y):o}};
 const fire=(el,ty,l)=>{let e;const c={bubbles:true,cancelable:true,composed:true,touches:l,targetTouches:l,changedTouches:l.length?l:(W.__tl||[])};try{e=new TouchEvent(ty,c)}catch(_){e=new Event(ty,c);for(const k of ['touches','targetTouches','changedTouches'])Object.defineProperty(e,k,{value:c[k]})}el.dispatchEvent(e);return e.defaultPrevented};
 const pe=(el,ty,p,i)=>el.dispatchEvent(new PointerEvent(ty,{bubbles:true,cancelable:true,composed:true,pointerId:10+i,pointerType:'touch',isPrimary:i===0,clientX:p.x,clientY:p.y,button:0,buttons:ty==='pointerup'?0:1}));
 if(t==='touchStart'){W.__te=document.elementFromPoint(pts[0].x,pts[0].y)||document.body;W.__lp=pts;W.__ax=null;W.__pc=false;pts.forEach((p,i)=>pe(W.__te,'pointerdown',p,i));W.__tl=pts.map((p,i)=>mk(W.__te,p,i));fire(W.__te,'touchstart',W.__tl);return}
 const el=W.__te; if(!el) return;
 if(t==='touchMove'){const l=pts.map((p,i)=>mk(el,p,i));const dx=W.__lp[0].x-pts[0].x,dy=W.__lp[0].y-pts[0].y;if(!W.__ax&&(Math.abs(dx)+Math.abs(dy)>3))W.__ax=Math.abs(dx)>Math.abs(dy)?'x':'y';if(!W.__pc)pts.forEach((p,i)=>pe(el,'pointermove',p,i));const no=fire(el,'touchmove',l);W.__tl=l;
  if(!no&&pts.length===1&&W.__ax){let q=el;while(q&&q!==document.documentElement){const c=getComputedStyle(q);if(c.touchAction==='none')break;const v=W.__ax==='x'?c.overflowX:c.overflowY;const big=W.__ax==='x'?q.scrollWidth>q.clientWidth+2:q.scrollHeight>q.clientHeight+2;if(/auto|scroll/.test(v)&&big){if(!W.__pc){W.__pc=true;pe(el,'pointercancel',pts[0],0)}q.style.scrollSnapType='none';W.__sc=q;q.scrollBy(W.__ax==='x'?dx:0,W.__ax==='y'?dy:0);break}q=q.parentElement}}
  W.__lp=pts;return}
 if(!W.__pc)W.__lp.forEach((p,i)=>pe(el,'pointerup',p,i));fire(el,'touchend',[]);if(W.__sc){W.__sc.style.scrollSnapType='';W.__sc=null}W.__te=null}'''
def touch(t,pts):
    if IOS: p.evaluate(IOSJS,[t,pts]); return
    cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':pts})
def do(c):
    a=c['a']; x=c.get('x',0)/K; y=c.get('y',0)/K
    if a=='open': p.goto(c['url']); p.wait_for_timeout(3500)
    elif a=='look': p.wait_for_timeout(200)
    elif a=='tap': p.touchscreen.tap(x,y); p.wait_for_timeout(1100)
    elif a=='dtap': p.touchscreen.tap(x,y); p.wait_for_timeout(90); p.touchscreen.tap(x,y); p.wait_for_timeout(1000)
    elif a=='long': touch('touchStart',[{'x':x,'y':y}]); p.wait_for_timeout(750); touch('touchEnd',[]); p.wait_for_timeout(700)
    elif a=='drag':
        x2=c['x2']/K; y2=c['y2']/K; slow=c.get('slow'); touch('touchStart',[{'x':x,'y':y}]); p.wait_for_timeout(450 if slow else 10); N=22 if slow else 11
        for i in range(1,N+1): touch('touchMove',[{'x':x+(x2-x)*i/N,'y':y+(y2-y)*i/N}]); p.wait_for_timeout(16)
        if slow: p.wait_for_timeout(160)
        touch('touchEnd',[]); p.wait_for_timeout(900)
    elif a=='pinch':
        d=c['d']; 
        for i in range(0,13):
            r=(40+d*i/12)/K if d>0 else (40-d*(12-i)/12)/K
            touch('touchStart' if i==0 else 'touchMove',[{'x':x-r,'y':y,'id':0},{'x':x+r,'y':y,'id':1}]); p.wait_for_timeout(16)
        touch('touchEnd',[]); p.wait_for_timeout(800)
    elif a=='type':
        for i,l in enumerate(c['t'].split('\n')):
            if i: p.keyboard.press('Enter')
            p.keyboard.type(l,delay=18)
        p.wait_for_timeout(900)
    elif a=='erase':
        for _ in range(c['n']): p.keyboard.press('Backspace')
        p.wait_for_timeout(500)
    elif a=='enter': p.keyboard.press('Enter'); p.wait_for_timeout(1500)
    elif a=='back':
        if not p.evaluate("()=>typeof _backStack!=='undefined'?_backStack.length:0") and 'test/' in p.url: notes.append('더 뒤로 갈 곳이 없다(여기서 뒤로가기를 누르면 앱이 닫힌다)')
        else: p.evaluate("()=>{history.back()}"); p.wait_for_timeout(900)
    elif a=='photo':
        if not fc[0]: notes.append('사진 고르기 창이 안 열려 있다')
        else: fc[0].set_files([f'/tmp/pu/photos/{z}.jpg' for z in c['f']]); fc[0]=None; p.wait_for_timeout(2500)
    elif a=='go': q=places[c['to']]; ctx.set_geolocation({'latitude':q[0],'longitude':q[1],'accuracy':18}); p.wait_for_timeout(1500); notes.append(f"{c['to']}(으)로 걸어갔다")
    elif a=='wait': p.wait_for_timeout(min(20,c['s'])*1000)
    elif a=='reopen': p.goto('about:blank'); p.goto(REAL+'test/'); p.wait_for_timeout(5500)
    elif a=='js': return {'r':p.evaluate(c['c'])}
    tidy(); r={'shot':shot(),'note':notes[:]}; notes.clear(); return r
class HH(BaseHTTPRequestHandler):
    def log_message(s,*a): pass
    def do_POST(s):
        c=json.loads(s.rfile.read(int(s.headers['content-length']))); ev=threading.Event(); box={}; Q.put((c,ev,box)); ev.wait(120)
        d=json.dumps(box.get('r',{'err':'늦음'}),ensure_ascii=False).encode(); s.send_response(200); s.end_headers(); s.wfile.write(d)
threading.Thread(target=ThreadingHTTPServer(('127.0.0.1',port),HH).serve_forever,daemon=True).start(); print('ready',name,flush=True)
while True:
    try: c,ev,box=Q.get_nowait()
    except queue.Empty:
        try: p.wait_for_timeout(120)
        except Exception as e: lg.write('LOOP '+str(e)[:200]+'\n'); time.sleep(.5)
        continue
    try: lg.write(time.strftime('%H:%M:%S')+' > '+json.dumps(c,ensure_ascii=False)[:200]+'\n'); box['r']=do(c)
    except Exception as e: box['r']={'err':str(e)[:300]}
    ev.set()
