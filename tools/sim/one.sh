python3 - "$1" "$2" <<'P'
import json,sys; f='/tmp/pu/ports.json'; p=json.load(open(f)); p[sys.argv[1]]=int(sys.argv[2]); json.dump(p,open(f,'w'))
P
rm -f /tmp/pu/log/$1.out; ENG=${ENG:-} setsid nohup python3 /tmp/pu/phone.py $1 $2 $3 $4 ${5:-393} ${6:-742} > /tmp/pu/log/$1.out 2>&1 < /dev/null &
for i in $(seq 40); do grep -q ready /tmp/pu/log/$1.out 2>/dev/null && break; sleep .5; done; echo on $1
