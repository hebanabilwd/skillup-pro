#!/usr/bin/env bash
# one-shot: build the app and publish it to GitHub Pages (gh-pages) + commit source to main
set -uo pipefail
cd /workspace/skillup-pro
export GIT_SSH_COMMAND="ssh -i $HOME/.ssh/skillup_deploy -o StrictHostKeyChecking=no"
echo "[deploy] start $(date +%H:%M:%S)"
rm -rf node_modules/.vite/lock
rm -rf dist
NODE_OPTIONS=--max-old-space-size=4096 npx vite build --minify false --sourcemap false --logLevel warn || { echo "[deploy] BUILD FAILED"; exit 1; }
ASSET=$(grep -o 'index-[A-Za-z0-9_-]*\.js' dist/index.html | head -1)
echo "[deploy] built asset $ASSET $(date +%H:%M:%S)"
git add -A src db 2>/dev/null
git -c user.email=a@b -c user.name=skillup commit -qm "deploy $(date +%H:%M)" 2>/dev/null || true
git push -q git@github.com:hebanabilwd/skillup-pro.git main || echo "[deploy] main push failed"
rm -rf /tmp/ghp && mkdir -p /tmp/ghp && cp -r dist/* /tmp/ghp/
cd /tmp/ghp && git init -q && git add -A && git -c user.email=a@b -c user.name=skillup commit -qm deploy >/dev/null && git push -q -f git@github.com:hebanabilwd/skillup-pro.git HEAD:gh-pages || { echo "[deploy] PAGES PUSH FAILED"; exit 1; }
echo "[deploy] DONE $ASSET $(date +%H:%M:%S)"
