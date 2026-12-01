#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/health-insight}"
SERVER_ID="${SERVER_ID:-web}"

echo "Installing application in ${APP_DIR}"
sudo mkdir -p "${APP_DIR}"
sudo cp -a . "${APP_DIR}/"
cd "${APP_DIR}"

if command -v docker >/dev/null 2>&1; then
  sudo SERVER_ID="${SERVER_ID}" docker compose up -d --build
  sudo cp nginx.conf /etc/nginx/sites-available/health-insight
  sudo ln -sfn /etc/nginx/sites-available/health-insight /etc/nginx/sites-enabled/health-insight
  sudo nginx -t
  sudo systemctl reload nginx
else
  if command -v node >/dev/null 2>&1; then
    npm ci --omit=dev
    cat >/tmp/health-insight.service <<EOF
[Unit]
Description=HealthInsight
After=network.target

[Service]
Type=simple
WorkingDirectory=${APP_DIR}
Environment=NODE_ENV=production
Environment=PORT=3000
Environment=SERVER_ID=${SERVER_ID}
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
    sudo cp /tmp/health-insight.service /etc/systemd/system/health-insight.service
    sudo cp nginx.conf /etc/nginx/sites-available/health-insight
    sudo ln -sfn /etc/nginx/sites-available/health-insight /etc/nginx/sites-enabled/health-insight
    sudo systemctl daemon-reloadk
    sudo systemctl enable site--now health-insight 
    sudo nginx -t
    sudo rsystemctl reload nginx 
  else
    echo "Node.js is required on the web server." >&2
    exit 1
  fi
  fi