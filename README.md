# OCTORAIL

> *Huit voies. Huit mondes. Un seul réseau à rallumer.*

Jeu coop (1 à 8 joueurs) d'aventure ferroviaire et d'automatisation sur **Halcyre**, une planète-musée dont le réseau de trains en étoile, **L'Octave**, a déraillé. Chaque joueur a son train, une base partagée au centre (le Moyeu), et huit mondes absurdes à rallumer en ramenant chez eux les robots-gardiens perdus.

Game design complet : [`docs/GDD.md`](docs/GDD.md)

## Ce qu'on peut faire (v46)

- **Le Moyeu** : capsules cryo, Comptoir, Charbonnière, Château d'eau, Hall des trouvailles, 8 quais.
- **Poussière-sur-Rail** (western) : mesas, cactus, pépites d'Or-moteur qui fuient, ville avec cactus-automates pianistes.
- **Gelure** : la voie traverse un **tsunami gelé** ; cristaux de glace-mémoire qui rejouent des souvenirs ; froid (jauge de chaleur).
- **Néon-Bas, l'Archipel Suspendu, les Entrailles, le Colosse, Chronocline, Fonderie-Rêve** : ouverts, chacun avec son gardien à ramener, sa musique et sa richesse à récolter.
- **Richesses** : une par monde (ambre, puces, plumes, secondes perdues, or-moteur, glace-mémoire, cire, mycélium). Les vendre rapporte des crédits **et** remplit la Réserve du Moyeu.
- **Atelier du Moyeu** : le diesel « Grand-Vent » (137 km/h), « L'Octave » des Bâtisseurs (198 km/h, une fois les 8 gardiens rentrés) et 6 améliorations.
- **Commandes** : 3 demandes en cours au Comptoir, prime toutes les 5 livraisons.
- **Événements** : météorites, train fantôme, ruée, éternuement du Colosse, panne de Néon-Bas, grève de la gravité, heure de pointe.
- **La neuvième voie** : la fin du jeu, depuis l'Observatoire, avec L'Octave.
- **Trains** : draisine à bras (il faut pomper !) → locomotive à vapeur (pelleter le charbon, gérer pression et eau), wagons modulaires, aiguillages, croisements labyrinthe entre l'Ouest et le Sud-Ouest.
- **Quête complète** : réveil → or → locomotive → ville → le Shérif-7 figé dans la glace → chalumeau + wagon-vitrine → retour au piédestal → cinématique → *1 / 8*.
- **Multijoueur** 1-8 par code de salon (WebSocket), progression partagée.
- **Audio 100 % procédural** : musique générative par monde, rythme lié à la vitesse du train, sifflet spatialisé, chuff de la vapeur.
- **VFX** : fumée, vapeur, étincelles de frein, neige, poussière, feux d'artifice, bloom, ciel shader.

Aucun asset externe : tout (modèles, textures, sons, musique) est généré par le code.

## Lancer

```bash
npm install
npm start          # build + serveur sur http://localhost:8787 (solo + multijoueur)
```

Développement : `npm run dev` (Vite, port 5173) + `npm run server` dans un autre terminal pour le multijoueur.

## Contrôles

| | |
|---|---|
| Souris | regarder (clic pour capturer) |
| ZQSD / WASD | marcher · en cabine : Z/W avancer, S reculer |
| Maj | courir |
| E | interagir / monter-descendre du train |
| F | pomper (draisine) · pelleter (vapeur) · maintenir : miner / faire fondre |
| A / D | aiguillage : bifurcation / tout droit |
| Espace | sauter · frein |
| H | sifflet |
| M | plan du réseau |

`?debug` dans l'URL donne 2000 crédits pour tester.

## Site de téléchargement (serveur Linux)

`site/` contient une page web qui propose `release/OCTORAIL.exe`. Il faut Node 18+ et systemd, rien à compiler. Depuis le dépôt, sur le serveur :

```bash
sudo bash site/installer.sh
```

Le site tourne sur le port 80 et redémarre avec le serveur. Pour publier une nouvelle version : `git pull`, puis la même commande. Désinstaller : `sudo systemctl disable --now octorail-site`, puis supprimer `/opt/octorail-site` et `/etc/systemd/system/octorail-site.service`.

Avec un nom de domaine en HTTPS, garder le site en local et mettre Caddy devant (`/etc/caddy/Caddyfile` : `mon-domaine.fr { reverse_proxy 127.0.0.1:8080 }`, sur trois lignes) :

```bash
sudo HOST=127.0.0.1 bash site/installer.sh 8080
```

Essai rapide sans installation : `node site/serveur.mjs` (port 8080).

## Tests

Le jeu doit être construit et servi sur le port 8787 (`npm start`), et Playwright installé. `node tools/v45-test.cjs [economie|trains|evenements|fin]` vérifie le contenu de la v45 dans le vrai jeu ; les autres `tools/*-test.cjs` couvrent collisions, caméra, voies et objets flottants.

## Technique

Three.js + Vite, serveur Node (`ws`). Application Windows : `OCTO_VERSION=x.y.z node tools/build-desktop.mjs` (Electron). Prévu : Steamworks pour la version Steam.
