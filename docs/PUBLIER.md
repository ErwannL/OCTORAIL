# Publier une version d'OCTORAIL.exe

Une version fusionnée sur la branche par défaut part chez **tous** les joueurs : le jeu la télécharge à son lancement suivant, et le site de téléchargement la reprend en quelques minutes.

## 1. Construire

Marche sous Linux, sans Wine. Une fois pour toutes, installer les outils :

```bash
mkdir -p /tmp/elec && cd /tmp/elec && npm init -y && npm i electron-builder@26 resedit@1
```

Puis, dans le dépôt :

1. Augmenter `version` dans `package.json` (`1.0.48` devient `1.0.49`). Le jeu, l'exe et la fiche de version la lisent tous là.
2. Lancer les tests : `node tools/maj-test.cjs && node tools/salon-test.cjs`
3. Construire : `npm ci && node tools/build-desktop.mjs` (environ 4 minutes).

## 2. Commiter en deux fois

```bash
git add -A && git commit -m "OCTORAIL 1.0.49"
```

```bash
node tools/version-json.mjs && git commit -am "Fiche de version 1.0.49"
```

La fiche `release/version.json` donne l'empreinte de l'exe et l'adresse du commit précis qui le contient. Un seul commit ne suffit donc pas. Un jeu installé ignore une fiche sans empreinte, et refuse un exe dont l'empreinte ne correspond pas.

Vérifier avant de pousser :

```bash
node tools/version-json.mjs --check
```

## 3. Essayer sous Windows, puis fusionner

Pousser la branche, et essayer la mise à jour elle-même depuis une branche, sans toucher aux joueurs. Dans PowerShell, à côté d'un exe déjà téléchargé :

```powershell
$env:OCTO_FAKE_VERSION = '1.0.1'; $env:OCTO_BRANCH = 'nom-de-la-branche'; .\OCTORAIL.exe
```

Fusionner ensuite avec un **commit de fusion** ou un « squash » : l'adresse du commit reste valable dans les deux cas, GitHub garde les commits d'une PR.

## À savoir

- GitHub refuse les fichiers de plus de 100 Mio, et l'exe en fait déjà 98. S'il grossit encore, il faudra le publier dans une « Release » GitHub : `maj.cjs` accepte déjà ces adresses, mais le site de téléchargement lit l'exe dans `release/`.
- L'exe n'est pas signé. Windows affiche donc « Windows a protégé votre ordinateur » au premier lancement. Il faut un certificat payant pour l'éviter.
- Electron ne corrige que ses trois dernières versions majeures. Le numéro est dans `tools/build-desktop.mjs`.
