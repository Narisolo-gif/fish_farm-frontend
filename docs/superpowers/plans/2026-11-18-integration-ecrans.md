# Intégration des écrans — plan d'implémentation

> **Pour les agents :** sous-compétence requise : superpowers:executing-plans (ou superpowers:subagent-driven-development), étape par étape. Les cases (`- [ ]`) servent au suivi.

**But :** brancher chaque écran de production et d'administration sur la vraie API, conforme à la matrice des droits, avec une branche par étape.

**Architecture :** chaque domaine a un service (`src/app/features/production/<domaine>/services/*.ts`) qui seul appelle `apiRequest`, et, si besoin, un module de logique pure (`*.logic.ts`). Services et logique sont testés en premier (Vitest, environnement node). Les composants consomment ces modules et `useCan(ressource, action)`, puis la recette manuelle valide l'écran par rôle.

**Pile :** Next.js 16.3.4 (lire `node_modules/next/dist/docs/` avant toute API Next : `useSearchParams`, `useRouter`, Suspense), React 19.3, TypeScript 6, Vitest 3.2.4.

**Spec :** `docs/superpowers/specs/2026-11-18-integration-frontend-design.md` (partie 3). État de départ : `docs/INTEGRATION.md`. Règles d'API : `../fish_farm-backend/context/GUIDE_INTEGRATION_FRONTEND.md` (cité « guide § n »).

## Contraintes globales

- Une branche par étape, créée depuis `release/integration-1.0.0` à jour : `feat/integration-NN-<nom>`. On ne commence une étape qu'une fois la précédente **validée par l'utilisateur** puis mergée.
- Dans chaque étape, **test unitaire d'abord** (RED, vu échouer), puis le code (GREEN), puis l'interface, puis la recette manuelle. Pas de Playwright (phase suivante).
- Seuls les services appellent `apiRequest` ; aucun composant n'écrit `fetch` ni ne lit `localStorage`.
- Accès aux écrans **conforme à l'accès API** : un écran s'ouvre si et seulement si le droit API de son appel principal est accordé (`can()` sur `MATRICE`), sans règle propre au frontend. Table : section « Accès aux écrans par rôle » de `docs/INTEGRATION.md`. Conséquence : l'espace d'administration (`utilisateurs.list`) n'est jamais accessible à l'Employé.
- Toute action d'écriture est masquée avec `useCan(ressource, action)` ; noms de ressources et d'actions : ceux de `src/lib/permissions.ts`. Le backend reste l'autorité.
- Afficher les valeurs calculées par le backend, ne pas les recalculer (guide § 2). N'envoyer que les champs du formulaire ; jamais `id_user`, `created_at`.
- Erreurs : `ApiError.fieldErrors` sous chaque champ, `generalMessage` en tête ; 403 = `MESSAGE_403`.
- Dates par défaut : `todayIso()` ; nombres : `formatDecimal` ; listes : `listResults`.
- Aucune route `DELETE` de test exposée (`stocks`, `traitement`) ; pas de clôture directe de lot.
- Critères verts à la fin de chaque étape : `npm test`, `npm run typecheck`, `npm run build`, `npm run lint` sans nouvelle erreur (base : 10).
- Langue : interface, commits et docs en français.

## Points d'attention (Review Focus)

1. **Champ d'erreur non affiché** : un 400 sur une clé que le formulaire n'a pas (`date_cloture`, `echantillon_non_conforme`, `date_mise_en_stock` hors formulaire) doit apparaître en message général, jamais disparaître. Test : `messagesHorsChamps` (étape 0).
2. **Réponses d'aperçu dans le désordre** : en saisie rapide, un vieil aperçu ne doit pas écraser le plus récent. Test : `dernierAppelSeul` (étape 0), utilisé aux étapes 4, 7 et 8.
3. **Lot sans traitement** (`SANS_TRAITEMENT`) en mise en stock : la référence d'effectif est la quantité initiale du lot. Test : `referenceEffectif` (étape 5).
4. **Double envoi** sur « OK » / « Valider » (clôture, sortie, pesée) : bouton désactivé pendant l'envoi. Ligne obligatoire de chaque recette concernée.
5. **Utilisateur pas encore chargé** : `useCan` vaut `false`, les boutons d'écriture n'apparaissent qu'après chargement, sans erreur. Ligne des contrôles communs de `RECETTE.md`.

---

## Déroulé commun d'une étape

Chaque tâche ci-dessous suit ces pas ; ils ne sont pas répétés.

