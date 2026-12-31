#!/usr/bin/env bash
# Prepares a fresh Ubuntu 24.04 Oracle server: opens ports 80/443, installs Caddy and Node.js.
# Runs on the server and is safe to run again. scripts/setup-server.sh sends it there.
set -euo pipefail
sudo cp -n /etc/iptables/rules.v4 /etc/iptables/rules.v4.before-caddy
if ! sudo iptables -C INPUT -p tcp -m state --state NEW -m multiport --dports 80,443 -j ACCEPT 2>/dev/null; then
  n=$(sudo iptables -L INPUT --line-numbers -n | awk '$2=="REJECT"{print $1; exit}')
  sudo iptables -I INPUT "$n" -p tcp -m state --state NEW -m multiport --dports 80,443 -j ACCEPT
fi
sudo netfilter-persistent save
sudo iptables -S INPUT
export DEBIAN_FRONTEND=noninteractive
sudo apt-get update -qq
sudo apt-get install -y -qq curl gnupg >/dev/null
curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | sudo gpg --batch --yes --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
sudo apt-get update -qq
sudo -E apt-get install -y -qq caddy
# Node.js 24 (long-term support) for the card rooms, from the NodeSource package repository.
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource.gpg.key | sudo gpg --batch --yes --dearmor -o /usr/share/keyrings/nodesource.gpg
sudo chmod o+r /usr/share/keyrings/nodesource.gpg
echo "deb [signed-by=/usr/share/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main" | sudo tee /etc/apt/sources.list.d/nodesource.list
sudo apt-get update -qq
sudo -E apt-get install -y -qq nodejs
sudo install -d -o ubuntu -g ubuntu /srv/puzzles /srv/card-server
caddy version
node --version
