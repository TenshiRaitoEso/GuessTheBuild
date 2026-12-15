# Artifact Guesser (GitHub Pages)

1. Poussez le dossier `docs/` dans votre dépôt, puis **Settings → Pages → Deploy from a branch → `/docs`**.
2. Classement en ligne (optionnel, gratuit) : créez un projet Supabase, exécutez `supabase_setup.sql` dans le SQL Editor, puis renseignez `SUPABASE_URL` et `SUPABASE_ANON_KEY` dans `config.js`. Sans cela, le jeu tourne en mode local (classement propre au navigateur).

Limites : le jeu s'exécute côté navigateur, donc le serveur ne peut que borner les scores (max 2200 / partie de 10 manches), pas empêcher une triche déterminée. Le mot de passe est haché (SHA-256) avant envoi ; ne réutilisez pas un mot de passe important.
