# 화면마다 '보이는 누를 수 있는 것'을 하나씩 손가락으로 눌러 보고, 누르기 전·후가 똑같은 것(눌러도 아무 일 없음)을 찾는다(12-27 밤).
#  쓰는 법:  python3 tools/build_preview.py && python3 tools/qa_crawl.py            (화면 25가지, 20~25분)
#            python3 tools/qa_crawl.py '장소 화면' '설정'                            (이름에 그 말이 든 화면만)
#  · 누르기 전·후를 화면 글자·열린 창·뒤로가기 수·켜짐 표시 수·지도 가운데와 크기·스크롤·커서 자리로 견준다.
#  · 한 번 눌러 본 것(같은 종류·같은 글자)은 다른 화면에서 또 누르지 않는다.
#  · '★ 눌러도 그대로'가 나오면 사람이 한 번 본다 — 이미 골라진 칸을 또 누른 것 같은 당연한 경우도 섞여 나온다.
import sys, os, json, hashlib, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qa_user import *
SIG = """()=>{
  const vis=e=>e&&e.getClientRects().length;
  const T=e=>e?(e.innerText||'').replace(/\\s+/g,' '):'';
  const scr=document.querySelector('.scr.active');
  const ovs=[...document.querySelectorAll('.overlay.on')];
  const extra=['userProf','chatView','mapOptRow','mapOptPanel','mkAddPop','stRoot','imgViewer','locPrompt','srchAc'].map(id=>{const e=document.getElementById(id); return e&&vis(e)&&(e.id!=='userProf'||e.classList.contains('open'))&&(e.id!=='chatView'||e.classList.contains('open'))?id+':'+T(e).slice(0,3000):''}).join('|');
  const ask=document.querySelector('.ui-ask .ua-box');
  const pop=document.querySelector('.mk-pop, .mk-pop-wrap, #mkPop');
  const flags=[...document.querySelectorAll('.on,.active,.liked,.saved,.following,.dim,.open')].filter(vis).map(e=>(e.id||'')+(e.className.baseVal??e.className)+(e.innerText||'').slice(0,12)).join('~')+[...document.querySelectorAll('#stTrack .st-stk')].map(e=>e.style.cssText).join(';')+(typeof selEdit!=='undefined'?JSON.stringify(selEdit.map(m=>[m.st,m.pov,(m.stks||[]).length,m.card&&m.card.bg])):'');
  let mc=''; try{ const c=_SM&&_SM.map&&_SM.map.getCenter(); if(c) mc=c.getLat().toFixed(4)+','+c.getLng().toFixed(4)+'/'+_SM.map.getLevel(); }catch(e){}
  let pm=''; try{ const c=profMapObj&&profMapObj.getCenter(); if(c) pm=c.getLat().toFixed(4)+','+c.getLng().toFixed(4); }catch(e){}
  let um=''; try{ const c=uprofMapObj&&uprofMapObj.getCenter(); if(c) um=c.getLat().toFixed(4)+','+c.getLng().toFixed(4); }catch(e){}
  const st=[...document.querySelectorAll('.scr.active, .overlay.on .m-body, #userProf, #chatMsgs')].map(e=>Math.round(e.scrollTop)).join(',');
  const hs=[...document.querySelectorAll('.hp-cards, .pc-imgs, .pc-slider')].filter(vis).slice(0,12).map(e=>Math.round(e.scrollLeft)).join(',');
  const pinsN=document.querySelectorAll('.pinmk, .checkin-pop, .map-bub').length;
  const mh=[...document.querySelectorAll('[id$="MapWrap"], .srch-map-wrap')].filter(vis).map(e=>Math.round(e.getBoundingClientRect().height)).join(',');
  return JSON.stringify({scr:scr?scr.id:'', txt:T(scr).slice(0,6000), ov:ovs.map(o=>o.id+':'+T(o).slice(0,3000)).join('|'), extra, ask:T(ask), pop:pop&&vis(pop)?T(pop):'', flags, mc, pm, um, st, hs, pinsN, mh,
    toast:(window._tl||[]).splice(0).join('|'), back:typeof _backStack!=='undefined'?_backStack.length:0, ae:(document.activeElement&&document.activeElement.id)||document.activeElement.tagName, tab:typeof CURTAB!=='undefined'?CURTAB:'',
    bars:document.body.className, pages:0});
}"""
LIST = """(root)=>{const out=[],W=innerWidth,H=innerHeight; const q=root?document.querySelector(root):document.body; if(!q) return out;
  q.querySelectorAll('button,a,[onclick],input,textarea,[role=button],.s-switch').forEach(e=>{const r=e.getBoundingClientRect(); if(r.width<4||r.height<4||r.bottom<2||r.top>H-2||r.right<2||r.left>W-2) return;
    const cs=getComputedStyle(e); if(cs.visibility==='hidden'||cs.display==='none'||+cs.opacity<0.05||cs.pointerEvents==='none') return;
    const cx=Math.min(W-2,Math.max(2,r.left+r.width/2)), cy=Math.min(H-2,Math.max(2,r.top+r.height/2)); const t=document.elementFromPoint(cx,cy);
    if(!t||!(e===t||e.contains(t)||t.contains(e))) return;
    if(t!==e && t.contains(e)) return;
    const lab=(e.getAttribute('aria-label')||e.innerText||e.placeholder||e.title||'').trim().replace(/\\s+/g,' ').slice(0,22);
    const key=e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className?'.'+e.className.split(' ')[0]:'')+'"'+lab+'"';
    out.push({key, x:Math.round(cx), y:Math.round(cy)}); });
  // 안쪽 요소가 같은 자리면 하나만
  const seen=new Set(); return out.filter(o=>{const k=o.x+','+o.y; if(seen.has(k)) return false; seen.add(k); return true;});
}"""
class Crawl:
    def __init__(s): s.a=None; s.results=[]; s.done=set()
    def fresh(s):
        if s.a: s.a.close()
        m=os.environ.get('CRAWL_MODE','prev'); s.a=App(m, tour='off' if m=='prev' else 'cache'); s.a.open(); s.a.wait(2600)   # CRAWL_MODE=real QA_TEST=login → 시험용(test/)을 로그인한 채로 눌러 본다(12-30)
    def sig(s):
        d=json.loads(s.a.js(SIG)); d['pages']=len(s.a.ctx.pages); return d
    def same(s,x,y, ignore=('toast',)):
        return all(x[k]==y[k] for k in x if k not in ignore)
    def run(s, name, setup, root=None, skip=(), limit=40, dedupe=True):
        s.fresh()
        try: setup(s.a)
        except Exception as e: print(f'[{name}] 준비 실패: {e}'); return
        s.a.wait(500); base=s.sig(); items=s.a.js(LIST, root)
        print(f'■ {name}: 누를 것 {len(items)}개', flush=True)
        n=0
        for it in items:
            if any(k in it['key'] for k in skip): continue
            if dedupe and it['key'] in s.done: continue
            if n>=limit: break
            n+=1; s.done.add(it['key'])
            # 자리 확인(같은 자리·같은 요소인지)
            cur=s.a.js(LIST, root); m=[c for c in cur if c['key']==it['key']]
            if not m:
                s.fresh(); setup(s.a); s.a.wait(500); cur=s.a.js(LIST, root); m=[c for c in cur if c['key']==it['key']]
                if not m: print('   (다시 못 찾음)', it['key']); continue
            it=m[0]; b0=s.sig()
            s.a.tapxy(it['x'],it['y'],wait=750); a1=s.sig()
            changed=[k for k in a1 if a1[k]!=b0[k]]
            if not changed or changed==['toast'] and not a1['toast']:
                print(f"   ★ 눌러도 그대로: {it['key']} @({it['x']},{it['y']})", flush=True); s.results.append((name,it['key'],it['x'],it['y']))
            # 되돌리기
            ok=False
            for _ in range(5):
                if a1['ask']: s.a.tap('.ui-ask .ua-no',quiet=True); s.a.wait(350)
                c=s.sig()
                if s.same(c,base,ignore=('toast','flags','pinsN','mc','pm','um','ae','hs','bars')) : ok=True; break
                if c['back']>base['back']: s.a.js("()=>history.back()"); s.a.wait(550); a1=s.sig(); continue
                break
            if len(s.a.ctx.pages)>1:
                for p in s.a.ctx.pages[1:]: p.close()
            if not ok:
                s.fresh(); setup(s.a); s.a.wait(400)
