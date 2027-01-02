// 데모 글 끄기(1-2 17:13 사용자 '데모글은 꺼두자, 삭제하지 말고 오프만') — 지인에게 보낼 시험용에서만 끈다.
//  · 스위치는 한 곳: tools/build_test.py 맨 위의 DEMO='off'|'on'. 'on'으로 바꿔 올리면 데모 글이 그대로 다시 생긴다(글은 js/10-demo.js에 남아 있다).
//  · 끄면 안 보이는 것: 데모 사람의 글·체크인·명소·팔로우·메시지, 실제 축제 목록을 못 받았을 때 대신 뜨던 가짜 축제. 실제 축제와 직접 고른 명소 644곳은 그대로 나온다.
//  · 내가 데모 글에 남긴 하트·댓글과 데모 사람 팔로우·대화는 휴대폰에 따로 두었다가(S 'demoOff') 다시 켜면 돌려놓는다.
//  · 점검 도구(tools/qa_*.py)는 데모가 있어야 돌므로 켠 채로 본다. 꺼진 화면을 보려면 앞에 QA_DEMO=off.
if(!DEMO_REAL){
  [EVENTS,_EVENTS_DEMO].forEach(a=>{ if(Array.isArray(a)) a.length=0; });   // 가짜 축제
  window._demoNearFest=()=>{}; window._demoKeepFresh=()=>{}; window.addFestivalStoryDemos=()=>{}; window.addDemo=()=>{};
  window._demoPurge=()=>{
    const all=S.g('posts',[]), gone=all.filter(_isDemoPost), k=S.g('demoOff',null)||{posts:[],fol:[],dms:{}}; let ch=0;
    if(gone.length){ const me=ME&&ME.id;
      gone.forEach(p=>{ if(me && ((p.likedBy||[]).includes(me) || (p.cmts||[]).some(c=>c.uid===me))){ k.posts=k.posts.filter(x=>x.id!==p.id).concat([{id:p.id,_demo:true,likedBy:(p.likedBy||[]).filter(x=>x===me),cmts:(p.cmts||[]).filter(c=>c.uid===me)}]); ch=1; } });
      S.setPosts(S.posts().filter(p=>!_isDemoPost(p))); }
    const ck=S.g('checkins',[]), ck2=ck.filter(c=>!c._demo && !DEMO_PEOPLE[c.uid]); if(ck2.length!==ck.length) S.s('checkins',ck2);
    const fl=S.g('following',[]); if(Array.isArray(fl)){ const d=fl.filter(x=>DEMO_PEOPLE[x]); if(d.length){ k.fol=[...new Set(k.fol.concat(d))]; ch=1; S.s('following',fl.filter(x=>!DEMO_PEOPLE[x])); d.forEach(x=>{ try{ _uprofFollowed.delete(x); }catch(e){} }); } }
    const dm=S.g('dms',{}); let m=0; Object.keys(dm||{}).forEach(x=>{ if(DEMO_PEOPLE[x]){ k.dms[x]=dm[x]; delete dm[x]; m=1; } }); if(m){ S.s('dms',dm); ch=1; }
    if(ch) S.s('demoOff',k);
  };
  { const f=ensureDemoPosts; window.ensureDemoPosts=()=>{ try{ _demoPurge(); }catch(e){} return f(); }; }   // 앞 파일이 여기에 서버 받기(21-posts.js)를 이어 두었으니 꼭 불러 준다
} else {
  // 다시 켰을 때: 따로 둔 것을 돌려놓고 나서 데모를 만든다(addDemo가 같은 번호의 글에 내 하트·댓글을 옮긴다)
  const f=ensureDemoPosts;
  window.ensureDemoPosts=()=>{ const k=S.g('demoOff',null);
    if(k){ try{ if(!S.g('posts',[]).some(_isDemoPost)) S.setPosts(S.posts().concat(k.posts||[])); S.s('demoVer','');
        S.s('following',[...new Set(S.g('following',[]).concat(k.fol||[]))]); _loadFollowing(); S.s('dms',Object.assign({},k.dms||{},S.g('dms',{}))); S.s('demoOff',null); }catch(e){} }
    return f(); };
}
// 대화가 하나도 없는 메시지 화면: 빈 화면 대신 안내와 다음에 할 일(데모 사람이 없어지니 흰 화면만 남았다)
{ const f=renderMessages; window.renderMessages=(...a)=>{ const r=f(...a), w=document.getElementById('dmListWrap');
  if(w && !w.children.length){ w.innerHTML='<div class="empty"><div class="ei">💬</div><h4>아직 나눈 대화가 없어요</h4><p>다른 사람 프로필에서 메시지를 보낼 수 있어요</p><div class="eacts"><button class="ebtn" onclick="tabTap(\'search\')">사람 찾기</button></div></div>'; try{ _lineIcons(w); }catch(e){} }
  return r; }; }
