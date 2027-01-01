pkill -f fake_sb.mjs; pkill -f /tmp/pu/phone.py; sleep 1
cd /home/claude/pinspot-next; PGLITE=/tmp/sb/node_modules/@electric-sql/pglite/dist/index.js nohup node tools/fake_sb.mjs 8787 > /tmp/pu/log/server.log 2>&1 &
for i in $(seq 60); do curl -s -m 1 -o /dev/null http://127.0.0.1:8787/auth/v1/settings && break; sleep .5; done; echo server up