1. Branche : `git checkout release/integration-1.0.0 && git checkout -b feat/integration-NN-<nom>`.
2. **RED** : écrire les tests listés, lancer `npx vitest run <fichier>`. Attendu : FAIL parce que la fonction manque ou se comporte autrement (pas une faute de frappe).
3. **GREEN** : écrire les services ou la logique. Relancer : PASS.
4. Brancher l'interface (composants listés), avec `useCan`.
5. Vérifier : `npm test && npm run typecheck && npm run build && npm run lint`. Attendu : tout vert, lint ≤ 10 erreurs ; restaurer `next-env.d.ts` si le build l'a modifié.
6. **Recette manuelle** : backend lancé avec `seed_grossissement`, une section par écran dans `docs/RECETTE.md` (modèle du fichier), dérouler les quatre rôles, cocher.
7. Mettre la ligne de l'écran à « fait » dans `docs/INTEGRATION.md`, ou noter l'écart restant.
8. Commits par pas (`test(...)`, `feat(...)`, `docs(...)`).
9. **Point d'arrêt : validation par l'utilisateur.** L'exécutant s'arrête et présente : tests ajoutés (vus rouges puis verts), résultat des vérifications, recette cochée, écarts restants. Il attend la validation explicite. Si l'utilisateur demande des corrections, elles se font sur la même branche (test d'abord), puis nouveau point d'arrêt.
10. Après validation seulement : merge dans `release/integration-1.0.0` (`--no-ff`), `npm test` sur le résultat, suppression de la branche, puis ouverture de la branche de l'étape suivante.

L'exécution n'est donc **pas continue** : une étape à la fois, chacune validée avant la suivante.

