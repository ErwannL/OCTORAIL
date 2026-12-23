#!/usr/bin/env bash
# Installe (ou met à jour) le site de téléchargement OCTORAIL sur un serveur Linux avec systemd.
# Usage : sudo bash site/installer.sh [port]     (80 par défaut)
#         sudo HOST=127.0.0.1 bash site/installer.sh 8080     (derrière Caddy, nginx…)
set -euo pipefail
PORT="${1:-80}"; HOST="${HOST:-0.0.0.0}"; ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"; DEST=/opt/octorail-site
[[ "$PORT" =~ ^[0-9]+$ ]] && (( PORT > 0 && PORT < 65536 )) || { echo "Port invalide : $PORT"; exit 1; }
[[ "$HOST" =~ ^[0-9a-fA-F.:]+$ ]] || { echo "Adresse invalide : $HOST"; exit 1; }
[[ $EUID -eq 0 ]] || { echo "À lancer avec sudo : sudo bash site/installer.sh"; exit 1; }
command -v systemctl >/dev/null || { echo "systemd est absent. Lance plutôt : PORT=$PORT node site/serveur.mjs"; exit 1; }
NODE="$(command -v node || true)"
[[ -n "$NODE" ]] && (( $("$NODE" -p 'process.versions.node.split(".")[0]') >= 18 )) || { echo "Il faut Node.js 18 ou plus. Debian/Ubuntu : sudo apt install nodejs"; exit 1; }
NODE="$(readlink -f "$NODE")"
case "$NODE" in /root/*|/home/*) echo "Node est dans $NODE, inaccessible au service. Installe-le pour tout le système : sudo apt install nodejs"; exit 1;; esac
[[ -s "$ICI/release/OCTORAIL.exe" ]] || { echo "release/OCTORAIL.exe est introuvable."; exit 1; }

install -d -m 755 "$DEST/site/img" "$DEST/release"
install -m 644 "$ICI"/site/{serveur.mjs,page.html,icone.png} "$DEST/site/"; install -m 644 "$ICI"/site/img/*.jpg "$DEST/site/img/"
# copie puis renommage : un téléchargement en cours finit avec l'ancien fichier, jamais avec un mélange des deux
for f in version.json LISEZ-MOI.txt OCTORAIL.exe; do install -m 644 "$ICI/release/$f" "$DEST/release/.$f.nouveau"; mv -f "$DEST/release/.$f.nouveau" "$DEST/release/$f"; done

cat > /etc/systemd/system/octorail-site.service <<UNIT
[Unit]
Description=Site de téléchargement OCTORAIL
After=network.target

[Service]
ExecStart="$NODE" $DEST/site/serveur.mjs
Environment=PORT=$PORT HOST=$HOST NODE_ENV=production
DynamicUser=yes
AmbientCapabilities=CAP_NET_BIND_SERVICE
CapabilityBoundingSet=CAP_NET_BIND_SERVICE
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload; systemctl enable -q octorail-site; systemctl restart octorail-site
CIBLE="$HOST"; [[ "$HOST" == 0.0.0.0 ]] && CIBLE=127.0.0.1
for _ in $(seq 20); do "$NODE" -e 'fetch(process.argv[1]).then(r=>process.exit(r.ok?0:1),()=>process.exit(1))' "http://$CIBLE:$PORT/version.json" && { echo "Site en ligne sur le port $PORT."; echo "Pare-feu actif ? Ouvre le port, par exemple : sudo ufw allow $PORT/tcp"; exit 0; }; sleep 0.5; done
echo "Le site ne répond pas. Journal : journalctl -u octorail-site -n 30"; exit 1
