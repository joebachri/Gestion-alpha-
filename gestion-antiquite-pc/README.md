# gestion antiquite PC

Version bureau installable pour **Windows (`.exe`)** et **macOS (`.dmg` / `.zip`)** de **Gestion Antiquités**, générée à partir du même code source web et serveur SQLite, en conservant l'intégralité de l'interface et des fonctionnalités d'origine.

## Prérequis (Windows / Mac)

- Node.js 22+
- Dépendances installées à la racine et dans `gestion-antiquite-pc/`

## Lancer en mode bureau local

```bash
npm install --legacy-peer-deps
npm run build
cd gestion-antiquite-pc
npm install --legacy-peer-deps
npm start
```

## Générer les installateurs

### Sur Windows (`.exe`)

```bash
cd gestion-antiquite-pc
npm run pack:win
```

Fichiers générés dans `gestion-antiquite-pc/release/` :
- `gestion-antiquite-PC-Setup-1.0.0.exe` (installateur Windows)
- `gestion-antiquite-PC-Portable-1.0.0.exe` (exécutable portable sans installation)

### Sur macOS (`.dmg` et `.zip` — Apple Silicon & Intel)

```bash
cd gestion-antiquite-pc
npm run pack:mac
```

Fichiers générés dans `gestion-antiquite-pc/release/` :
- `gestion-antiquite-Mac-arm64-1.0.0.dmg` (Mac M1/M2/M3/M4)
- `gestion-antiquite-Mac-x64-1.0.0.dmg` (Mac Intel)
- Archives `.zip` correspondantes

## Stockage & Sécurité locale

- **Windows** : `%APPDATA%\gestion antiquite PC\data\babsaida.db`
- **macOS** : `~/Library/Application Support/gestion antiquite PC/data/babsaida.db`
- Le moteur local écoute uniquement sur l'interface locale (`127.0.0.1`) avec un jeton secret éphémère par lancement, isolation de processus (`sandbox`, `contextIsolation`) et contrôle strict de navigation.
