#!/bin/bash
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
nvm use 20
cd /home/rimsky/receituario
npm run build
pm2 delete receituario 2>/dev/null || true
NODE_ENV=production pm2 start dist/server.cjs --name "receituario"
pm2 save
