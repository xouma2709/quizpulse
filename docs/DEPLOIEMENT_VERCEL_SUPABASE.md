# Guide de Déploiement — QuizPulse sur Supabase + Vercel (Gratuit)

Ce guide pas-à-pas vous permet de mettre **QuizPulse** en ligne en moins de 10 minutes avec **Supabase** (base de données PostgreSQL + Realtime + Authentification) et **Vercel** (hébergement Next.js + HTTPS automatique pour la PWA mobile).

---

## Étape 1 — Créer votre projet Supabase

1. Rendez-vous sur [supabase.com](https://supabase.com) et connectez-vous avec votre compte GitHub.
2. Cliquez sur **New Project**.
3. Choisissez votre organisation, puis renseignez :
   - **Name** : `quizpulse`
   - **Database Password** : générez un mot de passe fort et gardez-le en lieu sûr.
   - **Region** : `West EU (Paris)` ou `Central EU (Frankfurt)` pour une latence minimale en France.
4. Cliquez sur **Create new project** et patientez ~1 minute pendant l'initialisation.

---

## Étape 2 — Activer l'authentification anonyme (jeu sans friction)

Pour que les joueurs puissent jouer immédiatement sur mobile sans créer de compte (puis lier un email plus tard) :

1. Dans le menu gauche de Supabase, ouvrez **Authentication** → **Providers** (ou **Sign In / Providers**).
2. Faites défiler jusqu'à **Anonymous Sign-Ins**.
3. Activez **Allow anonymous sign-ins** et cliquez sur **Save**.
4. *(Optionnel)* Vérifiez que le provider **Email** est activé si vous souhaitez utiliser la liaison de compte par Magic Link depuis l'écran Profil.

---

## Étape 3 — Déployer le schéma SQL, les RPC anti-triche et la banque de questions

Ouvrez **SQL Editor** dans le menu gauche de Supabase, puis exécutez les **3 scripts SQL** du dépôt **dans cet ordre précis** (bouton **Run** pour chacun) :

1. **Schéma, RLS anti-triche et Realtime** :
   - Copiez-collez tout le contenu de `supabase/migrations/001_initial_schema.sql` → **Run**.
2. **Fonctions RPC autoritaires (scoring des 7 mécaniques, matchmaking, ELO, Battle Royale)** :
   - Copiez-collez tout le contenu de `supabase/migrations/002_rpc_functions.sql` → **Run**.
3. **Les 12 catégories et la banque curatée de questions** :
   - Copiez-collez tout le contenu de `supabase/seed/seed.sql` → **Run**.

### Vérification rapide dans Supabase
- Allez dans **Table Editor** : vous devez voir les tables `categories` (12 lignes), `questions` (80+ lignes), `profiles`, `matches`, `match_players`, `match_rounds`, `round_answers`, `matchmaking_queue`, `daily_challenges`, `daily_attempts`.
- Allez dans **Database** → **Replication** (ou **Publications**) : vérifiez que `matches`, `match_players`, `round_answers` et `matchmaking_queue` sont bien activées dans `supabase_realtime`.

---

## Étape 4 — Récupérer vos clés API Supabase

1. Dans le menu gauche de Supabase, allez dans **Project Settings** (icône engrenage) → **API**.
2. Copiez ces 2 valeurs (vous les collerez dans Vercel à l'étape suivante) :
   - **Project URL** (`https://xxxxx.supabase.co`) → ce sera `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / public key** (clé publique JWT) → ce sera `NEXT_PUBLIC_SUPABASE_ANON_KEY`

> **Sécurité** : la clé `anon` est prévue pour être exposée côté navigateur. Ne mettez **jamais** la clé `service_role` dans Vercel côté client ! Grâce aux politiques RLS de `001_initial_schema.sql`, la table `questions` reste totalement illisible directement par les joueurs.

---

## Étape 5 — Déployer le front-end PWA sur Vercel

1. Rendez-vous sur [vercel.com](https://vercel.com) et connectez-vous avec votre compte GitHub.
2. Cliquez sur **Add New...** → **Project**.
3. Sélectionnez votre dépôt **`xouma2709/quizpulse`** et cliquez sur **Import**.
4. Dans la section **Environment Variables**, ajoutez les 2 variables récupérées à l'étape 4 :

| Name | Value |
| :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://votre-projet.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `votre-cle-anon-publique` |

5. Laissez les paramètres de build par défaut (Framework Preset : **Next.js**) et cliquez sur **Deploy**.
6. Au bout de ~60 secondes, Vercel vous donne votre URL publique HTTPS (ex. `https://quizpulse.vercel.app`).

---

## Étape 6 — Configurer l'URL de redirection Supabase & Installer la PWA sur téléphone

1. Retournez dans Supabase → **Authentication** → **URL Configuration**.
2. Renseignez **Site URL** avec votre URL Vercel (`https://votre-app.vercel.app`) et ajoutez `https://votre-app.vercel.app/**` dans **Redirect URLs**, puis **Save**.
3. Ouvrez votre URL Vercel sur votre smartphone :
   - **Sur iPhone (Safari)** : appuyez sur l'icône **Partager** → **Sur l'écran d'accueil**.
   - **Sur Android (Chrome)** : appuyez sur le menu `⋮` → **Installer l'application**.
4. Dans l'onglet **Profil** de QuizPulse, vérifiez que le bandeau affiche désormais **« Cloud Supabase connecté »** en vert !

---

## Aller plus loin : enrichir la banque de questions

Pour ajouter facilement de nouvelles questions :
1. Ajoutez vos questions dans `src/lib/game-engine/question-bank-core.ts` ou `src/lib/game-engine/question-bank-special.ts`.
2. Régénérez le fichier SQL avec :
   ```bash
   node --experimental-strip-types scripts/generate-seed.ts
   ```
3. Exécutez les nouvelles lignes `INSERT` dans l'éditeur SQL de Supabase, puis `git push` (Vercel redéploie automatiquement !).
