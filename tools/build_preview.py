# PinSpot 미리보기(대화창 옆 아티팩트)용 사본 생성 — 원본 index.html은 건드리지 않음
s=open(__import__('os').path.join(__import__('os').path.dirname(__file__),'..','index.html'),encoding='utf-8').read()
s=s.replace('<title>PinSpot — 내 주변 SNS</title>','<title>PinSpot 미리보기</title>\n<meta name="claude:search" content="위치 기반 소셜 앱 PinSpot의 개발 중 미리보기 화면입니다. 홈 피드, 검색, 글쓰기, 프로필 화면을 눌러 볼 수 있습니다. 휴대폰 앱처럼 하단 탭과 카드형 피드로 되어 있습니다.">',1)
s=s.replace("  s: (k,v)=>localStorage.setItem('ps_'+k,JSON.stringify(v)),","  s: (k,v)=>{ try{ localStorage.setItem('ps_'+k,JSON.stringify(v)); }catch(e){ (window._psMem=window._psMem||{})[k]=v; } },",1)
s=s.replace("  g: (k,d)=>{ try{const v=localStorage.getItem('ps_'+k);return v?JSON.parse(v):d}catch{return d} },","  g: (k,d)=>{ try{const v=localStorage.getItem('ps_'+k);return v?JSON.parse(v):d}catch{ const m=window._psMem; return (m&&k in m)?m[k]:d } },",1)
open(__import__('os').path.join(__import__('os').path.dirname(__file__),'..','.preview','index.html'),'w',encoding='utf-8').write(s)
print(len(s))
