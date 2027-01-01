#!/bin/bash
# 새 주소(https://pinspotkr.pages.dev)에 모아서 올리기(1-1 사용자) — 지금 main에 있는 앱과 시험용을 그대로 live 가지로 보낸다.
#  클라우드플레어는 live 가지만 보고 올린다. 한 달 500번까지라 고칠 때마다 돌리지 말고, 하루 한 번쯤이나 사용자가 "올려"라고 할 때만.
set -e
cd "$(git rev-parse --show-toplevel)"
git fetch -q origin
[ "$(git rev-parse origin/main)" = "$(git rev-parse origin/live)" ] && { echo "새로 올릴 것이 없어요"; exit 0; }
echo "이번에 같이 올라가는 것: $(git rev-list --count origin/live..origin/main)개"
git push -q origin origin/main:refs/heads/live
git show origin/main:test/index.html | grep -o '버전 [0-9-]* [0-9:]*' | head -1
