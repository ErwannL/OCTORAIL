# Déployer le site de téléchargement d'OCTORAIL

Ce guide met en ligne, sur un serveur Linux, la page où les visiteurs téléchargent `OCTORAIL.exe`.

## 1. Ce qu'il faut

- Un serveur Linux avec systemd (Debian 12+, Ubuntu 24.04+ ou équivalent) et un accès `sudo`.
- `git` et Node.js 18 ou plus.
- Environ 500 Mo de disque libre.
- Le port 80 libre et ouvert (80 et 443 pour le HTTPS).

Installer git et Node.js :

```bash
sudo apt update && sudo apt install -y git nodejs
```

Vérifier la version de Node.js :

```bash
node -v
```

Si elle est inférieure à 18 (c'est le cas sur Ubuntu 22.04), installer une version récente depuis NodeSource :

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
```

Ne pas utiliser `nvm` : il range Node.js dans un dossier personnel que le service ne peut pas lire.

## 2. Installer le site

```bash
git clone --depth 1 https://github.com/ErwannL/OCTORAIL.git
```

```bash
cd OCTORAIL
```

```bash
sudo bash site/installer.sh
```

Le script doit finir par « Site en ligne sur le port 80. » Il copie le site dans `/opt/octorail-site` et crée le service `octorail-site`, qui redémarre avec le serveur.

Pour un autre port, par exemple 8080 :

```bash
sudo bash site/installer.sh 8080
```

## 3. Ouvrir le pare-feu

Avec `ufw` :

```bash
sudo ufw allow 80/tcp
```

Chez un hébergeur cloud, ouvrir aussi le port dans son interface (« groupe de sécurité » ou « pare-feu réseau »).

## 4. Vérifier

Sur le serveur, cette commande affiche la version, la taille et l'empreinte de l'exe :

```bash
curl http://localhost/version.json
```

Puis, depuis un autre appareil, ouvrir `http://ADRESSE-IP-DU-SERVEUR` et cliquer sur « Télécharger pour Windows ».

## 5. Nom de domaine et HTTPS (conseillé)

Les navigateurs se méfient des `.exe` téléchargés sans HTTPS. Caddy obtient et renouvelle le certificat tout seul.

1. Chez le vendeur du domaine, créer un enregistrement DNS de type `A` vers l'adresse IP du serveur.

2. Passer le site en local, sur le port 8080 :

   ```bash
   sudo HOST=127.0.0.1 bash site/installer.sh 8080
   ```

3. Installer Caddy (si le paquet est introuvable, suivre <https://caddyserver.com/docs/install>) :

   ```bash
   sudo apt install -y caddy
   ```

4. Mettre ceci dans `/etc/caddy/Caddyfile`, avec le vrai domaine. Si d'autres sites y sont déjà, ajouter le bloc sans rien effacer :

   ```
   mon-domaine.fr {
       reverse_proxy 127.0.0.1:8080
   }
   ```

5. Ouvrir les ports et recharger Caddy :

   ```bash
   sudo ufw allow 80/tcp && sudo ufw allow 443/tcp
   ```

   ```bash
   sudo systemctl reload caddy
   ```

Le site répond alors sur `https://mon-domaine.fr`.

## 6. Publier une nouvelle version du jeu

Une fois la nouvelle version livrée sur le dépôt (voir [`PUBLIER.md`](PUBLIER.md)), dans le dossier `OCTORAIL` du serveur :

```bash
git pull
```

Puis relancer **la même commande d'installation qu'au départ** (avec le même port et le même `HOST`) :

```bash
sudo bash site/installer.sh
```

ou, derrière Caddy :

```bash
sudo HOST=127.0.0.1 bash site/installer.sh 8080
```

Le site redémarre : un téléchargement en cours est coupé, mais le navigateur peut le relancer.

## 7. Commandes utiles

État du site :

```bash
systemctl status octorail-site
```

Derniers messages :

```bash
journalctl -u octorail-site -n 50
```

Redémarrer :

```bash
sudo systemctl restart octorail-site
```

## 8. En cas de problème

| Symptôme | Cause probable | Solution |
|---|---|---|
| « Il faut Node.js 18 ou plus » | Node.js absent ou trop ancien | Étape 1, NodeSource |
| « Node est dans /root ou /home » | Node.js installé avec `nvm` | L'installer avec `apt` |
| « Le site ne répond pas » et « port déjà pris » dans le journal | Un autre serveur web occupe le port | Prendre un autre port, ou passer par l'étape 5 |
| Marche sur le serveur, pas depuis l'extérieur | Pare-feu | Étape 3, y compris chez l'hébergeur |
| La page affiche une ancienne version | Installateur non relancé après `git pull` | Étape 6 |
| Pas de HTTPS | DNS pas encore actif, ou port 80/443 fermé | Attendre, puis `journalctl -u caddy -n 50` |

Pour voir ce qui occupe le port 80 :

```bash
sudo ss -ltnp 'sport = :80'
```

## 9. Désinstaller

```bash
sudo systemctl disable --now octorail-site
```

```bash
sudo rm -r /opt/octorail-site /etc/systemd/system/octorail-site.service && sudo systemctl daemon-reload
```
