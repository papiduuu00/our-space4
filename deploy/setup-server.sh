#!/usr/bin/env bash
# ============================================================================
#  One-time preparation of a fresh Oracle Cloud (Ubuntu) server for Our Space.
#  Safe to run more than once.   Usage:  bash setup-server.sh
# ============================================================================
set -euo pipefail

echo "==> Updating the system"
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get upgrade -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y \
  git curl ca-certificates iptables-persistent unattended-upgrades

echo "==> Opening ports 80 + 443 in the server's own firewall"
# Oracle's Ubuntu image ends INPUT with a REJECT rule, so insert ours before it.
for port in 80 443; do
  for proto in tcp udp; do
    [ "$proto" = udp ] && [ "$port" = 80 ] && continue
    if ! sudo iptables -C INPUT -p "$proto" --dport "$port" -m state --state NEW -j ACCEPT 2>/dev/null; then
      sudo iptables -I INPUT 5 -p "$proto" --dport "$port" -m state --state NEW -j ACCEPT
    fi
  done
done
sudo netfilter-persistent save

echo "==> Adding swap (helps small servers build the website)"
if ! swapon --show | grep -q .; then
  sudo fallocate -l 4G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "==> Installing Docker"
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sudo sh
fi
sudo usermod -aG docker "$USER"

# Keep container logs from slowly filling the disk.
if [ ! -f /etc/docker/daemon.json ]; then
  echo '{ "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "3" } }' \
    | sudo tee /etc/docker/daemon.json >/dev/null
  sudo systemctl restart docker
fi

echo "==> Turning on automatic security updates"
sudo dpkg-reconfigure -f noninteractive unattended-upgrades

echo
echo "Done. Log out and back in once (so Docker works without sudo):"
echo "  exit"
