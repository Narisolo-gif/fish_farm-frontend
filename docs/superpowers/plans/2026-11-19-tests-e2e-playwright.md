# Tests de bout en bout (Playwright) — plan d'implémentation

> **Pour les agents :** sous-skill requis : superpowers:executing-plans (ou superpowers:subagent-driven-development). Les étapes utilisent des cases à cocher (`- [ ]`).

**But :** automatiser les parcours de recette par rôle (docs/RECETTE.md) contre le vrai backend, pour qu'une régression d'écran ou de droit soit détectée sans recette manuelle.

**Architecture :** Playwright pilote le frontend construit (`next build` puis `next start`), branché sur un backend de test réinitialisé et peuplé avant chaque exécution (`seed_grossissement` et les quatre comptes de démonstration). Chaque rôle se connecte une fois par l'écran de connexion ; sa session est réutilisée par ses parcours.

**Pile :** `@playwright/test` (Chromium seul), TypeScript ; backend Django `fish_farm-backend`.

**Spec :** docs/superpowers/specs/2026-11-18-integration-frontend-design.md (partie 4, « Préparation des tests E2E ») ; parcours : docs/RECETTE.md, « À automatiser plus tard » ; droits : docs/INTEGRATION.md, « Accès aux écrans par rôle ».

## Contraintes globales