C=Crawl()
def home(a): pass
def home_scrolled(a):
    for _ in range(3): a.swipe(200,600,dy=-420,hold=120,wait=300)
def detail(a):
    a.tap('#feedWrap [id^="pc-"] .pc-acts .act-btn[aria-label^="댓글"]',wait=900)
def search0(a): a.tap('#tb-search',wait=900)
def search_typed(a):
    a.tap('#tb-search',wait=900); a.tap('#srchInp',wait=400); a.type('역 앞'); a.wait(1300)
def place(a):
    search_typed(a); a.tap('#srchAc > *:has-text("역 앞 광장")',wait=1500)
def profile(a): a.tap('#tb-profile',wait=1200)
def profile_ck(a): a.tap('#tb-profile',wait=1200); a.tap('#s-profile .ps-opt >> nth=1',wait=800)
def profile_sv(a): a.tap('#tb-profile',wait=1200); a.tap('#s-profile .ps-opt >> nth=2',wait=800)
def uprof(a):
    sel=a.js("""()=>{const c=[...document.querySelectorAll('#feedWrap > [id^="pc-"]')].find(c=>{const p=S.posts().find(x=>x.id===c.id.slice(3)); return p&&p.uid!==ME.id}); return '#'+c.id+' .pc-user'}""")
    a.bring(sel, top=330); a.tap(sel+' .av',wait=1300)
