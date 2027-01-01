import sys,json,urllib.request,urllib.error
def sql(q,args=None):
    try: return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8787/__admin/sql',data=json.dumps({'sql':q,'args':args or []}).encode(),method='POST'),timeout=60).read())['rows']
    except urllib.error.HTTPError as e: raise SystemExit(e.read().decode()[:500])
def ex(q): urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8787/__admin/exec',data=json.dumps({'sql':q}).encode(),method='POST'),timeout=60).read()
def shift(h):   # 시계를 h시간 뒤로 넘긴 것과 같게: 적힌 시각을 모두 h시간 앞당긴다
    cols=sql("select n.nspname s,c.relname t,a.attname a,format_type(a.atttypid,null) ty from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','private') and c.relkind='r' and a.attnum>0 and not a.attisdropped and a.attgenerated='' and format_type(a.atttypid,null) in('timestamp with time zone','date')")
    q="begin; set local session_replication_role=replica;"
    for c in cols:
        if c['t']=='fest': continue
        if c['ty']=='date' and h<24: continue
        q+=f'update "{c["s"]}"."{c["t"]}" set "{c["a"]}"="{c["a"]}"-interval \'{h} hours\';' if c['ty']!='date' else f'update "{c["s"]}"."{c["t"]}" set "{c["a"]}"="{c["a"]}"-{h//24};'
    ex(q+'commit;'); print('넘김',h,'시간',len(cols),'칸')
if __name__=='__main__':
    if sys.argv[1]=='shift': shift(int(sys.argv[2]))
    else: print(json.dumps(sql(' '.join(sys.argv[1:])),ensure_ascii=False,indent=0))
