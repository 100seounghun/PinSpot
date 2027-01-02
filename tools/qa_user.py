# 사용자처럼 누르는 점검 도구(12-27 밤) — 손가락 누름(touch)·밀기(CDP 터치 제스처)·휴대폰 뒤로가기만으로 길을 걷고, 화면 그림을 남긴다.
#  함수(openDetail 등)를 직접 부르지 않는다 — 그래야 '가려져서 못 누르는 버튼'·'누름이 다른 데로 넘어가는 것'·'헛도는 뒤로가기'가 잡힌다.
#  쓰는 법(파이썬에서):
#     import sys; sys.path.insert(0,'tools'); from qa_user import *
#     a=App('prev'); a.open()            # 미리보기(.preview/index.html — 먼저 python3 tools/build_preview.py). 진짜 카카오 지도·검색은 App('real')
#     a.bring('#pc-dn_1'); T(a,'#pc-dn_1 .pc-img','글 사진', shot='s1'); backwalk(a); a.close()
#  · App('real') = 실제 주소를 열되 앱 파일은 이 저장소 것으로 바꿔 끼운다(올리기 전 코드로 진짜 카카오를 본다)
#  · tour='cache'(기본): 관광공사 요청은 같은 주소면 한 번만 실제로 받고 그 뒤엔 받아 둔 것을 돌려준다(하루 요청 수 아끼기). 'off' = 막기(견본 축제로 보임)
from playwright.sync_api import sync_playwright
import re, json, os, time, mimetypes
REPO=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT=os.environ.get('QA_OUT','/tmp/qa2/shots'); os.makedirs(OUT,exist_ok=True)
REAL='https://100seounghun.github.io/PinSpot/'
HOME=(37.50747,126.71112)   # 부평금호타운 105동
class App:
    def __init__(s, mode='prev', w=393, h=742, loc=HOME, acc=20, dpr=2, geo=True, tour='cache'):
        s.mode=mode; s.w=w; s.h=h; s.loc=loc; s.errs=[]; s.logs=[]
        s.pw=sync_playwright().start(); s.b=s.pw.chromium.launch()
        kw=dict(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,device_scale_factor=dpr,locale='ko-KR',timezone_id='Asia/Seoul')
        if geo: kw.update(geolocation={'latitude':loc[0],'longitude':loc[1],'accuracy':acc},permissions=['geolocation'])
        s.ctx=s.b.new_context(**kw); s.p=s.ctx.new_page(); s.cdp=s.ctx.new_cdp_session(s.p)
        s.p.on('pageerror',lambda e: s.errs.append(str(e)[:300]))
        s.p.on('console',lambda m: s.logs.append(m.type+': '+m.text[:200]) if m.type in('error','warning') else None)
        # 관광공사 자료: 같은 주소는 한 번만 실제로 받고 그 뒤엔 받아 둔 것을 돌려준다(하루 요청 수를 아끼려고). tour='off'면 아예 막는다(견본 축제로 보임)
        import hashlib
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
        s.p.route(re.compile(r'^https://apis\.data\.go\.kr/.*'), tourroute)
        if mode=='real':
            def serve(route, req=None):
                u=route.request.url.split('?')[0]; rel=u[len(REAL):] or 'index.html'
                f=os.path.join(REPO,rel)
                if rel.endswith('19-login.js') and os.path.isfile(f):   # 둘러보기는 점검할 때만(1-2에 앱에서 없앰) — 주소의 ?r=qa는 js/16-messages.js가 먼저 지워서 여기서 켠다
                    return route.fulfill(body=re.sub(r'const AU_GUEST=[^;]+;','const AU_GUEST=true;',open(f,encoding='utf-8').read()), content_type='text/javascript; charset=utf-8')
                if rel.endswith('test/js/10-demo.js') and os.environ.get('QA_DEMO')!='off' and os.path.isfile(f):   # 시험용은 데모를 꺼 두었다(1-2) — 점검은 켠 채로
                    return route.fulfill(body=open(f,encoding='utf-8').read().replace('const DEMO_REAL=false;','const DEMO_REAL=true;'), content_type='text/javascript; charset=utf-8')
                if os.path.isfile(f): route.fulfill(path=f, content_type=mimetypes.guess_type(f)[0] or 'text/plain')
                else: route.continue_()
            s.p.route(re.compile(r'^https://100seounghun\.github\.io/PinSpot/.*'), serve)
    def open(s, start=True, wait=2500):
        test=os.environ.get('QA_TEST') if s.mode!='prev' else None   # QA_TEST=guest|login → 시험용(test/index.html)을 둘러보기로 / 연습 계정으로 로그인한 채로 연다(먼저 python3 tools/build_test.py)
        s.p.goto('file://'+REPO+'/.preview/index.html' if s.mode=='prev' else REAL+('test/index.html?r=qa' if test else '?r=qa')); s.p.wait_for_timeout(wait)
        if test:
            s.tap('text="먼저 둘러볼게요"',quiet=True); s.p.wait_for_timeout(1500); s.start()
            if test=='login':
                s.js("()=>{ S.s('acct',{practice:true,kind:(AU_KINDS.find(k=>!k.ready)||{}).k||'kakao',name:'승훈',real:'백승훈',uid:ME.id}); }")
                s.p.reload(); s.p.wait_for_timeout(7000)
        s.js("()=>{ if(typeof toast==='function'&&!window._tlh){ window._tlh=1; const _t=window.toast; window.toast=function(m){ (window._tl=window._tl||[]).push(String(m)); return _t.apply(this,arguments); }; } }")
        if start: s.start()
    def start(s):
        # 처음 화면의 [시작하기] 버튼을 사용자처럼 누른다
        b=s.p.query_selector('#locPrompt .btn-pri')
        if b and b.is_visible(): s.tap('#locPrompt .btn-pri'); s.p.wait_for_timeout(4500 if s.mode=='real' else 2500)
    def js(s, code, arg=None): return s.p.evaluate(code, arg)
    def wait(s, ms=400): s.p.wait_for_timeout(ms)
    def el(s, sel, nth=0):
        loc=s.p.locator(sel); n=loc.count()
        vis=[i for i in range(n) if loc.nth(i).is_visible()]
        if not vis: return None
        return loc.nth(vis[min(nth,len(vis)-1)])
    def tap(s, sel, nth=0, wait=450, pos=None, quiet=False):
        """보이는 요소의 가운데를 손가락으로 누른다. 다른 것에 가려져 있으면 알려 준다."""
        e=s.el(sel,nth)
        if not e:
            if not quiet: print('  [없음/안 보임]', sel)
            return False
        try: e.scroll_into_view_if_needed(timeout=1500)
        except Exception: pass
        bb=e.bounding_box()
        if not bb: print('  [크기 없음]',sel); return False
        x=bb['x']+(bb['width']/2 if not pos else pos[0]); y=bb['y']+(bb['height']/2 if not pos else pos[1])
        hit=e.evaluate("(el,[x,y])=>{const t=document.elementFromPoint(x,y); if(!t) return 'none'; return (el===t||el.contains(t)||t.contains(el))?'':(t.id?('#'+t.id):t.className&&t.className.baseVal===undefined?('.'+String(t.className).split(' ')[0]):t.tagName)}",[x,y])
        if hit and not quiet: print(f'  [가려짐] {sel} ← {hit} @({x:.0f},{y:.0f})')
        s.p.touchscreen.tap(x,y); s.p.wait_for_timeout(wait); return True
    def tapxy(s,x,y,wait=450): s.p.touchscreen.tap(x,y); s.p.wait_for_timeout(wait)
    def text(s, txt, nth=0, **k): return s.tap(f'text="{txt}"', nth, **k)
    def swipe(s, x, y, dx=0, dy=0, steps=14, ms=14, wait=600, hold=0):
        """손가락을 (x,y)에 대고 dx,dy만큼 민다(왼쪽으로 넘기기 = dx<0, 위로 밀어 내리기 = dy<0). hold>0이면 떼기 전에 잠깐 멈춰 튕김(관성) 없이."""
        s.cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
        for i in range(1,steps+1):
            s.cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+dx*i/steps,'y':y+dy*i/steps}]}); s.p.wait_for_timeout(ms)
        if hold: s.p.wait_for_timeout(hold)
        s.cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); s.p.wait_for_timeout(wait)
    def longpress(s,x,y,ms=700,wait=400):
        s.cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]}); s.p.wait_for_timeout(ms)
        s.cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); s.p.wait_for_timeout(wait)
    def back(s, wait=500, force=False):
        # 휴대폰 뒤로가기. 쌓인 것이 없으면(누르면 앱에서 나가는 자리) 누르지 않고 알려 준다
        n=s.js("()=>typeof _backStack!=='undefined'?_backStack.length:0")
        if not n and not force: print('  (뒤로갈 곳 없음 — 여기서 뒤로가기는 앱 나가기)'); return False
        s.js("()=>history.back()"); s.p.wait_for_timeout(wait); return True
    def type(s, txt, delay=30): s.p.keyboard.type(txt, delay=delay); s.p.wait_for_timeout(200)
    def shot(s, name, full=False):
        f=f'{OUT}/{name}.png'; s.p.screenshot(path=f, full_page=full); return f
    def state(s):
        return s.js("""()=>{const v=e=>e&&e.offsetParent!==null;
          const scr=[...document.querySelectorAll('.scr.active')].map(e=>e.id).join(',');
          const ov=[...document.querySelectorAll('.overlay.on')].map(e=>e.id).join(',');
          const tt=(window._tl||[]).splice(0).join(' | ');
          const ask=document.querySelector('.ui-ask .ua-box'); 
          return {tab:typeof CURTAB!=='undefined'?CURTAB:'', scr, ov, toast:tt, ask:ask?ask.innerText.replace(/\\n/g,' / ').slice(0,80):'', back:typeof _backStack!=='undefined'?_backStack.map(b=>b.type+(b.id?':'+b.id:'')).join('>'):'',
            up:document.body.classList.contains('uprof-open')?1:0, sub:typeof _homeSub!=='undefined'&&_homeSub?_homeSub.type||1:''}}""")
    def controls(s, root='body', limit=60):
        """지금 화면에 보이는(화면 안, 가려지지 않은) 누를 수 있는 것 목록"""
        return s.js("""([root,limit])=>{const out=[],W=innerWidth,H=innerHeight;
          const q=document.querySelector(root)||document.body;
          q.querySelectorAll('button,a,[onclick],input,textarea,[role=button]').forEach(e=>{const r=e.getBoundingClientRect(); if(r.width<2||r.height<2||r.bottom<0||r.top>H||r.right<0||r.left>W) return;
            const cs=getComputedStyle(e); if(cs.visibility==='hidden'||cs.display==='none'||+cs.opacity<0.05) return;
            const cx=Math.min(W-1,Math.max(0,r.left+r.width/2)), cy=Math.min(H-1,Math.max(0,r.top+r.height/2)); const t=document.elementFromPoint(cx,cy);
            if(!t||!(e===t||e.contains(t)||t.contains(e))) return;
            const lab=(e.getAttribute('aria-label')||e.innerText||e.placeholder||e.title||'').trim().replace(/\\s+/g,' ').slice(0,26);
            out.push(`${e.tagName.toLowerCase()}${e.id?'#'+e.id:''}${e.className&&typeof e.className==='string'?'.'+e.className.split(' ')[0]:''} "${lab}" ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`);});
          return out.slice(0,limit)}""",[root,limit])
    def close(s):
        try: s.b.close(); s.pw.stop()
        except Exception: pass
