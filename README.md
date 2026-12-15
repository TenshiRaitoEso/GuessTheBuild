# Artifact Guesser (GitHub Pages, sans hébergement)

1. Mets le dépôt sur GitHub (`.github/` à la racine, `docs/` avec le site).
2. **Settings → Pages → Deploy from a branch → `/docs`**.
3. **Settings → Actions → General → Workflow permissions → Read and write permissions**.

Fonctionnement : une partie = une graine aléatoire. À la fin, le bouton ouvre une issue GitHub pré-remplie (`[score] …`) contenant la graine et les réponses. L'Action `.github/workflows/leaderboard.yml` rejoue la partie avec `docs/core.js`, calcule le score elle-même, l'attribue à l'auteur de l'issue (compte GitHub) et met à jour `docs/leaderboard.json`, lu par la page. Chaque graine n'est acceptée qu'une fois.

Limite : les données du jeu étant publiques, quelqu'un peut écrire un solveur et envoyer un score parfait ; la vérification empêche les faux scores, pas la triche motivée.
