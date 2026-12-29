#!/usr/bin/env python3
"""점검 방법 ⑫ — 사람처럼 아무거나 누르며 돌아다니고, 누를 때마다 '화면이 자료와 맞나'를 본다(12-29).
한 걸음마다 보는 것: 글 카드의 하트·댓글·저장 수와 켜짐 = 실제 자료 / 지우거나 숨기거나 차단한 글이 남아 있나 / 묶음·장소 머리·프로필의 수 = 실제 자료 /
뒤로 가면 떠났던 화면·글·높이 그대로인가 / 뒤로가 헛도나 / 창 밖으로 잘린 것 / 오류.
쓰는 법: python3 tools/qa_walk.py 씨앗 걸음수   (같은 씨앗이면 같은 길. 예: python3 tools/qa_walk.py 1 300)"""
import sys, os, random, collections, json; sys.path.insert(0, os.path.dirname(__file__))
from qa_h import App
SEED=int(sys.argv[1]) if len(sys.argv)>1 else 1; STEPS=int(sys.argv[2]) if len(sys.argv)>2 else 300; W=int(os.environ.get('W','393'))
SETUP="""()=>{
 window.__vis=e=>{ if(!e||!e.isConnected) return false; const r=e.getBoundingClientRect(); return r.width>1&&r.height>1&&e.offsetParent!==null; };
 window.__top=()=>{ const o=[...document.querySelectorAll('.overlay.on')].sort((a,b)=>(+getComputedStyle(b).zIndex||0)-(+getComputedStyle(a).zIndex||0))[0]; return o||null; };
 window.__scr=()=>{ const c=document.getElementById('chatView'), u=document.getElementById('userProf'); return (document.querySelector('.scr.active')||{}).id; };
 window.__sig=()=>{ const s=document.querySelector('.scr.active'), u=document.getElementById('userProf'), up=document.body.classList.contains('uprof-open'), box=up?(u.scrollHeight>u.clientHeight+5?u:(u.querySelector('[style*=overflow],.scr,.up-body')||u)):s;
   const tops=[...document.querySelectorAll('.overlay.on')].map(o=>o.id).sort().join(',');
   return {scr:s&&s.id, tab:CURTAB, ov:tops+(tops.includes('mo-detail')?':'+activeDetailPid:''), up:up?(_curUserProf&&_curUserProf.uid):'', place:_placeOpen&&_placeCur?_placeCur.name:'', sub:(_homeSub&&_homeSub.g&&_homeSub.g.key)||'', ssub:_srchSubG?_srchSubG.key:'', step:CURTAB==='post'?_mkStep:0, y:s?Math.round(s.scrollTop):0}; };
 window.__audit=()=>{ const bad=[], num=t=>(t||'').trim(), vis=__vis, posts=new Map(S.posts().map(p=>[p.id,p])), okIds=new Set(S.visiblePosts().map(p=>p.id));
   document.querySelectorAll('[id^="pc-"]').forEach(c=>{ if(!vis(c)||c.closest('#mo-mkprev')) return; const id=c.id.slice(3), p=posts.get(id); if(id==='mkprev') return;
     if(!p){ bad.push('지운 글이 남음 '+id); return; } if(!okIds.has(id)){ bad.push('숨기거나 차단한 글이 남음 '+id); return; }
     const A=c.querySelector('.pc-acts')||c, q=(s)=>A.querySelector(s); const h=[...A.querySelectorAll('.act-btn')].find(b=>(b.getAttribute('onclick')||'').startsWith("toggleLike('"+id));
     if(h){ if(num(h.querySelector('.act-n').textContent)!==_cntTxt(p.likes)) bad.push('하트 수 '+id+' 화면 '+num(h.querySelector('.act-n').textContent)+' 자료 '+p.likes); if(h.classList.contains('liked')!==!!(p.likedBy&&p.likedBy.includes(ME.id))) bad.push('하트 켜짐 '+id); }
     const m=q('.dt-cmt .act-n'); if(m&&num(m.textContent)!==_cntTxt(_visCmts(p).length)) bad.push('댓글 수 '+id+' 화면 '+num(m.textContent)+' 자료 '+_visCmts(p).length);
     const b=q('.bm-btn[data-pid]'); if(b){ if(b.classList.contains('saved')!==!!_postBookmarkOn(p)) bad.push('저장 켜짐 '+id); if(num(b.querySelector('.bm-n').textContent)!==_cntTxt(_postSaves(p))) bad.push('저장 수 '+id+' 화면 '+num(b.querySelector('.bm-n').textContent)+' 자료 '+_postSaves(p)); }
     const n=c.querySelector('.pc-nm'); if(n&&p.uid===ME.id&&n.textContent!==ME.name) bad.push('내 이름이 옛 이름 '+n.textContent); });
   document.querySelectorAll('.hp-sec').forEach(s=>{ if(!vis(s)) return; const k=s.dataset.popular; if(!k) return; const g=_hotPlaceCache[k], r=s.querySelector('.hp-bacts'); if(!g||!r) return; const d=document.createElement('div'); d.innerHTML=_bunActs(k.startsWith('fest:')?'fest':'popular',g); const f=x=>[...x.querySelectorAll('.act-btn')].map(b=>num(b.textContent)+(b.classList.contains('liked')||b.classList.contains('saved')?'*':'')).join('|'); if(f(d)!==f(r)) bad.push('묶음 버튼 줄 '+k+' 화면 '+f(r)+' 자료 '+f(d)); });
   if(_placeOpen&&_placeCur){ const b=document.querySelector('#s-place .ih-pm'); if(vis(b)&&b.classList.contains('on')!==!!isPlaceSaved({placeId:_placeCur.placeId,lat:_placeCur.lat,lng:_placeCur.lng,name:_placeCur.name})) bad.push('장소 핀마크 켜짐 '+_placeCur.name);
     const t=((document.querySelector('#s-place .ih-sub')||{}).innerText||'').match(/게시물 (\\d+)개/), n=new Set([...document.querySelectorAll('#s-place [id^="pc-"]')].map(c=>c.id)).size; if(t&&+t[1]!==n) bad.push('장소 글 수 '+_placeCur.name+' 적힘 '+t[1]+' 카드 '+n); }
   const up=document.body.classList.contains('uprof-open'); if(up&&_curUserProf){ const u=_curUserProf.uid, e=document.getElementById('userProf'), fb=document.getElementById('uprofFollowBtn'); if(vis(fb)&&(fb.textContent.trim()!=='팔로우')!==_uprofFollowed.has(u)) bad.push('팔로우 버튼'); if(isBlocked(u)) bad.push('차단한 사람 프로필이 열려 있음'); const t=(e.innerText.match(/(\\d+)\\s*게시물/)||[])[1], n=_pvPosts(_PV.other).length; if(t&&+t!==n) bad.push('프로필 글 수 '+u+' 적힘 '+t+' 자료 '+n); }
   if(CURTAB==='profile'&&!_placeOpen&&!up){ const e=document.getElementById('s-profile'), t=(e.innerText.match(/(\\d+)\\s*게시물/)||[])[1], n=_pvPosts(_PV.me).length; if(t&&+t!==n) bad.push('내 프로필 글 수 적힘 '+t+' 자료 '+n); }
   const box=__top()?__top().querySelector('.modal')||__top():document.querySelector('.scr.active'); if(box){ box.querySelectorAll('button,.s-row,b,h4').forEach(e=>{ if(!vis(e)||e.closest('.hp-cards,.pc-imgs,.st-thumbs,[class*=scroll],.mk-near,.st-row,.st-panel,.mk-big,#stRoot,.pinmk,[id*=Map]')) return; const r=e.getBoundingClientRect(); if(r.bottom>0&&r.top<innerHeight&&(r.right>innerWidth+3||r.left<-3)){ let p=e.parentElement,sc=false; while(p&&p!==document.body){ const o=getComputedStyle(p).overflowX; if((o==='auto'||o==='scroll')&&p.scrollWidth>p.clientWidth+3&&!p.classList.contains('scr')&&!p.classList.contains('modal')){sc=true;break;} p=p.parentElement; } if(!sc) bad.push('화면 밖으로 잘림 '+(e.id||e.className)+' '+(e.textContent||'').trim().slice(0,20)); } }); }
   if(/undefined|NaN|\\[object|null님/.test((box&&box.innerText)||'')) bad.push('이상한 글자 '+((box.innerText.match(/.{0,15}(undefined|NaN|\\[object|null님).{0,15}/)||[])[0]));
   return [...new Set(bad)]; };
 window.__els=()=>{ const top=__top(), up=document.body.classList.contains('uprof-open'), out=[], seen={}; const pop=document.getElementById('mkPop'), ask=document.querySelector('.ui-ask');
   const SKIP=/reset|초기화|logout|로그아웃|deleteAcc|계정 삭제|_mkPick|onFileIn|카메라|앨범|openMapApp|_openMapApp|kakao|http|홈페이지|길찾기|데모 글|clearDemo|공유하기|navigator|requestNoti|푸시|언어|전체|auPick|Google 계정/;   // auPick·Google = 시험용의 진짜 로그인 버튼(누르면 카카오·구글 화면으로 앱을 떠난다)
   document.querySelectorAll('button,[onclick],a[href],.tb').forEach(e=>{ const r=e.getBoundingClientRect(); if(r.width<8||r.height<8||r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth+1) return; const x=r.left+r.width/2,y=r.top+r.height/2, h=document.elementFromPoint(x,y); if(!h||!(e===h||e.contains(h)||h.contains(e)&&h.closest('[onclick],button')===e)) return;
     const oc=(e.getAttribute('onclick')||''), t=(e.getAttribute('aria-label')||e.innerText||'').trim().replace(/\\s+/g,' ').slice(0,24); if(SKIP.test(oc+' '+t)||e.target==='_blank'||e.tagName==='A'&&!oc) return; const kind=oc.replace(/'[^']*'/g,"''").slice(0,40)||e.id||e.className; out.push({x,y,t,kind}); });
   return out; };
}"""
def main():
    rnd=random.Random(SEED); a=App(mode='real',tour='cache',w=W); a.open(); a.wait(1500); a.js(SETUP)
    a.p.on('dialog',lambda d:d.dismiss())
    a.js("""()=>{ const P=S.g('posts')||S.posts(); for(let i=0;i<4;i++) P.unshift({id:'my'+i,uid:ME.id,uname:ME.name,col:ME.col||'c1',txt:['짧은 글','글이 조금 길어서 두 줄은 되는 글이에요. 오늘 다녀왔는데 정말 좋았어요','가나다라마바사아자차카타파하'.repeat(20),''][i],imgs:i===3||i===1?['https://picsum.photos/id/10/800/800']:[],kind:'pin',lat:LOC.lat+i*.0004,lng:LOC.lng,place:['골목책방 다락','내 가게',null,'이름이 아주아주 길어서 한 줄에 다 안 들어가는 우리 동네 가게 본점'][i],placeId:null,here:i%2===0,ts:Date.now()-(i+1)*36e5,likes:0,likedBy:[],cmts:[],views:0}); S.setPosts(P); tabTap('home'); }"""); a.wait(1500)
    found=collections.OrderedDict(); kinds=collections.Counter(); saved={}; trail=[]; n0=0
    def rep(b,extra=''):
        k=b.split(' ')[0]+' '+b.split(' ')[1] if ' ' in b else b
        key=''.join(c for c in b if not c.isdigit())[:40]
        if key not in found:
            found[key]=1; f=f'/tmp/walk_{SEED}_{len(found)}.png'; a.p.screenshot(path=f); print(f'★ {b} {extra}\n    길: '+' → '.join(trail[-6:])+f'  [{f}]',flush=True)
        else: found[key]+=1
    for i in range(STEPS):
        try:
            L=a.js("()=>_backStack.length"); sig=a.js("()=>__sig()"); act=rnd.random()
            if L and act<.27:
                shot=a.p.screenshot(); a.js("()=>history.back()"); trail.append('‹뒤로'); a.wait(750); L2=a.js("()=>_backStack.length"); s2=a.js("()=>__sig()")
                if a.p.screenshot()==shot and s2==sig and not a.js("()=>!!document.querySelector('.ui-ask')"): rep('뒤로가 헛돎 '+json.dumps(sig,ensure_ascii=False))
                if L2==L-1 and L2 in saved:
                    w=saved[L2]; d=[k for k in w if k not in('y',) and w[k]!=s2[k]]
                    if d: rep('뒤로 갔는데 다른 화면 '+','.join(d),json.dumps([w,s2],ensure_ascii=False))
                    elif abs(w['y']-s2['y'])>60: rep('뒤로 갔는데 보던 높이가 아님 '+s2['scr'],f"{w['y']}→{s2['y']}")
            elif act<.42:
                dy=rnd.choice([350,600,900,-500]); a.js("d=>{const o=__top(), u=document.getElementById('userProf'), up=document.body.classList.contains('uprof-open'); const s=o?(o.querySelector('.m-body')||o):up?u:document.querySelector('.scr.active'); if(s) s.scrollBy(0,d); if(up&&!o) [...u.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+50&&/auto|scroll/.test(getComputedStyle(e).overflowY)).slice(0,1).forEach(e=>e.scrollBy(0,d)); }",dy); trail.append('굴림'); a.wait(450)
            else:
                els=a.js("()=>__els()")
                if not els: a.js("()=>tabTap('home')"); trail.append('홈 탭(누를 것 없음)'); a.wait(800); saved.clear(); continue
                by=collections.defaultdict(list); [by[e['kind']].append(e) for e in els]
                k=min(by,key=lambda k:(kinds[k]+rnd.random()*3)); e=rnd.choice(by[k]); kinds[k]+=1
                a.p.touchscreen.tap(e['x'],e['y']); trail.append((e['t'] or e['kind'])[:16]); a.wait(700)
                L2=a.js("()=>_backStack.length")
                if L2>L: [saved.pop(x,None) for x in list(saved) if x>L]; saved[L]=sig
                elif L2<L: [saved.pop(x,None) for x in list(saved) if x>L2]
                if a.js("()=>!!document.querySelector('.ui-ask')") and rnd.random()<.8:
                    b=a.js("()=>{const b=[...document.querySelectorAll('.ui-ask button')].map(e=>e.getBoundingClientRect()); const r=b[Math.floor(Math.random()*b.length)]; return r?[r.left+r.width/2,r.top+r.height/2]:null}")
                    if b: a.p.touchscreen.tap(*b); a.wait(700); trail.append('확인 창 답')
            for b in a.js("()=>__audit()"): 
                a.wait(500)
                if b in a.js("()=>__audit()"): rep(b)
            if len(a.errs)>n0:
                for x in a.errs[n0:]: rep('오류 '+x[:140])
                n0=len(a.errs)
        except Exception as x:
            m=str(x).split('\n')[0]
            if 'context was destroyed' in m or 'navigat' in m or 'not defined' in m:
                trail.append('(앱이 새로 열림)'); a.wait(2500); saved.clear()
                try:
                    a.open(); a.js(SETUP); a.wait(800)   # 처음 연 것과 같은 화면으로(시험용이면 시험용 — 12-30: 실제 주소로 다시 열어 둘러보기 점검이 중간부터 앱이 바뀌어 있었다)
                except Exception as y: print('다시 열기 실패',str(y)[:100]); break
            else: rep('검사 멈춤 '+m[:140])
    print(f'씨앗 {SEED}: {STEPS}걸음, 누른 종류 {len(kinds)}가지, 찾은 것 {len(found)}가지'); [print('   ',v,'번',k) for k,v in found.items()]
    a.b.close(); a.pw.stop()
if __name__=='__main__': main()
