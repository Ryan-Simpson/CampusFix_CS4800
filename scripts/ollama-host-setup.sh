#!/usr/bin/env bash
# CampusFix: set up this PC as the Ollama host, reachable over NetBird only.
# Run on the GPU PC with: sudo bash scripts/ollama-host-setup.sh
set -euo pipefail

NB_IP=${NB_IP:-100.81.171.199}   # this PC's NetBird address (see: netbird status)
NB_IF=${NB_IF:-wt0}              # NetBird network interface

# 1. Install Ollama (official script; sets up the "ollama" systemd service).
if ! command -v ollama >/dev/null; then
  curl -fsSL https://ollama.com/install.sh | sh
fi

# 2. Listen ONLY on the NetBird address, start after NetBird, retry until
#    that address exists, and keep the model loaded for 30 minutes.
mkdir -p /etc/systemd/system/ollama.service.d
cat > /etc/systemd/system/ollama.service.d/campusfix.conf <<EOF
[Unit]
After=netbird.service network-online.target
Wants=network-online.target netbird.service
StartLimitIntervalSec=0

[Service]
Environment="OLLAMA_HOST=${NB_IP}:11434"
Environment="OLLAMA_KEEP_ALIVE=30m"
Restart=always
RestartSec=5
EOF
systemctl daemon-reload
systemctl enable ollama
systemctl restart ollama

# 3. Firewall (backup layer): allow 11434 on NetBird, block it everywhere else.
ufw allow in on "${NB_IF}" to any port 11434 proto tcp comment 'Ollama over NetBird'
ufw deny 11434/tcp comment 'Ollama blocked off NetBird'

sleep 3
echo "--- Ollama service:"; systemctl is-active ollama
echo "--- Listening on:"; ss -ltn | grep 11434 || echo "NOT LISTENING (check: journalctl -u ollama -n 30)"
echo "--- ufw rules for 11434:"; ufw status | grep 11434
