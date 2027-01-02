// 백업과 되살리기(12-28, 로그인·서버 대화). 연습: cd 이 폴더, npm i @electric-sql/pglite 한 곳에서 node practice.mjs
//  · dumpSql(표 목록) = 서버에서 한 번 물으면 모든 표가 한 덩어리로 나오는 질문. 서버를 바꾸지 않는다(읽기만).
//  · restore(db, 덩어리) = 빈 서버(server/sql의 규칙을 먼저 넣은 곳)에 그대로 다시 넣는다. 한 줄이라도 안 맞으면 통째로 되돌린다.
//  · 받은 덩어리에는 글·정확한 자리·로그인 번호가 들어 있다 — 저장소(누구나 볼 수 있음)에 절대 올리지 말 것.
//  · 사진 파일은 여기에 안 들어 있다(사진 창고는 표와 따로다). 이름 목록만 넣어 무엇이 빠졌는지 알 수 있게 한다.
export const TABLES=['auth.users','auth.identities','public.profiles','private.consents','private.posts','private.likes','private.cmts','private.blocks','private.reports','private.follows','private.checkins','private.mine','private.avatars','private.saves','private.prefs','private.msgs','private.staff','private.stops','private.ops_log','private.came_back','private.gate','private.invites','private.invite_uses','private.seen','private.kplaces'];   // 넣는 차례(앞의 것이 있어야 뒤의 것이 들어간다). 새 표를 만들면 여기에 더하고 server/sql의 private.dump_all()도 맞춘다(009 시험이 견준다). 일부러 뺀 것: keys(열쇠)·gone(탈퇴한 사람 표시)·edits(고치는 중)
const AUTH={'auth.users':['id','aud','role','raw_app_meta_data','raw_user_meta_data','created_at','last_sign_in_at'],'auth.identities':['id','user_id','provider','provider_id','identity_data','created_at']};   // 로그인 쪽은 다시 이어지는 데 필요한 칸만
export const dumpSql=tables=>`select jsonb_build_object('at',now(),'files',(select coalesce(jsonb_agg(name order by name),'[]') from storage.objects where bucket_id='posts'),${tables.map(t=>`'${t}',(select coalesce(jsonb_agg(${AUTH[t]?`jsonb_build_object(${AUTH[t].map(c=>`'${c}',x.${c}`).join(',')})`:'to_jsonb(x)'} order by to_jsonb(x)::text),'[]') from ${t} x)`).join(',')}) as d`;
export async function restore(db,d){ await db.transaction(async tx=>{ for(const t of TABLES){ const rows=d[t]; if(!rows||!rows.length) continue; const [s,n]=t.split('.');
  const has=(await tx.query(`select column_name c from information_schema.columns where table_schema=$1 and table_name=$2 and is_generated='NEVER'`,[s,n])).rows.map(r=>r.c), cols=Object.keys(rows[0]).filter(c=>has.includes(c)).map(c=>`"${c}"`).join(',');
  const lost=Object.keys(rows[0]).filter(c=>!has.includes(c)&&c!=='nick_key'); if(lost.length) throw new Error(`${t}에 없는 칸: ${lost}`);
  await tx.query(`insert into ${t}(${cols}) overriding system value select ${cols} from jsonb_populate_recordset(null::${t},$1::jsonb)`,[JSON.stringify(rows)]);
  if(['private.reports','private.ops_log'].includes(t)) await tx.query(`select setval(pg_get_serial_sequence('${t}','id'),(select max(id) from ${t}))`); } }); }
