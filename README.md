# Site de la Division Provinciale des Affaires Coutumières

Site institutionnel simple : **backend Python 3.12 (FastAPI, SQLite en local et PostgreSQL en production)** et **frontend React (Vite)**.
Le contenu des bureaux (attributions, activités, effectifs) vient du cadre organique et se trouve dans
`backend/app/data/division.json`.

```
division-affaires-coutumieres/
├── backend/
│   ├── app/
│   │   ├── main.py            # application FastAPI (sert aussi le site compilé)
│   │   ├── config.py          # variables d'environnement
│   │   ├── database.py        # PostgreSQL en production, SQLite en local
│   │   ├── security.py        # jeton de l'espace du personnel
│   │   ├── schemas.py         # validation des données
│   │   ├── routers/           # public.py, admin.py
│   │   └── data/division.json # structure de la Division (cadre organique)
│   ├── tests/test_api.py
│   ├── requirements.txt / requirements-dev.txt
│   └── .env.example
└── frontend/
    ├── src/ (pages, components, api.js, styles.css)
    ├── index.html, vite.config.js, package.json
```

## Démarrage en développement

Prérequis : Python 3.12 (par exemple avec `pyenv install 3.12`) et Node.js 18 ou plus.

**1. Backend**
```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate            # Windows : .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env                 # puis renseignez ADMIN_TOKEN
python -c "import secrets; print(secrets.token_urlsafe(48))"   # génère un jeton
uvicorn app.main:app --reload --port 8000
```
Documentation interactive de l'API : http://127.0.0.1:8000/docs

Sous Windows PowerShell, si l'activation `.venv\Scripts\Activate.ps1` est bloquée,
installez et lancez l'API directement avec le Python du projet :
```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

**2. Frontend** (dans un second terminal)
```bash
cd frontend
npm install
npm run dev
```
Ouvrez http://localhost:5173 : les appels `/api` sont transmis au backend.

**3. Tests du backend**
```bash
cd backend && pytest
```

## Installation sur mobile et ordinateur

Le frontend est une application web progressive (PWA). Après compilation et déploiement sous HTTPS,
les visiteurs peuvent l’installer depuis leur navigateur : Chrome et Edge proposent le bouton **Installer** ;
sur iPhone ou iPad, utilisez **Partager**, puis **Sur l’écran d’accueil**. L’application garde en cache
son interface et les dernières réponses publiques consultées pour rester partiellement accessible hors ligne.
Les formulaires et l’administration nécessitent toujours une connexion.

### Notifications des publications

Les visiteurs peuvent activer **Recevoir les nouvelles publications** depuis l’application. L’autorisation est
propre à chaque navigateur et appareil : les alertes partent ensuite vers tous les appareils inscrits lorsqu’une
actualité, un document, un média ou un profil public d’agent est publié. L’application utilise les notifications
Web Push du navigateur; elle ne collecte pas les numéros de téléphone ni les adresses courriel des visiteurs.
Une désinscription est possible depuis le même appareil. Le navigateur peut aussi désactiver les notifications
dans ses paramètres.

Pour activer le service, générez une paire VAPID P-256 depuis `backend` avec `python -m app.generate_vapid_keys`.
Copiez la clé publique dans `VAPID_PUBLIC_KEY` et la clé privée DER/base64url dans `VAPID_PRIVATE_KEY` (à garder
secrète); définissez aussi `VAPID_SUBJECT` avec une adresse `mailto:` de contact. Sur Vercel, ajoutez-les aux variables
de l’environnement **Production**, puis redéployez. Sans ces clés, le bloc
d’activation reste masqué et les publications continuent de fonctionner normalement. Les anciennes inscriptions
invalides sont supprimées lorsqu’un service Push indique que l’appareil n’est plus inscrit.

## Mise en production

```bash
cd frontend && npm install && npm run build      # crée frontend/dist
cd ../backend && uvicorn app.main:app --host 0.0.0.0 --port 8000
```
Le backend sert alors l'API et le site sur le même port. Placez un serveur web (Nginx, Caddy)
avec HTTPS devant. En production Vercel, les publications vont dans PostgreSQL et les fichiers dans
un stockage Vercel Blob public connecté au projet. En local, les fichiers restent dans
`backend/data/uploads/` et la base SQLite dans `backend/data/site.db`.

## Ce qu'il reste à renseigner

- **Coordonnées** : adresse, téléphone, courriel et horaires dans `division.json` (section `contact`).
  Les champs laissés vides ne s'affichent pas.
- **Province** : champ `province` de `division.json` si vous souhaitez l'afficher.
- **Logo officiel** : remplacer `LogoMark` dans `frontend/src/components/KubaPattern.jsx` et `public/favicon.svg`.
- **Publications** : depuis l'espace du personnel (`/admin`), rédigez et modifiez des actualités,
  téléversez photos, vidéos et documents (50 Mo maximum par fichier), gérez les publications et consultez les messages.

## Espace du personnel

La rubrique **Gestion des agents** tient un registre interne rattaché aux grades et aux effectifs du cadre
organique, avec suivi des affectations, statuts, comparaison des postes prévus et export CSV. Les fiches
agents sont accessibles uniquement via les routes protégées de l'administration et ne sont jamais exposées
par l'API publique.

Adresse : `/admin`. Il faut le jeton `ADMIN_TOKEN` du fichier `.env`. Le personnel peut y créer,
modifier ou supprimer des actualités, téléverser des médias et des documents, les modifier ou les retirer,
et lire ou supprimer les messages du formulaire de contact. Les médias publics sont présentés dans
la médiathèque. Sur Vercel, connectez un stockage Blob public au projet pour conserver les médias.
Les anciens fichiers qui ont déjà disparu du système éphémère doivent être téléversés à nouveau.
Sans jeton défini, cet espace reste désactivé.

## Publication sur GitHub

Cette copie de publication ne contient aucun fichier `.env`, jeton administrateur, base SQLite locale, fichier téléversé, dépendance installée ou compilation. Copiez `backend/.env.example` vers `backend/.env` dans votre environnement privé, puis créez votre propre jeton. Ne publiez jamais `.env` ni les données de `backend/data/`.

Les jetons doivent contenir au moins 32 octets aléatoires. Les tentatives d’accès admin et les messages publics sont limités par adresse IP, avec compteurs partagés entre les processus dans la base configurée. Si le site passe par un reverse proxy, configurez `TRUSTED_PROXY_IPS` et faites remplacer `X-Forwarded-For` par ce proxy. Les fichiers téléversés sont plafonnés avant le traitement multipart, et le serveur ajoute des en-têtes de sécurité HTTP.

## Choix de conception

- Aucune donnée personnelle du personnel n'est publiée : le cadre organique est repris sans les noms
  manuscrits du scan.
- Le contenu des bureaux est reformulé à partir du cadre organique ; à faire valider par la hiérarchie
  avant publication.
- Site léger pour les connexions limitées : environ 60 Ko de JavaScript compressé, polices avec repli
  sur les polices du système.
- Le formulaire de contact contient un champ piège contre les robots. Les messages sont stockés dans la
  base ; aucun courriel n'est envoyé automatiquement.