- Une branche par étape, `feat/e2e-NN-<nom>`, depuis `release/integration-1.0.0` ; validation de l'utilisateur avant chaque merge `--no-ff`.
- Rien de plus que `@playwright/test` comme dépendance (version exacte épinglée, `--save-dev`) ; navigateurs installés par `npx playwright install chromium`.
- Les tests unitaires restent dans Vitest (`src/**/*.test.ts`) ; les tests E2E vivent dans `e2e/` et ne sont pas ramassés par Vitest.
- Sélecteurs : rôles et libellés accessibles (`getByRole`, `getByLabel`, textes français de l'interface) ; un `data-testid` seulement si aucun libellé n'est stable, avec une ligne au suivi.
- Le backend reste l'autorité : un test de droit vérifie à la fois l'interface (action absente) et le refus de l'API quand on force l'appel.
- Jamais contre une base partagée : la base de test est effacée à chaque exécution.
- Le frontend testé est le build de production (`next start`) : pas de compilation à la volée qui fausserait les temps.

## Points d'attention (non couverts par les tests unitaires)

1. **Session expirée en cours de saisie** : jetons retirés pendant un formulaire → invitation à se reconnecter, puis retour sur la page.
2. **Droit refusé par le backend alors que l'action est visible** (écart de matrice) : message 403 affiché, pas d'écran blanc.
3. **Navigation lente** : l'icône de chargement apparaît au clic et disparaît à l'arrivée ; elle ne reste jamais affichée.
4. **Dates autour de minuit à Madagascar** : une saisie à 23 h 30 (UTC+3) s'affiche au bon jour.
5. **Données vides** : listes sans élément (base sans seed) → états vides lisibles, pas d'erreur.

---

### Tâche 0 : outillage Playwright (`feat/e2e-00-outillage`)

**Fichiers :**
- Créer : `playwright.config.ts`, `e2e/README.md`, `e2e/smoke.spec.ts`
- Modifier : `package.json` (scripts `e2e`, `e2e:ui`), `.gitignore` (`/test-results`, `/playwright-report`, `/e2e/.auth`), `vitest.config.ts` (exclure `e2e/`)

- [ ] Installer `@playwright/test` (version exacte), puis `npx playwright install chromium`.
- [ ] `playwright.config.ts` : `testDir: "e2e"`, un seul projet Chromium, `baseURL` = `E2E_BASE_URL` (par défaut `http://localhost:3000`), `webServer` = `npm run build && npm run start` (réutilisé s'il tourne déjà), `trace: "on-first-retry"`, `retries: 1`, `workers: 1` (la base est partagée par les parcours).
- [ ] `e2e/smoke.spec.ts` : `/` redirige vers `/login` et affiche « Bonjour ! ».
- [ ] Vérifier : `npm run e2e` → 1 test passé ; `npx vitest run` → inchangé.
- [ ] Commit.

### Tâche 1 : base de test et sessions par rôle (`feat/e2e-01-sessions`)

**Fichiers :** créer `e2e/global-setup.ts`, `e2e/auth.setup.ts`, `e2e/fixtures.ts`

**Interfaces produites :**
- `e2e/fixtures.ts` : `test` étendu avec `connecteEn(role: "A" | "D" | "G" | "E")`, qui réutilise `e2e/.auth/<role>.json` ; `COMPTES` (identifiants des quatre comptes de démonstration, lus dans l'environnement `E2E_PASSWORD_<ROLE>`).
- Projet `setup` dont dépendent tous les autres.

- [ ] `global-setup.ts` : exécute la commande de réinitialisation du backend, lue dans `E2E_BACKEND_RESET` (vider la base, migrer, `seed_grossissement`, créer les quatre comptes `ACTIF` selon `fish_farm-backend/tests/postman/README_TEST.md`). Échec → arrêt avec le message de la commande.
- [ ] `auth.setup.ts` : connexion par l'écran pour chaque rôle, arrivée sur l'accueil attendu (A, G : « Utilisateurs » ; D, E : liste des Lots), sauvegarde de l'état.
- [ ] Vérifier : `npm run e2e` → 4 connexions et smoke passés.
- [ ] Commit.

### Tâche 2 : connexion, session et accès (`feat/e2e-02-transverse`)

**Fichier :** `e2e/session.spec.ts`, `e2e/acces.spec.ts`

- [ ] **Session :**
  - non connecté sur `/production/lots/<id>` → « Veuillez vous connecter… », puis retour sur la fiche après connexion ;
  - jetons retirés du localStorage puis action → « Votre session a expiré… » ;
  - déconnexion → « Vous êtes déconnecté. » ;
  - `suite=https://exemple.com` → accueil du rôle ;
  - changement de mot de passe → « Votre mot de passe a été modifié… », reconnexion avec le nouveau.
- [ ] **Accès :** pour chaque ligne du tableau « Accès aux écrans par rôle » d'INTEGRATION.md, le rôle voit l'écran ou le message de refus, et le lien de menu correspondant est présent ou absent.
- [ ] **Navigation :** icône « Chargement de la page… » visible après un clic (réseau ralenti par `page.route`), absente à l'arrivée.
- [ ] Vérifier, puis commit.

### Tâche 3 : parcours du Directeur (`feat/e2e-03-directeur`)

**Fichier :** `e2e/directeur.spec.ts` (un `test.describe.serial` : les étapes s'enchaînent sur le même lot).

- [ ] Créer un lot → ouvrir un traitement → saisir une mortalité → clôturer (aperçu, date) → « Mettre en stock maintenant ? » Oui → mise en stock → sortie vers le grossissement (trois étapes) → pesée → clôture du lot → évacuation.
- [ ] À chaque étape : message de succès, nouvelle page attendue, valeurs affichées par le backend (effectifs, poids moyen) présentes.
- [ ] Vérifier, puis commit.

### Tâche 4 : parcours de l'Employé (`feat/e2e-04-employe`)

**Fichier :** `e2e/employe.spec.ts`

- [ ] Sur un lot du seed : saisir une mortalité, une perte, une distribution de provende, une pesée ; chaque saisie apparaît dans son journal.
- [ ] Aucun bouton de décision visible : « Clôturer », « Annuler », « Corriger », « + Nouveau lot », « Modifier », « Supprimer ».
- [ ] Appel direct à `cloturer/` avec son jeton → 403.
- [ ] Vérifier, puis commit.

### Tâche 5 : parcours de la Gestionnaire (`feat/e2e-05-gestionnaire`)

**Fichier :** `e2e/gestionnaire.spec.ts`

- [ ] Créer un compte Employé → mot de passe temporaire affiché une fois → modifier son rôle en Directeur (rôle relu dans la liste) → désactiver → réactiver.
- [ ] Le rôle Administrateur n'est pas proposé ; un compte Administrateur n'a aucune action ; PATCH forcé vers `role_id` Administrateur → refusé par l'API.
- [ ] Production en lecture seule : pas de menu latéral d'actions, aucun bouton d'écriture.
- [ ] Vérifier, puis commit.

### Tâche 6 : parcours de l'Administrateur et points d'attention (`feat/e2e-06-administrateur`)

**Fichiers :** `e2e/administrateur.spec.ts`, `e2e/limites.spec.ts`

- [ ] **Administrateur :** attribuer le rôle Administrateur ; supprimer une mesure environnementale ; actions de pilotage visibles partout.
- [ ] **Points d'attention 1 à 5** ci-dessus, un test chacun :
  - pour l'heure, `page.clock` réglé à 23 h 30 heure de Madagascar ;
  - pour la base vide, un projet séparé sans seed.
- [ ] Vérifier, puis commit.

### Tâche 7 : documentation et clôture (`feat/e2e-07-cloture`)

- [ ] `e2e/README.md` : prérequis (backend de test, variables `E2E_*`), commandes, lecture du rapport et des traces.
- [ ] `README.md` : script `npm run e2e` ; `docs/RECETTE.md` : la section « À automatiser plus tard » renvoie vers les fichiers de test.
- [ ] Suite complète verte deux fois de suite (pas de test instable).
- [ ] Commit.

## Points à confirmer avec l'utilisateur avant la tâche 1

- **Backend de test :** une base dédiée (SQLite de test ou base Postgres séparée), effacée à chaque exécution. Il faut aussi choisir la commande exacte à mettre dans `E2E_BACKEND_RESET`.
- **Intégration continue :** exécution locale seulement pour l'instant, ou ajout d'un pipeline (hors de ce plan).
