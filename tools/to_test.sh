#!/bin/bash
# 시험용에 먼저 올리기(12-28 사용자) — 실제 앱(main의 index.html·css·js)은 그대로 두고 test/ 폴더만 바꾼다.
#  아직 '좋아'를 못 받은 수정은 next 가지에 모인다. 여러 대화가 같이 쓴다.
#  1) git fetch && git checkout -B next origin/next   (main에서 고친 게 있으면 먼저 커밋)
#  2) 고치고 커밋 — 승인 하나에 커밋 하나, 다른 것과 섞지 않는다
#  3) bash tools/to_test.sh       → 시험용 주소에 올라간다
#  4) '좋아'를 받으면 main에서: git cherry-pick <그 커밋> → 평소처럼 stamp·올리기 → 그 뒤 next에서 3)을 한 번 더
set -e
cd "$(git rev-parse --show-toplevel)"
[ "$(git branch --show-current)" = next ] || { echo "next 가지에서 하세요 (이 파일 맨 위 1번)"; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "커밋 안 한 것이 있어요"; exit 1; }
git fetch -q origin
git merge -q --no-edit origin/next
# test/ 폴더는 만들어지는 것이라 겹쳐도 상관없다 — 나머지가 겹치면 멈춘다
git merge -q --no-edit origin/main || { git checkout -q --theirs -- test 2>/dev/null || true; git add -A test; [ -z "$(git diff --name-only --diff-filter=U)" ] || { echo "겹친 파일이 있어요 — 둘 다 살려 고친 뒤 커밋하고 다시:"; git diff --name-only --diff-filter=U; exit 1; }; git commit -qm "main 합치기"; }
python3 tools/build_test.py
git add -A test && { git diff --cached --quiet || git commit -qm "시험용 만들기"; }
git -c push.negotiate=true push -q origin HEAD:next
W=$(mktemp -d); git worktree add -q --detach "$W" origin/main
rm -rf "$W/test"; cp -r test "$W/test"
( cd "$W" && git add -A test && { git diff --cached --quiet || git commit -qm "시험용 올리기(실제 앱은 그대로)"; } && git -c push.negotiate=true push -q origin HEAD:main )
git worktree remove --force "$W"
grep -o '버전 [0-9-]* [0-9:]*' test/index.html | head -1
