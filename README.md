# QuizPulse ⚡

Jeu mobile **PWA multijoueur en temps réel** construit avec **Next.js (App Router, TypeScript, Tailwind CSS)** et **Supabase (PostgreSQL, Realtime, Auth, RPC anti-triche)**.

## Fonctionnalités

- **12 catégories** : Logique & Énigmes, Maths & Calcul, Culture Générale, Géographie, Cinéma & Séries, People & Pop Culture, Histoire, Sciences & Tech, Musique, Sport, Jeux Vidéo & Geek, Langue & Mots.
- **7 mécaniques de questions interactives** :
  1. `mcq` — QCM Express 4 choix
  2. `true_false` — Manche éclair Vrai / Faux
  3. `quick_input` — Saisie rapide avec pavé numérique intégré mobile & tolérance orthographique (accents + Levenshtein)
  4. `slider_estimate` — Estimation par curseur tactile avec précision proportionnelle
  5. `ordering` — Remise en ordre tactile (chronologie, tailles, dates)
  6. `geo_pin` — Carte du monde SVG interactive (calcul de distance Haversine en km)
  7. `visual_logic` — Drapeaux SVG, rébus cinéma/pop émojis, suites logiques et matrices visuelles 3×3
- **Générateur procédural déterministe** (Maths & Logique) pour des questions infinies identiques pour tous les joueurs d'une même manche.
- **4 modes de jeu** :
  1. **Salles privées entre amis** (code à 6 caractères, QR Code, lien partageable, choix des thèmes & mécaniques)
  2. **Matchmaking classé (Duel 1v1 & Arène 6 joueurs)** avec ELO et ligues (Bronze → Légende)
  3. **Battle Royale / Survie** (2 vies, éliminations progressives, couronnes, mode spectateur)
  4. **Défi Quotidien & Solo** (10 questions mondiales identiques chaque jour, grille partageable façon Wordle, streak et leaderboard)
- **Mode Démo Local intégré** : jouable immédiatement sans aucune configuration cloud, avec bascule automatique sur Supabase Realtime dès que les variables d'environnement sont renseignées.

## Démarrage local

```bash
npm install
npm run dev
```

Ouvrez `http://localhost:3000` (idéalement en vue mobile ou directement sur votre téléphone).

## Tests & Régénération du seed SQL

```bash
# Lancer les tests unitaires du moteur de jeu
npx vitest run

# Régénérer supabase/seed/seed.sql depuis la banque TypeScript
node --experimental-strip-types scripts/generate-seed.ts
```

## Déploiement en production (Vercel + Supabase)

Consultez le guide complet pas-à-pas dans [`docs/DEPLOIEMENT_VERCEL_SUPABASE.md`](./docs/DEPLOIEMENT_VERCEL_SUPABASE.md).
