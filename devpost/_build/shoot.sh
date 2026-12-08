#!/bin/zsh
# full-page screenshot: render very tall at 1x, then trim trailing white rows.
set -e
html=$1; out=$2; W=1100; H=${3:-9000}
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; P=$(mktemp -d)
"$CH" --headless=new --user-data-dir=$P --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=6000 --window-size=$W,$H --screenshot="$out.tmp.png" "file://$html" >/dev/null 2>&1
rm -rf $P
last=$(ffmpeg -loglevel error -i "$out.tmp.png" -vf "format=gray" -f rawvideo - | python3 -c "
import sys;W=$W;d=sys.stdin.buffer.read();H=len(d)//W
r=H-1
while r>0 and min(d[r*W:(r+1)*W])>245: r-=1
print(min(H,r+60))")
ffmpeg -loglevel error -y -i "$out.tmp.png" -vf "crop=$W:$last:0:0" "$out"; rm "$out.tmp.png"; echo "$out ${W}x$last"