def sheet(names, out, cols=4, scale=0.5):
    from PIL import Image
    ims=[Image.open(f'{OUT}/{n}.png') for n in names]; ims=[im.resize((int(im.width*scale),int(im.height*scale))) for im in ims]
    w=max(i.width for i in ims); h=max(i.height for i in ims); rows=(len(ims)+cols-1)//cols
    s=Image.new('RGB',(w*min(cols,len(ims))+ (min(cols,len(ims))-1)*6, h*rows+(rows-1)*6),'#888')
    for i,im in enumerate(ims): s.paste(im,((i%cols)*(w+6),(i//cols)*(h+6)))
    s.save(f'{OUT}/{out}.png'); return f'{OUT}/{out}.png'
def feed_items(a, root='#feedWrap'):
    """피드에 놓인 것들을 순서대로 요약(글 카드·묶음)"""
    return a.js("""(root)=>{const out=[]; const posts=(typeof S!=='undefined')?S.posts():[]; const by={}; posts.forEach(p=>by[p.id]=p);
      const one=(c)=>{ const cl=(typeof c.className==='string'?c.className:'').split(' ');
        if(cl.includes('hp-sec')||cl.includes('hot-sec')||c.querySelector(':scope > .hp-head')){ const tag=(c.querySelector('.hp-tag')||{}).textContent||''; const n=c.querySelectorAll('.hp-slide,.hp-card').length; return 'BUNDLE '+tag+' | '+((c.querySelector('.hp-head')||c).innerText||'').replace(/\\s+/g,' ').slice(0,40)+' | 칸 '+n; }
        const id=c.dataset.id||c.dataset.pid||(c.id||'').replace(/^pc-/,''); const p=by[id];
        if(p) return (p.kind==='moment'?'M':'P')+' '+id+' '+p.uname+(p.here?' ✓':'')+' img'+((p.imgs||[]).length)+(p.tcard?' tcard':'')+' place='+(p.place||'-')+' | '+String(p.txt||'').replace(/\\s+/g,' ').slice(0,26);
        return cl.slice(0,2).join('.')+' | '+(c.innerText||'').replace(/\\s+/g,' ').slice(0,40); };
      const r=document.querySelector(root); if(!r) return 'no '+root; let kids=[...r.children]; if(kids.length===1&&kids[0].children.length>3) kids=[...kids[0].children];
      kids.forEach(c=>out.push(one(c))); return out.join('\\n')}""", root)
def bring(a, sel, top=300, tries=30, x=200):
    """사용자처럼 밀어서 sel이 화면 위쪽(top 근처)에 오게 한다"""
    for _ in range(tries):
        y=a.js("(s)=>{const e=document.querySelector(s); if(!e) return null; return e.getBoundingClientRect().top}", sel)
        if y is None: return False
        d=y-top
        if abs(d)<40: return True
        step=max(-430,min(430,d))
        a.swipe(x, 600 if step>0 else 330, dy=-step, hold=140, wait=350)
    return False
App.bring=bring

def T(a, sel, label='', nth=0, wait=500, shot=None):
    """누르고 → 무슨 일이 생겼는지 한 줄로"""
    ok=a.tap(sel,nth,wait=wait); st=a.state()
    print(f"· {label or sel}: {'' if ok else '(못 누름) '}화면={st['scr']} 창={st['ov'] or '-'} 알림글={st['toast'] or '-'} 뒤로={st['back'] or '-'}{' 프로필판' if st['up'] else ''}{' 확인창:'+st['ask'] if st['ask'] else ''}")
    if shot: a.shot(shot)
    return st

def backwalk(a, maxn=8, label=''):
    """쌓인 뒤로가기를 하나씩 누르며 누를 때마다 화면이 바뀌는지 본다(헛도는 뒤로가기 찾기)"""
    import hashlib
    def sig():
        return hashlib.md5(a.p.screenshot()).hexdigest()
    out=[]
    for i in range(maxn):
        n=a.js("()=>typeof _backStack!=='undefined'?_backStack.length:0")
        if not n: break
        a.wait(350); s0=sig(); st0=a.state()
        a.js("()=>history.back()"); a.wait(750); s1=sig(); st=a.state()
        if st['ask']:
            out.append(f"  뒤로 {i+1}: 확인창 '{st['ask'][:30]}'"); 
            a.tap('.ui-ask .ua-no',quiet=True); a.wait(400); continue
        same=(s0==s1)
        out.append(f"  뒤로 {i+1}: {'★화면 안 바뀜(헛돎)' if same else '바뀜'} → 화면={st['scr']} 창={st['ov'] or '-'} 남은={st['back'] or '-'}")
    print((label+'\n' if label else '')+'\n'.join(out) if out else (label+' (쌓인 뒤로가기 없음)'))
    return out
