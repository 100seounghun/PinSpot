# 명소 표(js/02-festival-data.js의 TOUR100)를 spots.txt에서 다시 만든다. 실행: python3 tools/pickdata/build_spots.py
import json,re
rv=json.load(open('tools/pickdata/review.json'))
area={i:g['name'] for g in rv['groups'] for i in g['ids']}
FIX={'1196871':'북한산 둘레길 솔샘길','1196897':'북한산 둘레길 구름정원길','1197248':'북한산 둘레길 우이령길','2612170':'양천구 둘레길 산림형코스','4065859':'종로둘레길 낙산 코스','4060180':'원주 소풍길 운곡솔바람숲길','1046086':'익산 둘레길 함라산길','1981089':'지리산 둘레길 운봉~인월','1964922':'서울둘레길 아차산코스','3526341':'서울둘레길 호암산코스','1051809':'무등산 옛길 원효사-서석대','2043017':'충주 풍경길 종댕이길','2792757':'밀양아리랑길 영남루 수변공원길','2792766':'밀양아리랑길 금시당길','2751870':'청풍호자드락길 괴곡성벽길','2774026':'횡성호수길 5구간','2661848':'한라산 둘레길 천아숲길'}
rows=[l.split('|') for l in open('tools/pickdata/spots.txt').read().strip().split('\n')]
base=lambda n: re.sub(r'\s*\([^)]*\)\s*$','',n).strip()
bases={}
for r in rows: bases.setdefault(base(FIX.get(r[0],r[1])),[]).append(r[0])
out=[]
for cid,nm,lat,lng,img in rows:
    nm=FIX.get(cid,nm); b=base(nm)
    disp=(nm.replace('(',' (') if '(' in nm and ' (' not in nm else nm) if (len(bases[b])>1 or len(b)<2) else b
    disp=re.sub(r'\s+',' ',disp).strip()
    if re.search(r'국립공원|도립공원|군립공원|시립공원|국가지질공원$',nm): r=3000
    elif re.search(r'길|코스|둘레|트레킹|옛길|숲$|숲길',nm): r=1500
    elif re.search(r'휴양림|수목원|계곡|호수|호$|정원|습지|생태',nm): r=1000
    else: r=600
    out.append(f"[{cid},{json.dumps(disp,ensure_ascii=False)},{lat},{lng},{r},{json.dumps(img)},{json.dumps(area.get(cid,''),ensure_ascii=False)}]")
js="const TOUR100 = [\n"+",\n".join(out)+"\n].map(r=>({id:r[0], n:r[1], q:r[1], lat:r[2], lng:r[3], r:r[4], tour:{cid:String(r[0]), tid:'12', lat:r[2], lng:r[3], addr:r[6], img:r[5]?String(r[5]).replace(/^~/,'https://tong.visitkorea.or.kr/cms/resource/').replace(/^\\^/,'https://tong.visitkorea.or.kr/cms/resource_photo/').replace(/\\*$/,'_image2_1.jpg'):''}}));"
p='js/02-festival-data.js'; s=open(p).read()
i=s.index('const TOUR100 = ['); j=s.index(';',s.index("].map(r=>({id:r[0]",i))+1
open(p,'w').write(s[:i]+js+s[j:]); print(len(out))
