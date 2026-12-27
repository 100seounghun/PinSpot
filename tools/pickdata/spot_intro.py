# 직접 고른 명소 644곳의 안내 글(시간·쉬는 날·주차·문의·요금)을 관광공사에서 한 번에 받아 data/spot-intro.json으로 만든다.
#  관광공사 요청을 명소 수만큼 쓴다(하루 1,000번 제한) — 명소 표를 바꿨을 때만 돌린다. 받다 멈추면 다시 돌리면 이어서 받는다.
#  쓰는 법: python3 tools/pickdata/spot_intro.py  (끝나면 /tmp/spot-intro.json → data/spot-intro.json으로 옮겨 적는다)
import sys, json, os; sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from qa_user import *
a=App(mode='real'); a.open(); a.wait(3000)
lst=a.js("()=>TOUR100.map(e=>{ const d=_t100Data(e)||{}; return [d.cid||0, d.tid||12, e[1]||e.name||'']; })")
print('명소', len(lst), lst[:2], '번호 없는 곳', len([x for x in lst if not x[0]]))
out={}; 
try: out=json.load(open('/tmp/spot-intro.json'))
except Exception: pass
JS="""async ([cid,tid])=>{ try{
  const r=await fetch(TOUR_INTRO_URL+'?'+new URLSearchParams({serviceKey:FESTIVAL_API_KEY, MobileOS:'ETC', MobileApp:'PinSpot', _type:'json', contentId:String(cid), contentTypeId:String(tid||'12')}));
  const t=await r.text(); let j; try{ j=JSON.parse(t); }catch(e){ return {err:t.slice(0,160)}; }
  const code=(((j||{}).response||{}).header||{}).resultCode; if(code && code!=='0000') return {err:'code '+code+' '+(((j.response||{}).header||{}).resultMsg||'')};
  const it=_tourItems(j)[0]; if(!it) return {d:{}};
  const pick=re=>{ const k=Object.keys(it).find(k=>re.test(k) && _tourClean(it[k])); return k?_tourClean(it[k]).slice(0,120):''; };
  const d={hours:pick(/^(usetime(?!festival)|opentime)/), rest:pick(/^restdate/), parking:pick(/^parking(?!fee)/), tel:pick(/^infocenter/), fee:pick(/^usefee/)};
  Object.keys(d).forEach(k=>{ if(!d[k]) delete d[k]; }); return {d};
 }catch(e){ return {err:String(e).slice(0,120)}; } }"""
n=0; errs=0
for cid,tid,nm in lst:
    if not cid or str(cid) in out: continue
    r=a.js(JS,[cid,tid])
    if 'err' in r:
        errs+=1; print('  못 받음', cid, nm, r['err'])
        if 'LIMIT' in r['err'].upper() or 'code 22' in r['err'] or errs>=5: print('멈춤'); break
        continue
    out[str(cid)]=r['d']; n+=1
    if n%50==0: json.dump(out,open('/tmp/spot-intro.json','w'),ensure_ascii=False); print('  받은 수', len(out))
    a.wait(60)
json.dump(out,open('/tmp/spot-intro.json','w'),ensure_ascii=False)
print('끝: 받은', len(out), '/', len([x for x in lst if x[0]]), '| 내용 있는 곳', len([k for k in out if out[k]]), '| 새로 받은', n, '| 못 받음', errs)
a.close()
if not errs:
    json.dump(out, open(os.path.join(os.path.dirname(__file__),'..','..','data','spot-intro.json'),'w',encoding='utf-8'), ensure_ascii=False, separators=(',',':'))
    print('data/spot-intro.json 에 적었어요')
