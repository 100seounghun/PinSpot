/* PinSpot 미리보기 전용 '카카오 지도 대역' — 실제 카카오 SDK가 막힌 미리보기(아티팩트)에서만 쓴다.
   진짜 지도 그림(도로·건물)은 없지만, 핀·원·내 위치가 실제 좌표대로 찍히고 끌기·확대·축소·피드 따라가기가 동작한다.
   실제 사이트(index.html)에는 들어가지 않는다. tools/build_preview.py 가 미리보기 사본에만 끼워 넣는다. */
(function(){
  if(window.kakao && window.kakao.maps && !window.kakao.__pv) return;
  // ── 동네 사전(역지오코딩·키워드 검색용, 대략 좌표) ──
  const DONGS=[
    ['인천','부평구','부평동',37.4895,126.7245],['인천','부평구','산곡동',37.5040,126.7040],['인천','부평구','청천동',37.5095,126.7180],
    ['인천','부평구','삼산동',37.5070,126.7420],['인천','부평구','갈산동',37.5110,126.7300],['인천','부평구','부개동',37.4890,126.7400],
    ['인천','부평구','십정동',37.4790,126.7060],['인천','부평구','일신동',37.4760,126.7470],
    ['서울','강남구','역삼동',37.5006,127.0364],['서울','강남구','삼성동',37.5145,127.0560],['서울','강남구','청담동',37.5197,127.0474],
    ['서울','강남구','신사동',37.5240,127.0230],['서울','강남구','논현동',37.5110,127.0280],['서울','강남구','대치동',37.4990,127.0590],
    ['서울','서초구','서초동',37.4920,127.0100],['서울','마포구','서교동',37.5563,126.9236],['서울','마포구','연남동',37.5620,126.9250],
    ['서울','마포구','합정동',37.5490,126.9130],['서울','성동구','성수동',37.5446,127.0560],['서울','영등포구','여의도동',37.5250,126.9250],
    ['서울','송파구','잠실동',37.5133,127.1001],['서울','종로구','종로',37.5700,126.9920],['서울','중구','명동',37.5636,126.9850],
    ['서울','용산구','이태원동',37.5345,126.9940],['서울','중랑구','묵동',37.6110,127.0780],['서울','광진구','자양동',37.5340,127.0820]
  ];
  const AREAS={ '부평':[37.4895,126.7245],'부평역':[37.4895,126.7235],'강남':[37.4979,127.0276],'강남역':[37.4979,127.0276],'홍대':[37.5563,126.9236],
    '성수':[37.5446,127.0560],'여의도':[37.5250,126.9250],'잠실':[37.5133,127.1001],'종로':[37.5700,126.9920],'명동':[37.5636,126.9850],
    '이태원':[37.5345,126.9940],'서울':[37.5665,126.9780],'인천':[37.4563,126.7052],'청담':[37.5197,127.0474],'코엑스':[37.5116,127.0595] };
  const D2=(a,b,c,d)=>{ const x=(d-b)*Math.cos((a+c)/2*Math.PI/180); return (c-a)*(c-a)+x*x; };
  const nearestDong=(lat,lng)=>DONGS.reduce((best,d)=>D2(lat,lng,d[3],d[4])<D2(lat,lng,best[3],best[4])?d:best,DONGS[0]);

  function LatLng(lat,lng){ this.La=lng; this.Ma=lat; }
  LatLng.prototype.getLat=function(){return this.Ma}; LatLng.prototype.getLng=function(){return this.La};
  LatLng.prototype.equals=function(o){return o&&o.Ma===this.Ma&&o.La===this.La};
  function LatLngBounds(sw,ne){ this.sw=sw||null; this.ne=ne||null; }
  LatLngBounds.prototype.extend=function(p){ if(!this.sw){ this.sw=new LatLng(p.Ma,p.La); this.ne=new LatLng(p.Ma,p.La); return; }
    this.sw=new LatLng(Math.min(this.sw.Ma,p.Ma),Math.min(this.sw.La,p.La)); this.ne=new LatLng(Math.max(this.ne.Ma,p.Ma),Math.max(this.ne.La,p.La)); };
  LatLngBounds.prototype.getSouthWest=function(){return this.sw}; LatLngBounds.prototype.getNorthEast=function(){return this.ne};
  LatLngBounds.prototype.isEmpty=function(){return !this.sw};
  LatLngBounds.prototype.contain=function(p){ return !!this.sw && p.Ma>=this.sw.Ma&&p.Ma<=this.ne.Ma&&p.La>=this.sw.La&&p.La<=this.ne.La; };
  function Size(w,h){this.width=w;this.height=h} function Point(x,y){this.x=x;this.y=y}
  function MarkerImage(src,size,opts){ this.src=src; this.size=size; this.offset=(opts&&opts.offset)||new Point(size.width/2,size.height); }

  // ── 이벤트 ──
  const L=new WeakMap();
  const event={
    addListener(t,type,fn){ if(!L.has(t)) L.set(t,{}); const m=L.get(t); (m[type]=m[type]||[]).push(fn); },
    removeListener(t,type,fn){ const m=L.get(t); if(m&&m[type]) m[type]=m[type].filter(f=>f!==fn); },
    trigger(t,type,arg){ const m=L.get(t); (m&&m[type]||[]).slice().forEach(f=>{ try{ f(arg); }catch(e){ console.error(e); } }); },
    preventMap(){}
  };

  // ── 지도 ──
  const mpp=lv=>0.25*Math.pow(2,lv-1);   // 레벨 → m/px (카카오와 대략 비슷)
  const CSS='.pvmap{position:absolute;inset:0;overflow:hidden;background:#EEF1EC;touch-action:none;cursor:grab;user-select:none}'+
    '.pvmap .pvgrid{position:absolute;inset:-50%;background-image:linear-gradient(#dde3da 1px,transparent 1px),linear-gradient(90deg,#dde3da 1px,transparent 1px)}'+
    '.pvmap .pvlbl{position:absolute;transform:translate(-50%,-50%);font:600 11px/1 sans-serif;color:#8b938a;white-space:nowrap;pointer-events:none}'+
    '.pvmap .pvov{position:absolute;left:0;top:0}.pvmap .pvtag{position:absolute;left:6px;bottom:4px;font:600 9px sans-serif;color:#9aa39a;pointer-events:none}';
  let cssDone=false;
  function Map(el,opts){
    if(!cssDone){ const s=document.createElement('style'); s.textContent=CSS; document.head.appendChild(s); cssDone=true; }
    this.el=el; this.c=opts.center; this.lv=opts.level||3; this.ovs=new Set(); this.drag=true;
    const root=document.createElement('div'); root.className='pvmap';
    root.innerHTML='<div class="pvgrid"></div><div class="pvlbls"></div><div class="pvov"></div><div class="pvtag">미리보기 지도 · 실제 지도는 사이트에서</div>';
    el.appendChild(root); this.root=root; this.grid=root.firstChild; this.lbls=root.children[1]; this.pane=root.children[2];
    this._bind(); this._draw();
  }
  const MP=Map.prototype;
  MP._size=function(){ return {w:this.el.clientWidth||300,h:this.el.clientHeight||200}; };
  MP._px=function(ll){ const {w,h}=this._size(), m=mpp(this.lv), cos=Math.cos(this.c.Ma*Math.PI/180);
    return {x:(ll.La-this.c.La)*111320*cos/m+w/2, y:-(ll.Ma-this.c.Ma)*110540/m+h/2}; };
  MP._ll=function(x,y){ const {w,h}=this._size(), m=mpp(this.lv), cos=Math.cos(this.c.Ma*Math.PI/180);
    return new LatLng(this.c.Ma-(y-h/2)*m/110540, this.c.La+(x-w/2)*m/(111320*cos)); };
  MP._draw=function(){
    const step=Math.max(40,Math.min(160,1000/mpp(this.lv)*0.25)), o=this._px(new LatLng(37.5,127));
    this.grid.style.backgroundSize=step+'px '+step+'px'; this.grid.style.backgroundPosition=(o.x%step)+'px '+(o.y%step)+'px';
    this.lbls.innerHTML=DONGS.map(d=>{ const p=this._px(new LatLng(d[3],d[4])); const {w,h}=this._size();
      return (p.x>-60&&p.x<w+60&&p.y>-20&&p.y<h+20&&this.lv<=8)?`<div class="pvlbl" style="left:${p.x}px;top:${p.y}px">${d[2]}</div>`:''; }).join('');
    this.ovs.forEach(o=>o._place());
  };
  MP._idle=function(){ clearTimeout(this._it); this._it=setTimeout(()=>event.trigger(this,'idle'),60); };
  MP._bind=function(){
    let st=null, moved=false;
    this.root.addEventListener('pointerdown',e=>{ if(!this.drag||e.button===2) return; st={x:e.clientX,y:e.clientY,c:this.c}; moved=false; });
    window.addEventListener('pointermove',e=>{ if(!st) return; const dx=e.clientX-st.x, dy=e.clientY-st.y;
      if(!moved && Math.hypot(dx,dy)>4){ moved=true; event.trigger(this,'dragstart'); }
      if(moved){ const m=mpp(this.lv), cos=Math.cos(st.c.Ma*Math.PI/180); this.c=new LatLng(st.c.Ma+dy*m/110540, st.c.La-dx*m/(111320*cos)); this._draw(); } });
    window.addEventListener('pointerup',e=>{ if(!st) return; const was=moved; st=null;
      if(was){ event.trigger(this,'dragend'); this._idle(); }
      else if(e.target.closest && !e.target.closest('.pvov > *')){ const r=this.root.getBoundingClientRect(); event.trigger(this,'click',{latLng:this._ll(e.clientX-r.left,e.clientY-r.top)}); } });
    this.root.addEventListener('wheel',e=>{ e.preventDefault(); this.setLevel(this.lv+(e.deltaY>0?1:-1)); },{passive:false});
    this.root.addEventListener('contextmenu',e=>{ e.preventDefault(); const r=this.root.getBoundingClientRect(); event.trigger(this,'rightclick',{latLng:this._ll(e.clientX-r.left,e.clientY-r.top)}); });
    if(window.ResizeObserver) new ResizeObserver(()=>this._draw()).observe(this.el);
  };
  MP.setCenter=function(ll){ this.c=new LatLng(ll.Ma,ll.La); this._draw(); this._idle(); };
  MP.panTo=function(ll){ this.setCenter(ll.getSouthWest?new LatLng((ll.sw.Ma+ll.ne.Ma)/2,(ll.sw.La+ll.ne.La)/2):ll); };
  MP.getCenter=function(){ return this.c; };
  MP.setLevel=function(lv){ lv=Math.max(1,Math.min(14,Math.round(lv))); if(lv===this.lv) return; event.trigger(this,'zoom_start'); this.lv=lv; this._draw(); event.trigger(this,'zoom_changed'); this._idle(); };
  MP.getLevel=function(){ return this.lv; };
  MP.relayout=function(){ this._draw(); };
  MP.getBounds=function(){ const {w,h}=this._size(); return new LatLngBounds(this._ll(0,h),this._ll(w,0)); };
  MP.setBounds=function(b){ if(!b||!b.sw) return; this.c=new LatLng((b.sw.Ma+b.ne.Ma)/2,(b.sw.La+b.ne.La)/2);
    const {w,h}=this._size(), cos=Math.cos(this.c.Ma*Math.PI/180); const mx=Math.max((b.ne.La-b.sw.La)*111320*cos/(w*0.8),(b.ne.Ma-b.sw.Ma)*110540/(h*0.8),0.25);
    let lv=1; while(mpp(lv)<mx && lv<14) lv++; this.lv=lv; this._draw(); this._idle(); };
  MP.setDraggable=function(v){ this.drag=!!v; }; MP.setZoomable=function(){}; MP.addControl=function(){}; MP.removeControl=function(){};
  MP.setMapTypeId=function(){}; MP.addOverlayMapTypeId=function(){}; MP.removeOverlayMapTypeId=function(){}; MP.setCursor=function(){};
  MP.getNode=function(){ return this.el; };

  // ── 오버레이 공통 ──
  function Ov(){}
  Ov.prototype.setMap=function(m){ if(this.map===m) return; if(this.map){ this.map.ovs.delete(this); this.node.remove(); } this.map=m||null;
    if(m){ m.ovs.add(this); m.pane.appendChild(this.node); this._place(); } };
  Ov.prototype.getMap=function(){ return this.map; };
  Ov.prototype.setPosition=function(p){ this.pos=p; this._place(); }; Ov.prototype.getPosition=function(){ return this.pos; };
  Ov.prototype.setZIndex=function(z){ this.z=z; this.node.style.zIndex=z; }; Ov.prototype.getZIndex=function(){ return this.z; };
  Ov.prototype.setVisible=function(v){ this.node.style.display=v?'':'none'; };

  function CustomOverlay(o){ this.node=document.createElement('div'); this.node.style.position='absolute'; this.xa=o.xAnchor??0.5; this.ya=o.yAnchor??0.5;
    this.pos=o.position; this.setContent(o.content); this.setZIndex(o.zIndex??0); if(o.clickable===false) this.node.style.pointerEvents='none'; this.setMap(o.map); }
  CustomOverlay.prototype=Object.create(Ov.prototype);
  CustomOverlay.prototype.setContent=function(c){ this.node.innerHTML=''; if(typeof c==='string') this.node.innerHTML=c; else if(c) this.node.appendChild(c); this._place(); };
  CustomOverlay.prototype.getContent=function(){ return this.node.firstChild; };
  CustomOverlay.prototype._place=function(){ if(!this.map||!this.pos) return; const p=this.map._px(this.pos);
    this.node.style.left=p.x+'px'; this.node.style.top=p.y+'px'; this.node.style.transform=`translate(${-this.xa*100}%,${-this.ya*100}%)`; };

  function Marker(o){ this.node=document.createElement('img'); this.node.style.cssText='position:absolute;cursor:pointer'; this.pos=o.position;
    this.setImage(o.image||new MarkerImage('data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="34"><path d="M12 33C12 33 23 20 23 12A11 11 0 1 0 1 12C1 20 12 33 12 33Z" fill="#7A22A8"/></svg>'),new Size(24,34)));
    this.node.addEventListener('click',e=>{ e.stopPropagation(); event.trigger(this,'click'); }); this.setZIndex(o.zIndex??0); this.setMap(o.map); }
  Marker.prototype=Object.create(Ov.prototype);
  Marker.prototype.setImage=function(img){ this.img=img; this.node.src=img.src; this.node.style.width=img.size.width+'px'; this.node.style.height=img.size.height+'px'; this._place(); };
  Marker.prototype.setDraggable=function(){}; Marker.prototype.setTitle=function(t){ this.node.title=t; };
  Marker.prototype._place=function(){ if(!this.map||!this.pos) return; const p=this.map._px(this.pos);
    this.node.style.left=(p.x-this.img.offset.x)+'px'; this.node.style.top=(p.y-this.img.offset.y)+'px'; };

  function Circle(o){ this.node=document.createElement('div'); this.node.style.cssText='position:absolute;border-radius:50%;pointer-events:none;box-sizing:border-box';
    this.setOptions(o); this.setMap(o.map); }
  Circle.prototype=Object.create(Ov.prototype);
  Circle.prototype.setOptions=function(o){ this.o=Object.assign(this.o||{},o); if(o.center) this.pos=o.center;
    const s=this.node.style; s.border=`${this.o.strokeWeight??2}px ${this.o.strokeStyle==='dashed'?'dashed':'solid'} ${this.o.strokeColor||'#7A22A8'}`;
    s.background=this.o.fillColor||'transparent'; s.opacity=1; s.backgroundColor=this.o.fillColor||'transparent';
    s.setProperty('--fo',this.o.fillOpacity??0); s.background=`color-mix(in srgb, ${this.o.fillColor||'transparent'} ${(this.o.fillOpacity??0)*100}%, transparent)`; this._place(); };
  Circle.prototype.setRadius=function(r){ this.o.radius=r; this._place(); }; Circle.prototype.getRadius=function(){ return this.o.radius; };
  Circle.prototype._place=function(){ if(!this.map||!this.pos) return; const p=this.map._px(this.pos), r=(this.o.radius||0)/mpp(this.map.lv);
    Object.assign(this.node.style,{left:(p.x-r)+'px',top:(p.y-r)+'px',width:2*r+'px',height:2*r+'px'}); };
  Circle.prototype.getBounds=function(){ const d=(this.o.radius||0)/110540; return new LatLngBounds(new LatLng(this.pos.Ma-d,this.pos.La-d*1.3),new LatLng(this.pos.Ma+d,this.pos.La+d*1.3)); };

  function MarkerClusterer(o){ this.map=o.map; this.ms=[]; }
  MarkerClusterer.prototype.addMarkers=function(ms){ ms.forEach(m=>{ m.setMap(this.map); this.ms.push(m); }); };
  MarkerClusterer.prototype.addMarker=function(m){ this.addMarkers([m]); };
  MarkerClusterer.prototype.clear=function(){ this.ms.forEach(m=>m.setMap(null)); this.ms=[]; };
  MarkerClusterer.prototype.removeMarkers=function(ms){ ms.forEach(m=>m.setMap(null)); this.ms=this.ms.filter(m=>!ms.includes(m)); };
  MarkerClusterer.prototype.redraw=function(){};

  // ── 서비스(검색·주소) — 동네 사전 + 앱 안 장소 이름으로 흉내 ──
  const Status={OK:'OK',ZERO_RESULT:'ZERO_RESULT',ERROR:'ERROR'};
  function Geocoder(){}
  const addr=d=>({address:{region_1depth_name:d[0],region_2depth_name:d[1],region_3depth_name:d[2],address_name:`${d[0]} ${d[1]} ${d[2]}`},road_address:null,
    region_type:'H',region_1depth_name:d[0],region_2depth_name:d[1],region_3depth_name:d[2],address_name:`${d[0]} ${d[1]} ${d[2]}`});
  Geocoder.prototype.coord2Address=function(lng,lat,cb){ const d=nearestDong(lat,lng); setTimeout(()=>cb([addr(d)],Status.OK),30); };
  Geocoder.prototype.coord2RegionCode=Geocoder.prototype.coord2Address;
  Geocoder.prototype.addressSearch=function(q,cb){ const d=DONGS.find(d=>q.includes(d[2])||q.includes(d[1])); setTimeout(()=>d?cb([Object.assign(addr(d),{x:String(d[4]),y:String(d[3])})],Status.OK):cb([],Status.ZERO_RESULT),30); };
  function Places(){}
  Places.prototype.keywordSearch=function(q,cb){
    const qn=String(q||'').replace(/\s+/g,'').toLowerCase(), out=[];
    Object.keys(AREAS).forEach(k=>{ if(qn.includes(k)) out.push({id:'pv_'+k,place_name:k,x:String(AREAS[k][1]),y:String(AREAS[k][0]),category_name:'지역',category_group_name:'',address_name:k,road_address_name:'',place_url:'',phone:''}); });
    DONGS.forEach(d=>{ if(qn.includes(d[2].replace('동',''))&&!out.some(o=>o.place_name===d[2])) out.push({id:'pv_'+d[2],place_name:d[2],x:String(d[4]),y:String(d[3]),category_name:'지역',category_group_name:'',address_name:`${d[0]} ${d[1]} ${d[2]}`,road_address_name:'',place_url:'',phone:''}); });
    try{ const seen=new Set(); (JSON.parse(localStorage.getItem('ps_posts')||'[]')||[]).forEach(p=>{ const nm=(p.place||'').trim(); const k=nm.replace(/\s+/g,'').toLowerCase();
      if(nm&&k.includes(qn)&&!seen.has(k)&&out.length<15){ seen.add(k); const d=nearestDong(p.lat,p.lng); out.push({id:p.placeId||('pvp_'+k),place_name:nm,x:String(p.lng),y:String(p.lat),category_name:'장소',category_group_name:'',address_name:`${d[0]} ${d[1]} ${d[2]}`,road_address_name:'',place_url:'',phone:''}); } }); }catch(e){}
    setTimeout(()=>cb(out,out.length?Status.OK:Status.ZERO_RESULT,{}),40);
  };
  Places.prototype.categorySearch=function(c,cb,o){   // 미리보기용: 지금 위치 둘레에 가짜 가게 몇 곳
    const L=o&&o.location; if(!L){ setTimeout(()=>cb([],Status.ZERO_RESULT,{}),30); return; }
    const NM={FD6:['동네 칼국수','김밥천국'],CE7:['블루보틀 커피','동네 카페'],CS2:['GS25'],MT1:['이마트24'],AT4:[],CT1:[],AD5:[],SW8:[]}[c]||[];
    const out=NM.map((n,i)=>{ const a=(n.length*37+i*91)%360*Math.PI/180, m=12+((n.length*13+i*29)%70);
      return {id:'pvc_'+c+i,place_name:n,x:String(L.getLng()+m*Math.sin(a)/88000),y:String(L.getLat()+m*Math.cos(a)/111000),category_name:'',category_group_code:c,category_group_name:{FD6:'음식점',CE7:'카페',CS2:'편의점',MT1:'마트'}[c]||'',address_name:'',road_address_name:'',place_url:'',phone:''}; });
    setTimeout(()=>cb(out,out.length?Status.OK:Status.ZERO_RESULT,{}),30); };
  Places.prototype.setMap=function(){};

  window.kakao={__pv:true, maps:{load:cb=>cb(), LatLng, LatLngBounds, Size, Point, MarkerImage, Map, CustomOverlay, Marker, Circle, MarkerClusterer, event,
    MapTypeId:{ROADMAP:1,SKYVIEW:2,HYBRID:3}, ControlPosition:{}, ZoomControl:function(){}, MapTypeControl:function(){},
    services:{Status, Geocoder, Places, SortBy:{ACCURACY:'accuracy',DISTANCE:'distance'}}}};
})();