Les tests de service utilisent l'utilitaire de l'étape 0 et vérifient, pour chaque fonction : chemin (fin d'URL), méthode, corps JSON, et que l'erreur remonte en `ApiError` avec ses `fieldErrors`.

---

### Tâche 0 : outillage de test et nettoyage (`feat/integration-00-outillage`)

**Fichiers :**
- Créer : `src/test/apiMock.ts`, `src/lib/dernierAppel.ts`, `src/lib/accueil.ts` et leurs tests.
- Modifier : `src/lib/apiErrors.ts` (+ test), `src/app/login/page.tsx`, `src/components/AppShell.tsx`, `vitest.config.ts` (rien si `src/test/*.ts` n'est pas un test).
- Supprimer : `src/app/features/production/shared/bassins/components/BassinSelector.tsx`, `shared/lot/components/LotSelector.tsx`, `shared/data/localProductionRecords.ts` (aucun import).
- Ajouter ce plan au premier commit.

**Interfaces produites :**
- `type AppelApi = { url: string; method: string; body: unknown }`
- `mockApi(repondre: (appel: AppelApi) => { status?: number; body?: unknown }): { appels: AppelApi[] }` : installe `window`, `localStorage` (avec `access_token`) et `fetch` via `vi.stubGlobal` ; défaut `status` 200. Nettoyage par `vi.unstubAllGlobals()` dans `afterEach` du test appelant.
- `messagesHorsChamps(erreur: ApiError, champsAffiches: readonly string[]): string[]` : `generalMessage` puis les messages des clés non affichées.
- `dernierAppelSeul<A extends unknown[], R>(fn: (...args: A) => Promise<R>): (...args: A) => Promise<R | undefined>` : résout `undefined` pour tout appel dépassé par un appel plus récent.
- `pageAccueil(role: string | null, mustChangePassword: boolean): "/change-password" | "/admin" | "/production"`.

- [ ] **Tests RED**

```ts
// apiErrors.test.ts
it("remonte les erreurs des champs absents du formulaire", () => {
  const e = toApiError(400, { date_cloture: ["Date future."], quantite: "Trop." , detail: "Refus." });
  expect(messagesHorsChamps(e, ["quantite"])).toEqual(["Refus.", "Date future."]);
});
// dernierAppel.test.ts
it("ignore la réponse d'un appel dépassé", async () => {
  // premier appel résolu après le second → undefined ; second → sa valeur
});
// accueil.test.ts
it.each([
  ["Administrateur", false, "/admin"], ["Gestionnaire", false, "/production"],
  ["Directeur", false, "/production"], ["Employé", false, "/production"],
  ["Directeur", true, "/change-password"], [null, false, "/production"],
])("%s → %s", (role, mdp, attendu) => expect(pageAccueil(role, mdp)).toBe(attendu));
// apiMock.test.ts
it("enregistre url, méthode et corps", async () => { /* apiRequest POST → appels[0] */ });
```

- [ ] **GREEN**, puis : `login/page.tsx` redirige avec `pageAccueil(me.role?.libelle ?? null, me.must_change_password)` ; `AppShell` retire les liens `/admin/stock` et `/admin/alerts` (lien « Commandes » laissé, hors périmètre).
- [ ] **Recette** : connexion des quatre comptes, page d'arrivée attendue ; navigation admin sans lien mort.

### Tâche 1 : accès aux écrans par rôle (`feat/integration-01-acces`)

Règles : section « Accès aux écrans par rôle » de `docs/INTEGRATION.md` (source pour cette tâche ; la table de `acces.ts` la reprend telle quelle).

**Fichiers :**
- Créer : `src/lib/acces.ts` (+ `acces.test.ts`), `src/components/AccesProtege.tsx`.
- Modifier : `src/app/admin/layout.tsx`, `src/components/AppShell.tsx`, les pages de création et de modification de la table (`/bassins/new`, `/production/ecloserie/nouveau`, `/production/lots/new`, `/production/lots/[lotId]/modifier`, `/production/traitement/nouveau`, `/production/stock/nouveau`, `/production/grossissement/nouveau`, `/environnement/new`, `/admin/users/new`).

**Interfaces produites :**
- `DROITS_ECRANS: readonly { motif: RegExp; ressource: Ressource; action: string }[]` : une ligne par route de la table, avec le droit API de son appel principal. Aucune autre règle : l'accès d'un écran est exactement son droit API.
- `droitEcran(chemin: string): { ressource: Ressource; action: string } | null` : la première ligne dont le motif correspond (segments dynamiques reconnus par motif, ex. `/production/lots/12/modifier`) ; `null` pour une route sans API (`/admin/orders`, `/provende`) ou inconnue.
- `peutOuvrir(role: string | null | undefined, chemin: string): boolean` = `droitEcran(chemin)` non nul **et** `can(role, ressource, action)`. Refus par défaut (route sans droit, rôle inconnu).
- `AccesProtege({ chemin, children })` : rien tant que `useCurrentUser().loading` ; `MESSAGE_403` dans un `<p role="alert">` si `!peutOuvrir` ; sinon `children`. Aucun appel d'API dans les enfants en cas de refus.

- [ ] **Tests RED (`acces.test.ts`)**

```ts
it.each(["/admin", "/admin/users", "/admin/users/new", "/admin/orders", "/admin/orders/CMD-1"])(
  "l'Employé n'ouvre jamais %s", (chemin) => expect(peutOuvrir("Employé", chemin)).toBe(false));
it("l'accès suit le droit API de l'écran", () => {
  expect(droitEcran("/admin")).toEqual({ ressource: "utilisateurs", action: "list" });
  expect(droitEcran("/production/lots/12/modifier")).toEqual({ ressource: "lots", action: "partial_update" });
  expect(droitEcran("/production/grossissement/nouveau")).toEqual({ ressource: "lots_grossissement", action: "create" });
});
it.each([
  ["Administrateur", true], ["Directeur", true], ["Gestionnaire", false], ["Employé", false],
])("/provende pour %s → %s (provendes.create)", (role, attendu) => {
  expect(peutOuvrir(role, "/provende")).toBe(attendu);
  expect(peutOuvrir(role, "/provende/new")).toBe(attendu);
});
it.each(["/admin/orders", "/admin/orders/CMD-1", "/route-inconnue"])("%s sans API : caché, même pour l'Administrateur", (chemin) => {
  expect(droitEcran(chemin)).toBeNull();
  expect(peutOuvrir("Administrateur", chemin)).toBe(false);
});
it("chaque ligne de DROITS_ECRANS désigne une action de la matrice", () => {
  for (const { ressource, action } of DROITS_ECRANS) expect(MATRICE[ressource]).toHaveProperty(action);
});
it.each([
  ["Administrateur", "/admin", true], ["Directeur", "/admin", true], ["Gestionnaire", "/admin", true],
  ["Directeur", "/admin/users", true], ["Directeur", "/admin/users/new", false],
  ["Gestionnaire", "/admin/users/new", true],
  ["Gestionnaire", "/production/lots/new", false], ["Directeur", "/production/lots/12/modifier", true],
  ["Employé", "/environnement/new", true], ["Gestionnaire", "/environnement/new", false],
  ["Employé", "/production/grossissement/nouveau", false], ["Employé", "/production/lots/12", true],
  ["Gestionnaire", "/bassins/new", false], ["Employé", "/bassins", true],
])("%s sur %s → %s", (role, chemin, attendu) => expect(peutOuvrir(role, chemin)).toBe(attendu));
it("refuse un rôle inconnu ou absent", () => {
  expect(peutOuvrir(null, "/production")).toBe(false);
  expect(peutOuvrir("Stagiaire", "/production")).toBe(false);
});
```

- [ ] Lancer `npx vitest run src/lib/acces.test.ts`. Attendu : FAIL (module absent).
- [ ] **GREEN** : `acces.ts`, puis relancer. Attendu : PASS.
- [ ] Interface :
  - `admin/layout.tsx` enveloppe ses enfants dans `AccesProtege` avec le chemin courant (`usePathname`) ;
  - chaque page de création ou de modification de la table est enveloppée de la même façon ;
  - `AppShell` filtre tous les liens (menus et en-tête) avec `peutOuvrir` : l'Employé ne voit pas l'espace d'administration, « Provenderies » n'apparaît que pour A et D, et « Commandes » est caché pour tous (module backend pas encore développé, décision du 2026-11-18) ;
  - les pages de lecture ne sont pas enveloppées une à une : `AccesProtege` est posé dans `admin/layout.tsx` et `production/layout.tsx`, et sur chaque page hors de ces layouts (`/bassins/...`, `/environnement/new`, `/provende/...`, `/dashboard`) ;
  - lire la doc Next 16 (`node_modules/next/dist/docs/`) sur les layouts client et `usePathname` avant d'écrire.
- [ ] **Recette** (nouvelle section « Accès aux écrans » de `RECETTE.md`) :
  - avec chaque compte, ouvrir à la main chaque route de la table et vérifier le résultat attendu (contenu ou message de refus) ;
  - l'Employé qui tape `/admin` voit le refus, et aucun appel `/api/users/` ne part (onglet Réseau) ;
  - les menus ne montrent que les liens accessibles.

### Tâche 1b : un seul menu, plus d'espace d'administration (`feat/integration-01b-navigation`)

Décision du 2026-11-18 : l'espace `/admin` (accueil maquette, menu latéral redondant, commandes cachées) est supprimé. La gestion des comptes devient `/utilisateurs` et `/utilisateurs/new`, accessible selon la matrice (`utilisateurs.list` / `create`). Un seul menu pour tous les rôles, filtré par `peutOuvrir`. Arrivée après connexion : `/utilisateurs` pour A et G, `/production` pour D et E. Le regroupement des accueils maquettes (`/`, `/dashboard`, `/production`) est reporté.

- [x] Tests mis à jour d'abord (`acces.test.ts`, `accueil.test.ts`), vus rouges, puis verts.
- [x] Pages déplacées, `src/app/admin` supprimé, `AppShell` simplifié, docs mises à jour.

### Tâche 2 : reproduction, pontes, éclosions (`feat/integration-02-reproduction`)

**Fichiers :**
- Créer : `features/production/reproduction/services/reproductionApi.ts`, `features/production/ecloserie/services/ecloserieApi.ts` (+ tests), en extrayant les appels de `ReproductionDashboard.tsx`, `EcloserieDashboard.tsx`, `NewEclosionForm.tsx`.
- Modifier ces trois composants (et `LotReproductionForm`, `PonteForm`).

**Interfaces produites :** `getReproductions()`, `createReproduction(payload)`, `desactiverReproduction(id)`, `getPontes()`, `createPonte(payload)`, `desactiverPonte(id)`, `getEclosions()`, `createEclosion(payload)`. Payloads : reprendre les types existants de `reproduction.types.ts`. Routes : celles déjà appelées par les composants (`/api/v1/reproduction/reproductions/`, `/api/v1/reproduction/pontes/`, `/api/v1/ecloserie/`) ; la désactivation est l'action `desactiver` du viewset (lire `apps/reproduction/views.py` pour la méthode et l'URL exactes).

- [ ] **Tests RED** : un test par fonction (chemin, méthode, corps) ; `createPonte` remonte un 400 en `fieldErrors`.
- [ ] **GREEN**, puis interface : création et désactivation masquées sans `useCan("reproductions"|"pontes"|"eclosions", "create"|"desactiver")`.
- [ ] **Recette** : G et E voient les listes sans bouton d'écriture ; D crée une reproduction, une ponte, une éclosion ; 403 forcé affiché en français.

### Tâche 3 : lots (`feat/integration-03-lots`)

**Fichiers :** modifier `lots/services/lotApi.ts` (+ créer `lotApi.test.ts`), `LotActions.tsx`, `LotDetails.tsx`, `LotForm.tsx`.

**Interfaces :** supprimer `cloturerLot`. Garder `getLots`, `getLot`, `getLotEffectif`, `createLot`, `updateLot`, `deleteLot`.

- [ ] **Tests RED** : `createLot` POST `/api/v1/lots/` avec `{reference, id_eclosion, date_creation, parcours_production, observations}` ; `deleteLot` DELETE ; `getLotEffectif` fait la somme attendue sur deux mouvements (fixture) ; `getAvailableEclosions` exclut les éclosions déjà liées et inactives.
- [ ] **GREEN**, puis interface : retirer le bouton « Clôturer » ; « Modifier », « Supprimer », « Nouveau lot » derrière `useCan("lots", "update"|"destroy"|"create")` ; le stade s'affiche, aucun champ de stade dans `LotForm`.
- [ ] Décision : l'effectif reste calculé par `computeLotEffectif` (le serializer de lot n'expose pas d'effectif et `effectifs/solde/` est par bassin et espèce) ; le noter comme écart dans `INTEGRATION.md`.
- [ ] **Recette** : aucun bouton « Clôturer » ; G et E en lecture seule ; D crée, modifie, supprime un lot `CREEE`.

### Tâche 4 : traitement (`feat/integration-04-traitement`)

**Fichiers :**
- Créer : `traitement/services/traitementApi.ts` (+ test), en extrayant les appels de `TraitementForm.tsx`, `TraitementDetail.tsx`, `production/traitement/page.tsx`.
- Modifier : `ClotureSection.tsx` (réécriture), `TraitementDetail.tsx`, `TraitementForm.tsx`, la page liste.

**Interfaces produites :**
- `getTraitements(params?)`, `getTraitement(id)`, `createTraitement(payload: TraitementPayload)` avec `TraitementPayload = {id_lot, id_bassin, id_used_provende, date_ouverture, effectif_initial, observation, hapas: {id_hapa, effectif_initial}[]}`.
- `type ApercuClotureTraitement = {reference_lot, espece, reference_bassin, date_ouverture, date_cloture, duree_jours, effectif_initial, effectif_final, morts_et_pertes, taux_survie, cloturable: boolean, raison_refus: string | null}`.
- `getApercuCloture(id, dateCloture?: string): Promise<ApercuClotureTraitement>` → `GET /api/v1/traitement/{id}/apercu-cloture/` (`?date_cloture=` si fourni).
- `cloturerTraitement(id, dateCloture?: string)` → `POST .../cloturer/`, corps `{}` ou `{date_cloture}` ; renvoie `{…traitement, message, mise_en_stock_possible}`.

- [ ] **Tests RED** : `getApercuCloture(5)` sans paramètre, puis `getApercuCloture(5, "2026-11-10")` avec `?date_cloture=2026-11-10` ; `cloturerTraitement(5)` corps `{}` ; 400 `{date_cloture: [...]}` en `fieldErrors.date_cloture` ; `createTraitement` envoie exactement le corps `TraitementPayload` (la somme des hapas est validée par le backend, pas par le client).
- [ ] **GREEN**, puis `ClotureSection` : bouton « Clôturer » si `useCan("traitement", "cloturer")` et statut non clôturé → boîte avec date (défaut `todayIso()`), aperçu rechargé via `dernierAppelSeul(getApercuCloture)` à chaque changement de date, champs du guide § 4.2 en lecture seule, « OK » désactivé si `!cloturable` ou pendant l'envoi, `raison_refus` affichée → `cloturerTraitement` → dialogue « Mettre en stock maintenant ? » : **Oui** → `/production/stock/nouveau?lot=<id_lot>`, **Non** → fermeture et rechargement de la fiche. Erreurs hors champs via `messagesHorsChamps(e, ["date_cloture"])`. Ouverture d'un traitement derrière `useCan("traitement", "create")`. Pour un traitement clôturé, l'aperçu en lecture reste visible à tous.
- [ ] **Recette** : remplir la section exemple « traitement, clôture » déjà présente dans `RECETTE.md` (cas limites compris).

### Tâche 5 : mise en stock (`feat/integration-05-stock`)

**Fichiers :**
- Créer : `stocks/stock.logic.ts` (+ test), `stockApi.test.ts`, `sortieStockApi.test.ts`.
- Modifier : `stockApi.ts`, `sortieStockApi.ts`, `StockForm.tsx`, `StockDetails.tsx`, `StockExitHistorySection.tsx`, `production/stock/nouveau/page.tsx`.
- Supprimer : `SortieStockForm.tsx`, `ValidationSortieDialog.tsx`, `StockClotureSection.tsx` ; dans `sortieStockApi.ts`, `createSortie`, `updateSortie`, `getApercuSortie`, `validerSortie` (et les types devenus inutiles).

**Interfaces produites :**
- `referenceEffectif(lot: {parcours_production: string; quantite_initiale: number}, traitement: {effectif_final: number | null} | null): number | null` : effectif final du traitement clôturé, sinon quantité initiale si `SANS_TRAITEMENT`, sinon `null`.
- `justificationRequise(totalEntrant: number, reference: number | null): boolean` (vrai si écart).
- `dateMinimale(traitement: {date_cloture: string | null} | null): string | null`.
- `annulerSortie(id, motif)` reste : `POST /api/v1/effectifs/sorties-stock/{id}/annuler/` `{motif}`.

- [ ] **Tests RED** : `referenceEffectif` pour un lot `SANS_TRAITEMENT` (= quantité initiale) et pour un traitement clôturé (= `effectif_final`) ; `justificationRequise(100, 100)` faux, `(95, 100)` vrai ; `dateMinimale` ; `createStock` envoie exactement `{id_lot, id_bassin, finalite, date_mise_en_stock, justification_ecart, observation, hapas}` ; `annulerSortie` corps `{motif}`.
- [ ] **GREEN**, puis interface : formulaire prérempli par `?lot=` (lire la doc Next 16 sur `useSearchParams` et Suspense), référence affichée, `min` de la date, justification obligatoire en cas d'écart ; aucune modification ni suppression ; fiche stock sans formulaire de sortie ni section de clôture, avec un lien « Sortir vers le grossissement » (`useCan("lots_grossissement", "create")`) vers `/production/grossissement/nouveau?stock=<id>` ; annulation d'une sortie derrière `useCan("sorties_stock", "annuler")`.
- [ ] **Recette** : depuis la clôture d'un traitement « Oui » → formulaire prérempli ; date antérieure à la clôture refusée ; lot sans traitement ; G et E en lecture.

### Tâche 6 : journaux de terrain (`feat/integration-06-journaux`)

**Fichiers :** tests `mortaliteApi.test.ts`, `provendeApi.test.ts` ; modifier `MortalitePerteForm.tsx`, `MortalitePerteJournal.tsx`, `AnnulationDialog.tsx`, `BassinMouvementsSection.tsx`, `ConsommationProvendeForm.tsx`, `ConsommationProvendeJournal.tsx`.

**Interfaces :** inchangées (`createEvenement`, `annulerEvenement`, `corrigerEvenement`, `createConsommation`, `annulerConsommation`, `corrigerConsommation`, `getTotauxJournaliers`, `getJoursManquants`, `getMouvements`). Ajouter `annulerMouvement(id, motif_annulation, date_annulation?)` → `POST /api/v1/effectifs/{id}/annuler/` si `BassinMouvementsSection` propose l'annulation.

- [ ] **Tests RED** : `createEvenement` mortalité (avec `id_cause`, sans `id_categorie`) et perte (avec `id_categorie` et `justification`) ; `annulerEvenement` corps `{motif}` ; `corrigerEvenement` : annulation puis création, et `CorrectionPartielleError` si la création échoue après l'annulation ; mêmes trois cas côté provende ; `annulerMouvement` corps `{motif_annulation}`.
- [ ] **GREEN**, puis interface : saisie derrière `useCan(..., "create")` (A, D, E) ; annulation et correction derrière `"annuler"` (A, D) ; les refus du backend (hapa bloqué, lot clôturé, effectif insuffisant, plus de 3 distributions) s'affichent tels quels.
- [ ] **Recette** : E saisit, ne voit pas « Annuler » ; G en lecture ; saisie sur un hapa bloqué (traitement clôturé, « Non » à la mise en stock) refusée avec message.

### Tâche 7 : sortie vers le grossissement (`feat/integration-07-grossissement-sortie`)

**Fichiers :**
- Créer : `grossissements/services/sortieGrossissementApi.ts`, `grossissements/sortie.logic.ts` (+ tests), `grossissements/components/SortieGrossissementForm.tsx`.
- Modifier : `production/grossissement/nouveau/page.tsx`.

**Interfaces produites :**
- `type SortiePayload = {id_lot_stockage?, id_bassin?, date_pesee_initiale?, pourcentage_echantillon?, nombre_poissons_peses?, poids_total_g?, code?, date_mise_en_place?, effectif_entrant?, justification_ecart?, observation?, confirmer_echantillon_non_conforme?: true}` — **noms exacts à relire dans `apps/grossissement/serializers.py`** (le backend refuse tout champ inconnu) ; corriger ce type si un nom diffère et le noter dans le ledger.
- `apercuSortie(payload: SortiePayload)` → `POST /api/v1/grossissement/lots-grossissement/apercu-sortie/`.
- `creerLotGrossissement(payload: SortiePayload)` → `POST /api/v1/grossissement/lots-grossissement/`.
- `nettoyerPayload(valeurs: Record<string, string>): SortiePayload` : retire les champs vides, convertit les nombres.
- `echantillonNonConforme(e: unknown): { message: string; lignes: unknown[] } | null` : lit `data.echantillon_non_conforme` et `data.lignes_non_conformes` d'une `ApiError` 400.

- [ ] **Tests RED** : `nettoyerPayload` n'envoie pas de clé vide ; `echantillonNonConforme` reconnaît le 400 du guide et renvoie `null` pour un autre 400 ; `creerLotGrossissement` avec confirmation envoie `confirmer_echantillon_non_conforme: true`.
- [ ] **GREEN**, puis le formulaire en trois blocs (guide § 4.7), aperçu à chaque changement via `dernierAppelSeul(apercuSortie)`, `code` prérempli par `code_propose`, « Valider » désactivé pendant l'envoi, dialogue de confirmation pour l'échantillon non conforme, redirection vers la fiche du lot créé. Page entière réservée à `useCan("lots_grossissement", "create")`.
- [ ] **Recette** : D crée un lot depuis un stock `GROSSISSEMENT` ; échantillon trop petit → confirmation → création ; G et E n'ont pas accès au formulaire.

### Tâche 8 : fiche, liste et pesées (`feat/integration-08-grossissement-fiche`)

**Fichiers :**
- Créer : `grossissements/services/peseeApi.ts` (+ test) ; étendre `grossissementApi.ts` (+ test).
- Modifier : `GrossissementDashboard.tsx`, `GrossissementDetail.tsx`, `GrossissementDetailHeader.tsx`, `PeseesSection.tsx` ; créer `ClotureLotGrossissement.tsx`.

**Interfaces produites (`grossissementApi.ts`) :**
- `type FiltresLots = {statut?: "ACTIF" | "CLOTURE"; espece?: string; bassin?: number; date_min?: string; date_max?: string}`
- `getLotsGrossissement(filtres?: FiltresLots)` (clés vides omises), `getLotGrossissement(id)`, `getOrigine(id)`, `modifierLot(id, {observation?, pourcentage_groupe_pesee?})` (PATCH), `getApercuClotureLot(id)`, `cloturerLot(id, observation?)`, `evacuer(id)`.

**`peseeApi.ts` :** `apercuPesee({id_lot_grossissement, date?, nombre_poissons_peses?, poids_total_g?})`, `creerPesee(payload)`, `corrigerPesee(id, payload)` (PATCH, sans `date`), `annulerPesee(id, motif)`, `getPesees(filtres)`.

- [ ] **Tests RED** : `getLotsGrossissement({statut: "ACTIF", bassin: 3})` → `?statut=ACTIF&bassin=3`, `({})` → pas de `?` ; `cloturerLot(4)` corps `{}` ; `evacuer` POST `.../4/evacuer/` ; `corrigerPesee` n'envoie pas `date` ; `annulerPesee` corps `{motif}`.
- [ ] **GREEN**, puis interface : filtres de la liste ; fiche avec `poids_moyen_actuel`, `prochaine_echeance_pesee`, `pesee_en_retard`, origine ; pesée (aperçu, création avec confirmation d'échantillon réutilisant `echantillonNonConforme`) derrière `useCan("pesees", "create")` ; correction et annulation de la dernière pesée derrière `"partial_update"` / `"annuler"` ; « Clôturer le lot » si `seuil.fin_cycle_possible` et `useCan("lots_grossissement", "cloturer")` → aperçu, `raison_refus`, « Valider » → dialogue « Évacuer le bassin ? » ; bouton « Évacuer » sur la fiche tant que `evacuation_requise`.
- [ ] **Recette** : E enregistre une pesée, ne voit ni correction ni clôture ; D corrige, annule, clôture, évacue ; lot clôturé sans action d'écriture.

### Tâche 9 : suivi et historique (`feat/integration-09-grossissement-suivi`)

**Fichiers :**
- Copier `../fish_farm-backend/docs/contrats/suivi_lot.exemple.json` et `suivi_lot_vide.exemple.json` dans `src/test/fixtures/`.
- Étendre `grossissementApi.ts` : `getSuivi(id)`, `getHistoriqueClotures(filtres: Omit<FiltresLots, "statut">)`.
- Créer : `grossissements/suivi.logic.ts` (+ test) pour toute mise en forme des séries du suivi.
- Modifier : `production/grossissement/suivi/page.tsx`, `historique/page.tsx`, `GrossissementHistory.tsx`, `GrossissementHome.tsx`.

- [ ] Avant les tests, lire `../fish_farm-backend/context/CONTEXTE_PHASE4_PAGE_SUIVI.md` et fixer dans `suivi.logic.ts` les fonctions de mise en forme dont la page a besoin (ex. lignes du tableau des pesées) ; aucune ne recalcule un indicateur.
- [ ] **Tests RED** : la mise en forme lit `suivi_lot.exemple.json` sans erreur et produit autant de lignes que de pesées ; le cas vide (`suivi_lot_vide`) produit un état vide ; `getHistoriqueClotures({espece: "TILAPIA"})` → `?espece=TILAPIA`.
- [ ] **GREEN**, puis pages : suivi par `?lot=<id>`, historique avec filtres et lien « détails » vers le suivi en lecture seule.
- [ ] **Recette** : lots `SIM-` du seed, quatre rôles en lecture.

### Tâche 10 : environnement (`feat/integration-10-environnement`)

**Fichiers :** créer `shared/environnement/services/environnementApi.ts` (+ test) depuis `EnvironmentalParametersSection.tsx` ; modifier les composants `shared/environnement/*` et `environnement/new/page.tsx`.

**Interfaces :** `getMesures(filtres)`, `getDernieresMesures()` (`/api/v1/environnement/latest/`), `creerMesure(payload)`, `modifierMesure(id, payload)` (PATCH), `supprimerMesure(id)`.

- [ ] **Tests RED** : chemins et méthodes ; un 401 sans jeton n'est pas un cas service (couvert par `apiClient`), ne pas le retester.
- [ ] **GREEN**, puis interface : saisie `useCan("environnement", "create")` (A, D, E) ; modification et suppression `"update"` / `"destroy"` (A, D — le code, pas le guide).
- [ ] **Recette** : E saisit sans voir modifier/supprimer ; D supprime ; G en lecture.

### Tâche 11 : bassins et hapas (`feat/integration-11-bassins`)

**Fichiers :** créer `shared/bassins/services/bassinApi.ts` (+ test) depuis `bassins/page.tsx`, `bassins/new/page.tsx`, `BassinDetail.tsx` ; modifier ces fichiers.

**Interfaces :** `getBassins(params?)`, `getBassin(id)`, `creerBassin(payload)`, `modifierBassin(id, payload)`, et les équivalents hapas si l'écran les gère (routes : celles déjà appelées).

- [ ] **Tests RED** : chemins, méthodes, corps ; 400 en `fieldErrors`.
- [ ] **GREEN**, puis interface : écriture derrière `useCan("bassins"|"hapas", ...)` (A, D).
- [ ] **Recette** : G et E en lecture ; D crée un bassin.

### Tâche 12 : gestion des provendes (`feat/integration-12-provendes`)

Le backend gère le **catalogue** des provendes (types et provendes) ; il n'a **pas** de stock de provende (aucune quantité, aucune entrée). L'écran `/provende` devient la gestion de ce catalogue ; la notion de « stock » disparaît de l'écran.

**Fichiers :**
- Étendre `shared/provende-ui/services/provendeApi.ts` (+ `provendeApi.test.ts` existant depuis la tâche 6).
- Modifier : `src/app/provende/page.tsx` (liste au lieu de la maquette « Stock de provendes »), `src/app/provende/new/page.tsx` (formulaire). Les deux liens `AppShell` (menu admin et en-tête) gardent le libellé « Provenderies » (décision du 2026-11-18).

**Interfaces produites :**
- `type ProvendePayload = { type_provende: number; reference: string; date_creation: string; remarques: string }` (champs de `ProvendeSerializer` ; `type_provende_libelle` est en lecture seule et n'est jamais envoyé).
- `creerProvende(payload: ProvendePayload)` → `POST /api/v1/provende/` ; `modifierProvende(id, payload: Partial<ProvendePayload>)` → `PATCH /api/v1/provende/{id}/` ; `supprimerProvende(id)` → `DELETE /api/v1/provende/{id}/`. `getProvendes()` et `getTypesProvende()` existent déjà.

- [ ] **Tests RED** : `creerProvende` envoie exactement `{type_provende, reference, date_creation, remarques}` ; un 400 `{reference: ["…existe déjà…"]}` remonte en `fieldErrors.reference` ; `modifierProvende` PATCH sur `/api/v1/provende/7/` ; `supprimerProvende` DELETE.
- [ ] **GREEN**, puis interface : liste (référence, type, date de création, remarques), création, modification et suppression derrière `useCan("provendes", "create"|"partial_update"|"destroy")` ; date par défaut `todayIso()`. L'accès à l'écran est déjà assuré par la tâche 1 (`provendes.create` : A, D). Une suppression refusée par le backend (provende utilisée) affiche son message.
- [ ] **Recette** : D crée, modifie, supprime une provende ; référence en double refusée sous le champ ; G et E ne voient ni le lien ni l'écran (message de refus en tapant l'URL), mais la provende créée apparaît dans le formulaire de distribution de l'Employé.

### Tâche 13 : comptes (`feat/integration-13-comptes`)

**Fichiers :** créer `src/app/utilisateurs/usersApi.ts`, `src/app/utilisateurs/comptes.logic.ts` (+ tests) ; modifier `utilisateurs/page.tsx`, `utilisateurs/new/page.tsx` (l'accès aux routes est déjà assuré par la tâche 1).

**Interfaces produites :**
- `rolesAttribuables(roleCourant: string | null, roles: {id: number; libelle: string}[])` : tous pour l'Administrateur ; sans « Administrateur » pour la Gestionnaire ; aucun pour les autres.
- `peutModifierCompte(roleCourant: string | null, roleCible: string): boolean` : faux si la cible est Administrateur et le courant ne l'est pas ; sinon `can(roleCourant, "utilisateurs", "update")`.
- `usersApi` : `getUtilisateurs()`, `getRoles()`, `creerUtilisateur(payload)`, `modifierUtilisateur(id, payload)`, `desactiverUtilisateur(id)`, `reinitialiserMotDePasse(id)` — routes et méthodes à relire dans le backend au commit `54ffab2` (`apps/` comptes, `urls.py`), noter tout écart dans `INTEGRATION.md`.

- [ ] **Tests RED** : `rolesAttribuables("Gestionnaire", …)` exclut Administrateur ; `("Administrateur", …)` garde tout ; `("Directeur", …)` vide ; `peutModifierCompte("Gestionnaire", "Administrateur")` faux ; `("Administrateur", "Administrateur")` vrai ; `("Directeur", "Employé")` faux ; chemins et méthodes de `usersApi`.
- [ ] **GREEN**, puis interface : le Directeur voit la liste sans bouton ; la Gestionnaire crée et modifie sans pouvoir choisir Administrateur ni modifier un compte Administrateur.
- [ ] **Recette** : remplir la section comptes pour les quatre rôles.

### Tâche 14 : clôture de l'intégration (`feat/integration-14-cloture`)

- [ ] `docs/INTEGRATION.md` : plus aucun écran « partiel » dans le périmètre ; écrans hors périmètre listés (`/admin/orders` caché faute d'API ; `/dashboard`, `/production`, `/admin` restent des maquettes) ; écarts restants (effectif de lot, `src/lib/data.ts`) notés.
- [ ] `docs/RECETTE.md` : une section par écran, cochée.
- [ ] Revue de toute l'intégration (`superpowers:requesting-code-review`), puis préparation de la phase Playwright (nouveau plan).
