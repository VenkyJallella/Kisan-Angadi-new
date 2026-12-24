#!/bin/sh
# One-time server setup (Ubuntu/Debian). Run as root on the VPS: sh setup-server.sh
set -eu
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sh
fi
if command -v ufw >/dev/null; then
  ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 443/udp && ufw --force enable
fi
echo "Docker $(docker --version)"