def messages(a): a.tap('#tb-messages',wait=1000)
def chat(a): a.tap('#tb-messages',wait=1000); a.tap('#dmListWrap .dm-item',wait=900)
def alerts(a): a.tap('#bellBtn',wait=900)
def alerts2(a): a.tap('#bellBtn',wait=900); a.tap('#ntfSubActivity',wait=600)
def settings(a): a.tap('#settingsBtn',wait=900)
def plus(a): a.tap('#tb-post',wait=700)
def mk1(a): a.tap('#tb-post',wait=700); a.tap('.mk-pop-opt:has-text("핀")',wait=1300)
def mk2(a): mk1(a); a.tap('#mkNext',wait=1200)
def mk3(a): mk2(a); a.tap('#stNextBtn',wait=1400)
def mkm1(a): a.tap('#tb-post',wait=700); a.tap('.mk-pop-opt:has-text("모먼트")',wait=1300)
def ckin(a): a.tap('#homeCkBtn',wait=1500)
def mapopt(a): a.tap('#homeMapWrap .map-opt-btn',wait=700)
def mappanel(a): mapopt(a); a.tap('#mapOptRow .mo-rb[aria-label*="지도 설정"]',wait=800)
def share(a):
    a.js("()=>{const c=document.querySelector('#feedWrap > [id^=\"pc-\"] .act-share'); c.scrollIntoView({block:'center'})}"); a.wait(400); a.tap('#feedWrap > [id^="pc-"] .act-share',wait=800)
def hotsub(a):
    a.js("()=>{const s=document.querySelector('#feedWrap .hp-sec[data-hot] .hp-more'); s.scrollIntoView({block:'center'})}"); a.wait(500); a.tap('#feedWrap .hp-sec[data-hot] .hp-more',wait=1400)
