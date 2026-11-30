#!/bin/zsh
set -eu
cd -- "${0:A:h}"
url="http://127.0.0.1:8765/"
if /usr/sbin/lsof -nP -iTCP:8765 -sTCP:LISTEN >/dev/null 2>&1; then
  print "Port 8765 is already in use. Close the other server before starting this one."
  exit 1
fi
python3 -m http.server 8765 --bind 127.0.0.1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
trap 'exit 0' HUP INT TERM
for attempt in {1..30}; do
  if /usr/bin/curl --noproxy '*' -fsS "${url}manifest.webmanifest" >/dev/null 2>&1; then
    /usr/bin/open "$url"
    wait "$server_pid"
    exit
  fi
  kill -0 "$server_pid" 2>/dev/null || break
  sleep 0.1
done
print "Couldn’t start the local server."
exit 1
