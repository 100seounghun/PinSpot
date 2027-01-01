for n in "$@"; do pgrep -f "phone.py $n " | xargs -r kill; done
