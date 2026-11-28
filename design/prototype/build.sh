#!/bin/sh
d=design/prototype
cd "$d"
cat partA.html partA2.html partB.html partC.js partC2.js partD.js partE.js partF.js partG.js > agent-giorgi-prototype.html
{ printf '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>\n';
  cat agent-giorgi-prototype.html;
  printf '\n</body></html>\n'; } > bare/index.html
echo "built $(wc -c < agent-giorgi-prototype.html) bytes"
