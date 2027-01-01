// 견본 글이 지금 규칙에 맞게 만들어졌는지 검사한다(앱 화면 안에서 실행 — tools/demo_check.py가 넣어 돌린다).
//  돌려주는 것: [{name, ok, detail}] — 규칙 하나에 한 줄. 견본 글(js/10-demo.js)이나 규칙을 바꾸면 여기도 같이 고친다.
(() => {
  const R = [], ok = (name, cond, detail) => R.push({ name, ok: !!cond, detail: detail == null ? '' : String(detail) });
  const now = Date.now(), posts = S.posts(), demo = posts.filter(_isDemoPost), cks = S.g('checkins', []), me = ME.id;
  const isLive = p => p.kind === 'moment' && (now - p.ts) <= DAY, isDead = p => p.kind === 'moment' && (now - p.ts) > DAY;
  const ids = a => a.map(p => p.id).slice(0, 6).join(',');
  const D = (a, b) => dist(a.lat, a.lng, b.lat, b.lng);
  const nImg = p => (p.imgs || []).length - (p.tcard && (p.imgs || []).length ? 1 : 0);   // 글 카드를 뺀 사진 수

  // ── 1. 체크인 = 고른 장소(이름) 또는 그 자리 주소 ──
  let bad = cks.filter(c => c._demo && !(c.pick && c.place));
  ok('체크인은 모두 고른 장소(이름)이거나 주소', !bad.length, bad.map(c => c.id).slice(0, 6));
  bad = demo.filter(p => p.here && !p.place);
  ok('체크인하고 쓴 글에는 장소 이름(또는 주소)이 있음', !bad.length, ids(bad));
  bad = demo.filter(p => p.here).filter(p => !checkinsOf(p.uid).some(c => D(c, p) <= 80));
  ok('체크인하고 쓴 글 자리에는 그 사람의 체크인 기록이 있음', !bad.length, ids(bad));
  ok('주소로 체크인한 글이 있음(장소 대신 그 자리 주소)', demo.some(p => p.here && _isAddrName(p.place || '')), demo.filter(p => p.here && _isAddrName(p.place || '')).map(p => p.id + ':' + p.place).slice(0, 3));
  ok('글 없이 체크인만 한 곳이 있음(지도엔 체크인 핀으로만)', cks.some(c => c._demo && !posts.some(p => p.uid === (c.uid || me) && D(p, c) <= 80)));
  const noNm = []; [...new Set(demo.map(p => p.uid))].filter(u => u !== me).forEach(u => checkinsOf(u).forEach(c => { if (!c.place) noNm.push(u + ':' + c.id); }));
  ok("다른 사람 체크인 목록에 이름 없는 줄('○○동 근처')이 없음", !noNm.length, noNm.length + '줄 · ' + noNm.slice(0, 4).join(' '));
  // ── 0. 데모는 데모 사람들만(12-28 — 나와 새로 가입한 사람은 빈 채로 시작), 60개, 지어낸 티 없이 ──
  const mine = [posts.filter(p => p.uid === me).length, checkinsOf(me).length, S.notifs().length, savedPosts().length, savedPlaces().length, followersOf(me).length, followingOf(me).length];
  ok('나는 비어 있음(글·체크인·알림·북마크·핀마크·팔로워·팔로잉 모두 0)', mine.every(n => !n), mine.join(' '));
  ok('데모 글은 60개, 모두 데모 사람 것', demo.length === 60 && demo.every(p => DEMO_PEOPLE[p.uid]), demo.length + '개');
  const said = {}, dupT = []; demo.forEach(p => [p.txt, ...(p.cmts || []).map(c => c.txt)].forEach(t => { if (said[t]) dupT.push(t); said[t] = 1; }));
  ok('같은 문장이 두 번 나오지 않음(글·댓글 모두)', !dupT.length, dupT.slice(0, 4).join(' / '));
  const pic = demo.flatMap(p => (p.imgs || []).filter(u => !/^(idb:|data:image\/(png|jpe?g|webp))/.test(u))), dupP = pic.filter((u, i) => pic.indexOf(u) !== i);
  ok('같은 사진이 두 번 나오지 않음', !dupP.length, pic.length + '장');
  ok('하트 0인 글과 댓글 0인 글도 섞여 있음', demo.some(p => !p.likes) && demo.filter(p => !(p.cmts || []).length).length >= 15, demo.filter(p => !(p.cmts || []).length).length + '개는 댓글 없음');
  const emo = demo.filter(p => /\p{Extended_Pictographic}/u.test(p.txt + (p.cmts || []).map(c => c.txt).join('')));
  ok('데모 사람 이름이 닉네임 규칙(한글·영어·숫자, 2~20자)에 맞음', _DKEYS.every(k => /^[가-힣a-zA-Z0-9]{2,20}$/.test(DEMO_PEOPLE[k].name)), _DKEYS.map(k => DEMO_PEOPLE[k].name).join(' '));
  ok('글·댓글에 그림 글자가 거의 없음', emo.length <= 3, ids(emo));
  ok("화면에 있는 데모 글 카드 이름 옆에 '데모'가 있음", [...document.querySelectorAll('#feedWrap .post-card, #feedWrap [id^="pc-"]')].filter(e => e.querySelector('.pc-name')).every(e => e.querySelector('.pc-name .demo-tg')) && document.querySelector('#feedWrap .pc-name .demo-tg'));

  // ── 2. 모먼트 ──
  const moms = demo.filter(p => p.kind === 'moment');
  ok('모먼트는 체크인한 곳에서만(모두 체크인 표시)', moms.length >= 10 && moms.every(p => p.here), ids(moms.filter(p => !p.here)));
  bad = moms.filter(p => p.txt && !(p.tcard && (p.imgs || []).length >= 1 && !p._needCard));
  ok('모먼트의 글은 글 카드 안에만(본문 줄 없음)', !bad.length, ids(bad));
  const lv = moms.filter(isLive).map(p => (now - p.ts) / 3600000);
  ok('띠 길이가 다른 살아 있는 모먼트: 방금(1시간 안)·한창·거의 끝(20시간 넘음)', lv.some(h => h < 1) && lv.some(h => h > 2 && h < 12) && lv.some(h => h > 20), lv.map(h => h.toFixed(1)).sort((a, b) => a - b).join(' '));
  ok('사진 있는 모먼트(글 카드 + 사진)와 사진 없는 모먼트(글 카드만)', moms.some(p => nImg(p) >= 1) && moms.some(p => nImg(p) === 0));
  const deadOther = moms.filter(isDead);
  ok('24시간 지난 남의 모먼트가 자료엔 있고 홈 피드엔 안 보임', deadOther.length >= 1 && deadOther.every(p => !document.querySelector('#feedWrap #pc-' + CSS.escape(p.id))), ids(deadOther));

  // ── 3. 핀 ──
  const pins = demo.filter(p => p.kind !== 'moment');
  ok('핀 세 가지: 체크인한 핀 · 검색으로 장소만 고른 핀 · 자리만 찍은 핀(이름 없음)',
    pins.some(p => p.here && p.place) && pins.some(p => !p.here && p.place) && pins.some(p => !p.here && !p.place),
    [pins.filter(p => p.here && p.place).length, pins.filter(p => !p.here && p.place).length, pins.filter(p => !p.here && !p.place).length].join(' / '));
  ok('사진 0장 · 1장 · 여러 장(6장 이상) 글이 모두 있음', pins.some(p => nImg(p) === 0) && pins.some(p => nImg(p) === 1) && pins.some(p => nImg(p) >= 6));
  ok('사진은 10장까지', demo.every(p => (p.imgs || []).length <= 10));
  ok('사진 비율 1:1과 4:5 글이 모두 있음(그 밖의 비율은 없음)', demo.some(p => p.ir === 0.8) && demo.some(p => nImg(p) && (!p.ir || p.ir === 1)) && demo.every(p => !p.ir || p.ir === 0.8 || p.ir === 1), [...new Set(demo.map(p => p.ir || 1))].join(' '));
  const w = demo.filter(p => (p.withIds || []).length);
  ok("'+n명과 함께' 글이 있고 사람 번호가 맞음", w.length >= 1 && w.every(p => p.withIds.every(k => DEMO_PEOPLE[k] && k !== p.uid) && p.withIds.length <= 10), w.map(p => p.id + ':+' + p.withIds.length).join(' '));

  const t0 = pins.filter(p => !nImg(p)).map(p => p.txt.length);
  ok('글 길이가 다양함: 짧은 글 · 조금 긴 글 · 화면에 넘치는 글(사진 없음) · 사진 있는 긴 글', t0.some(n => n < 40) && t0.some(n => n >= 40 && n < 120) && t0.some(n => n > 300) && pins.some(p => nImg(p) && p.txt.length > 90), t0.sort((a, b) => a - b).join(' '));

  // ── 4. 같은 자리에 쌓인 글(지도 말풍선 +N = 10m 안) ──
  const stack = demo.filter(p => !isDead(p)).map(p => [p.id, _otherPostsHere(p)]).filter(x => x[1] >= 2);
  ok('같은 자리(10m 안)에 글이 3개 넘게 쌓인 곳이 있음 → 지도 말풍선 +N', stack.length >= 3, stack.slice(0, 4).map(x => x[0] + ':+' + x[1]).join(' '));

  // ── 5. HOT(요새 뜨는 곳) ──
  const T = _computeTrending(), nearT = T.filter(g => D(LOC, g) <= Math.max(RADIUS, 1000));
  ok('내 주변 🔥이 있음(글 3개 이상)', nearT.length >= 1 && nearT[0].posts.length >= 3, nearT.map(g => g.name + ' +' + g.act7).join(' '));
  ok('다른 동네 🔥이 있음', T.some(g => D(LOC, g) > 2000), T.filter(g => D(LOC, g) > 2000).map(g => g.name + ' +' + g.act7).join(' '));
  ok('🔥은 급증한 곳만(오늘 확 늘었거나, 최근 7일 활동이 그 전 7일의 1.5배 이상·4 이상)', T.every(g => g.today || (g.act7 >= 4 && (g.prev === 0 || g.act7 >= g.prev * 1.5))), T.map(g => g.act7 + '/' + g.prev).join(' '));
  // 오늘 급증이 먼저(12-29) — 다른 글은 빼고, 지어낸 다섯 동네로 계산만 해 본다(저장하지 않음)
  { const keep = S.visiblePosts, g0 = S.g, H = 3600000, mk = (n, lat, hrs, ppl) => hrs.map((h, i) => ({ id: n + i, uid: n + (i % ppl), kind: 'pin', lat, lng: 128, place: n, txt: n, imgs: [], _demo: 1, ts: Date.now() - h * H }));
    const day = (from, to, per) => { const o = []; for (let d = from; d < to; d++) for (let k = 0; k < per; k++) o.push(d * 24 + 1 + k); return o; };
    let L = [];
    try {
      const P = [].concat(mk('오늘뜸', 36.0, [1, 2, 3, 5], 4), mk('일주일', 36.3, day(1, 6, 2), 5), mk('늘많음', 36.6, day(0, 14, 5), 9), mk('혼자몰아', 36.9, [1, 2, 3, 4, 5], 1), mk('반짝지남', 37.2, [145, 146, 147, 148, 149, 150], 4));
      S.visiblePosts = () => P; S.g = function (k, d) { return k === 'checkins' ? [] : g0.apply(S, arguments); }; _trendCache = { sig: null, list: [] };
      L = _computeTrending().map(g => ({ n: g.name, today: g.today, a1: g.act1, a7: g.act7 }));
    } finally { S.visiblePosts = keep; S.g = g0; _trendCache = { sig: null, list: [] }; _computeTrending(); }
    ok('🔥 오늘 확 늘어난 곳이 일주일 합이 더 많은 곳보다 앞', L[0] && L[0].n === '오늘뜸' && L[0].today === true && L[1] && L[1].n === '일주일' && !L[1].today, JSON.stringify(L));
    { const sd = _feedMixSeed; let bad = 0; for (let i = 1; i <= 60; i++) { _feedMixSeed = i * 7919; const h = _mixSecOrder([{ type: 'hot', data: { today: false } }, { type: 'fest', data: {} }, { type: 'popular', data: {} }, { type: 'hot', data: { today: true } }]).filter(x => x.type === 'hot'); if (!h[0].data.today || h.length !== 2) bad++; } _feedMixSeed = sd;
      ok('🔥 홈에서 묶음을 섞어도 오늘 뜬 곳이 앞(60번)', bad === 0, '어긋남 ' + bad); }
    ok('🔥 늘 글이 많은 곳·한 사람이 몰아 올린 곳은 오늘 뜬 곳이 아님', !L.some(g => g.n === '늘많음') && !L.some(g => g.n === '혼자몰아' && g.today), JSON.stringify(L.map(g => g.n + (g.today ? '(오늘)' : ''))));
  }
  ok('🔥 범위끼리 겹치지 않음(가운데가 1.5km 넘게 떨어짐)', T.every((g, i) => T.every((o, j) => i === j || D(g, o) >= 1500)));

  // ── 6. POPULAR(인기 명소 — 같은 장소에 글 4개 이상) ──
  const Pp = _computeHotPlaces(), hasImg = p => nImg(p) >= 1;
  ok('내 주변 ⭐이 있고 사진 글이 3개 이상(앞 사진 칸)', Pp.some(g => D(LOC, g) <= 1000 && g.posts.filter(hasImg).length >= 3), Pp.filter(g => D(LOC, g) <= 1000).map(g => g.name + ' ' + g.count).join(' '));
  ok('사진 글이 하나도 없는 ⭐이 있음(머리 줄에 공유·핀마크가 붙는 모양)', Pp.some(g => g.posts.every(p => !hasImg(p))), Pp.filter(g => g.posts.every(p => !hasImg(p))).map(g => g.name).join(' '));
  // 집·한 사람(12-29) — 지어낸 글로 계산만 해 본다(저장하지 않음)
  { const k1 = S.visiblePosts, k2 = S.posts, g0 = S.g, mk = (n, lat, ppl, pid) => [0, 1, 2, 3, 4].map(i => ({ id: n + i, uid: 'x' + n + (i % ppl), kind: 'pin', lat, lng: 128, place: n, placeId: pid || null, txt: '글', imgs: [], ts: Date.now() - i * DAY }));
    let L = [];
    try {
      const P = [].concat(mk('참나무 카페', 36.0, 5, '11'), mk('혼자쓴 가게', 36.1, 1, '12'), mk('햇살아파트', 36.2, 5, '13'), mk('햇살타운', 36.3, 5, '14'), mk('인천 부평구 마장로 334', 36.4, 5), mk('모르는 곳', 36.5, 5, '15'), mk('어느역', 36.6, 5, '16'));
      S.visiblePosts = S.posts = () => P; S.g = function (k, d) { return k === 'plKind' ? { p11: 'ok', p12: 'ok', p14: 'home', p16: 'daily' } : k === 'checkins' ? [] : g0.apply(S, arguments); };
      L = _computeHotPlaces().map(g => g.name);
    } finally { S.visiblePosts = k1; S.posts = k2; S.g = g0; _homeQ.length = 0; _computeHotPlaces(); }
    ok('⭐에 집(아파트·주소)·날마다 다니는 곳(역)·한 사람이 여러 번 쓴 곳·무슨 곳인지 모르는 곳은 안 나옴', L.join() === '참나무 카페', L.join(' / '));
  }
  // 내 명소(12-30, js/18d-mine.js): 체크인한 곳만 · 집·주소는 안 됨 · 수 = 넣은 사람 수
  { const U = Object.keys(DEMO_PEOPLE), all = U.flatMap(u => mpOf(u).map(m => [u, m]));
    ok('데모 사람의 명소는 모두 그 사람이 체크인한 곳', all.length && all.every(([u, m]) => checkinsOf(u).some(c => _mpSame(m, c))), all.length + '곳');
    { const h = [{ name: '부평금호타운아파트', lat: 37.5, lng: 126.7, demo: 1 }, { name: '인천 부평구 마장로 334', lat: 37.5, lng: 126.7, demo: 1 }], no = { name: '산곡동 근처', lat: 37.5, lng: 126.7, demo: 1 };   // 1-2: 내 명소에는 집·주소도 된다
      ok('집·주소는 내 명소에만 되고 모두의 명소에는 안 됨, 이름 없는 자리는 둘 다 안 됨', h.every(o => _mpOk(o) && !_mpPub(o)) && !_mpOk(no) && !_mpPub(no)); }
    const m0 = all[0][1], n0 = mpCount(m0), was = myPlaces(); S.s('myPlaces', [...was, { id: 'mp_t', name: m0.name, lat: m0.lat, lng: m0.lng, placeId: m0.placeId, ts: now }]); const n1 = mpCount(m0); S.s('myPlaces', was);
    ok('내가 넣으면 명소 수가 1 늘어남', n1 === n0 + 1, n0 + '→' + n1);
    ok('명소 핀은 해돋이 핀 하나(⭐ 딱지 없음)', !/mk-star/.test(_brandPinHtml('pin', { star: true })) && /psK/.test(_brandPinHtml('pin', { star: true }))); }
  ok('⭐은 모두 서로 다른 사람 4명 이상', Pp.every(g => g.ppl >= 4), Pp.map(g => g.name + ' ' + g.ppl + '명').join(' / '));
  const t100names = new Set((typeof TOUR100 !== 'undefined' ? TOUR100 : []).map(e => e.n.replace(/\s+/g, '')));
  const festNames = new Set(((_evtSrc && _evtSrc.length) ? _evtSrc : _EVENTS_DEMO).map(e => (e.title || '').replace(/\s+/g, '')));
  bad = Pp.filter(g => t100names.has(g.name.replace(/\s+/g, '')) || festNames.has(g.name.replace(/\s+/g, '')) || /행사장$/.test(g.name));
  ok('축제 자리·직접 고른 명소가 ⭐ 묶음으로 한 번 더 나오지 않음(이름마다 견본 글 3개까지)', !bad.length, bad.map(g => g.name + ' ' + g.count).join(' '));
  const pop = Pp.find(g => D(LOC, g) <= 1000);

  ok('묶음의 글 수 = 들어간 화면의 글 수', pop && typeof _popAllPosts === 'function' && _popAllPosts(pop).length >= pop.count);

  if (DEMO_REAL) {
  // ── 7. 직접 고른 명소 ──
  if (typeof TOUR100 !== 'undefined') {
    const e = TOUR100.slice().sort((a, b) => D(LOC, a) - D(LOC, b))[0];
    const inS = posts.filter(q => !isDead(q) && _t100PostOk(e, e, q));
    const x = posts.find(q => q.id === 'dt_' + e.id + '_x');
    ok('가장 가까운 명소(' + e.n + ')에 글이 4개 이상 모임(이름 붙은 글 + 600m 안 이름 없는 글)', inS.length >= 4, inS.length + '개');
    ok('명소 반경 안이어도 다른 장소 이름이 붙은 글은 그 명소 글에 안 섞임', x && D(e, x) <= e.r && !_t100PostOk(e, e, x), x ? x.place : '(없음)');
  }
  } else {
  // ── 7. 진짜 장소·축제에는 지어낸 후기가 없다(12-28) ──
  if (typeof TOUR100 !== 'undefined') {
    bad = TOUR100.filter(e => posts.some(q => _isDemoPost(q) && _t100PostOk(e, e, q)));
    ok('직접 고른 명소 어디에도 견본 글이 붙지 않음', !bad.length && !posts.some(p => /^dt_/.test(p.id)), bad.map(e => e.n).slice(0, 5));
  }
  if (_evtSrc && _evtSrc.length) {
    bad = _computeFestivals(null, 0, { limit: 999 }).filter(g => g.posts.some(_isDemoPost));
    ok('진짜 축제 어디에도 견본 글이 붙지 않음', !bad.length && !posts.some(p => p._festDemo), bad.map(g => g.name).slice(0, 5));
  }
  }

  // ── 8. 축제(실제 자료를 못 받았을 때의 견본 축제) ──
  if (!(_evtSrc && _evtSrc.length)) {
    const W = _EVENTS_DEMO.map(e => [e.id, e.title, _festWhen(e)]);
    const has = re => W.some(x => re.test(x[2]));
    ok('견본 축제 상태: 하는 중(종료 D-n) · 오늘 마지막 날 · 곧 시작(D-3) · 3주 뒤(D-21)', has(/진행 중 · 종료 D-\d/) && has(/오늘 마지막 날/) && has(/^D-3 /) && has(/^D-21 /), W.map(x => x[1] + '=' + x[2]).join(' | '));
    const nf = _EVENTS_DEMO.find(e => e.id === 'evn');
    ok("'내 주변 축제'가 처음 반경(1km) 안에 있음", nf && D(LOC, nf) <= 1000, nf ? Math.round(D(LOC, nf)) + 'm' : '(없음)');
    const mo = new Date().getMonth() + 1, winter = mo === 12 || mo <= 2;
    ok('견본 축제 이름이 철에 맞음', !winter || !_EVENTS_DEMO.some(e => /장미|벚꽃|봄꽃|물놀이|여름/.test(e.title)), _EVENTS_DEMO.map(e => e.title).join(', '));
    const fp = posts.filter(p => p._festDemo);
    ok('하는 중인 축제엔 지금 분위기 모먼트, 시작 전 축제엔 실황 모먼트 없음', _EVENTS_DEMO.every(e => { const ps = fp.filter(p => p._festEvId === e.id), live = e.ongoing || e.dday <= 0; return !ps.length || (live ? ps.length === 3 && ps.some(p => p.kind === 'moment') : ps.length === 2 && ps.every(p => p.kind !== 'moment')); }));
  } else ok('(실제 축제 자료를 받은 상태 — 견본 축제 검사는 건너뜀)', true, _evtSrc.length + '개');

  // ── 9. 팔로우(숫자 = 목록) ──
  const all = _DKEYS.concat([me]);
  ok('팔로워·팔로잉이 서로 맞음(A가 B를 팔로우 ⇔ B의 팔로워에 A)', all.every(a => followingOf(a).every(b => followersOf(b).includes(a))) && all.every(b => followersOf(b).every(a => followingOf(a).includes(b))));
  ok('프로필 숫자 = 목록 길이', all.every(u => { const s = fakeFollowStats(u); return s.followers === followersOf(u).length && s.following === followingOf(u).length; }), 'me ' + followersOf(me).length + '/' + followingOf(me).length);

  const hs = _DKEYS.map(k => _handleOf(k));
  ok('견본 사람 아이디(@…)가 번호(d1…)가 아니고 서로 다름', new Set(hs).size === hs.length && hs.every(h => !/^d\d+$/.test(h)), hs.join(' '));

  // ── 10. 알림·저장·댓글·시각 ──
  bad = S.notifs().filter(n => ((n.pid && !posts.some(p => p.id === n.pid)) || !DEMO_PEOPLE[n.fromId]));
  ok('데모가 만든 알림이 없음', !bad.length && !S.notifs().some(n => n._demo));

  bad = demo.filter(p => { const t = (p.cmts || []).map(c => c.txt); return new Set(t).size !== t.length; });
  ok('한 글에 같은 댓글이 두 번 없음', !bad.length, ids(bad));
  ok('글쓴이가 답한 댓글이 있음', demo.some(p => (p.cmts || []).some(c => c.uid === p.uid)));
  bad = demo.filter(p => p.ts > now + 60000 || (p.cmts || []).some(c => c.ts > now + 60000 || c.ts < p.ts - 60000));
  ok('글·댓글 시각이 앞뒤가 맞음(앞날 없음, 댓글은 글 뒤)', !bad.length, ids(bad));
  bad = demo.filter(p => p._needCard || p._needAddr);
  ok('글 카드·주소 채우기가 끝남', !bad.length, ids(bad));
  return R;
})()
