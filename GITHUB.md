# Déposer ce projet sur GitHub

1. Ouvrez ce dossier dans VS Code ou un terminal.
2. Créez un dépôt GitHub vide, sans README généré automatiquement.
3. Dans ce dossier, initialisez Git et reliez le dépôt :

```powershell
git init
git add .
git commit -m "Préparer le site de la Division"
git branch -M main
git remote add origin ADRESSE_DU_DEPOT_GITHUB
git push -u origin main
```

Remplacez `ADRESSE_DU_DEPOT_GITHUB` par l’adresse HTTPS ou SSH de votre dépôt.

## Avant publication

- Vérifiez que `.env`, `backend/data/site.db` et `backend/data/uploads/` ne figurent pas parmi les fichiers à envoyer.
- Le jeton administrateur doit rester dans `backend/.env` sur le serveur; ne le publiez pas.
- Les publications et photos de la base locale ne sont pas incluses dans cette copie. Elles restent dans le dossier de travail original.
- Le PDF du cadre organique et le script local `lancer` contenant un jeton ne sont pas inclus.
