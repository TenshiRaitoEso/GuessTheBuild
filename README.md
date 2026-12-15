# Artifact Guesser (GitHub Pages, sans hébergement)

1. Mets le dépôt sur GitHub (`.github/` à la racine, `docs/` avec le site).
2. **Settings → Pages → Deploy from a branch → `/docs`**.
3. **Settings → Actions → General → Workflow permissions → Read and write permissions**.

Fonctionnement : une partie = une graine aléatoire. À la fin, le bouton ouvre une issue GitHub pré-remplie (`[score] …`) contenant la graine et les réponses. L'Action `.github/workflows/leaderboard.yml` rejoue la partie avec `docs/core.js`, calcule le score elle-même, l'attribue à l'auteur de l'issue (compte GitHub) et met à jour `docs/leaderboard.json`, lu par la page. Chaque graine n'est acceptée qu'une fois.

Limite : les données du jeu étant publiques, quelqu'un peut écrire un solveur et envoyer un score parfait ; la vérification empêche les faux scores, pas la triche motivée.

## Comptes + classement en ligne (Supabase)
1. Crée un projet gratuit sur supabase.com, ouvre **SQL Editor** et exécute `supabase_setup.sql` (à ré-exécuter si tu avais déjà lancé l'ancienne version).
2. Copie l'URL du projet et la clé `anon public` (Project Settings → API) dans `config.js`.
3. Les joueurs créent un compte (pseudo + mot de passe) ; chaque partie terminée est ajoutée automatiquement à leur **score total** et le classement se met à jour pour tous. Les scores GitHub vérifiés apparaissent avec ✔.

Limites : le mot de passe est haché dans le navigateur puis re-haché (bcrypt) côté base, mais il n'y a pas de limite de tentatives. Le serveur recalcule le score à partir des 10 résultats sans pouvoir vérifier qu'ils sont vrais : un tricheur peut envoyer des parties parfaites. Seul le ✔ GitHub est infalsifiable. La session est mémorisée dans le navigateur (localStorage).