# 12-28에 생긴 화면: 사진을 넣은 꾸미기의 묶음마다, 스티커 종류마다, 올린 글 고치기
IMG=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','data','stk','cat.webp')
def withph(a): mk2(a); a.p.set_input_files('input[type=file][multiple]',[IMG]); a.wait(1600)
def tool(t): return lambda a:(withph(a), a.tap(f'#stTools button:has-text("{t}")',wait=700))
def stk(t): return lambda a:(tool('스티커')(a), a.tap(f'.stk-cats button:has-text("{t}")',wait=600))
def pov(a): stk('1인칭')(a); a.tap('[data-pov=thumb]',wait=600)
def mypost(a): withph(a); a.tap('#stNextBtn',wait=1500); a.tap('#subBtn',wait=2600)
def mymenu(a): mypost(a); a.tap('.pc-own',wait=700)
def edit(a): mymenu(a); a.tap('#pmBody .s-row >> nth=0',wait=1300)
def edit_ph(a): edit(a); a.tap('.mk-sum-prev',wait=1200)
def edit_loc(a): edit(a); a.tap('.mk-sum-loc',wait=1200)
def edit_vis(a): edit(a); a.tap('.mk-opt >> nth=0',wait=700)
which=sys.argv[1:]
plan=[('홈(맨 위)',home,None,()),('홈(내린 뒤)',home_scrolled,None,()),('게시물 상세',detail,'#mo-detail',()),('검색 첫 화면',search0,None,()),('검색 목록',search_typed,None,()),('장소 화면',place,None,()),
 ('내 프로필',profile,None,()),('내 프로필 체크인',profile_ck,None,()),('내 프로필 저장',profile_sv,None,()),('다른 사람 프로필',uprof,'#userProf',()),('메시지 목록',messages,None,()),('채팅',chat,'#chatView',()),
 ('알림(주변)',alerts,'#mo-alerts',()),('알림(내 활동)',alerts2,'#mo-alerts',()),('설정',settings,'#mo-settings',('계정 삭제','데이터 초기화')),('+ 팝업',plus,None,()),('글쓰기 ①',mk1,'#s-post',()),('글쓰기 ②',mk2,'#stRoot',()),('글쓰기 ③',mk3,'#s-post',()),
 ('모먼트 ①',mkm1,'#s-post',()),('체크인 창',ckin,'#mo-checkin',()),('지도 점 세 개',mapopt,'#homeMapWrap',()),('지도 설정 창',mappanel,'#mapOptPanel',()),('공유 창',share,'#mo-share',()),('HOT 더보기',hotsub,None,()),
 ('꾸미기 필터',tool('필터'),'#stRoot',()),('꾸미기 보정',tool('보정'),'#stRoot',()),('꾸미기 자르기',tool('자르기'),'#stRoot',()),('꾸미기 스티커 그림',tool('스티커'),'#stRoot',()),('꾸미기 스티커 소리',stk('소리'),'#stRoot',()),('꾸미기 스티커 핀스팟',stk('핀스팟'),'#stRoot',()),('꾸미기 스티커 장소',stk('장소'),'#stRoot',()),('꾸미기 1인칭',pov,'#stRoot',()),
 ('내 글 메뉴',mymenu,'#mo-postmenu',()),('글 고치기',edit,'#s-post',()),('글 고치기 사진',edit_ph,'#stRoot',()),('글 고치기 위치',edit_loc,'#s-post',()),('글 고치기 공개 범위',edit_vis,'#mo-mkopt',())]
t0=time.time()
for name,fn,root,skip in plan:
    if which and not any(w in name for w in which): continue
    try: C.run(name,fn,root,skip)
    except Exception as e: print(f'[{name}] 오류: {str(e)[:200]}')
print('\n=== 눌러도 그대로였던 것 ===')
for r in C.results: print(' ',r)
print('걸린 시간(초):', int(time.time()-t0))
if C.a: print('페이지 오류:', C.a.errs); C.a.close()
