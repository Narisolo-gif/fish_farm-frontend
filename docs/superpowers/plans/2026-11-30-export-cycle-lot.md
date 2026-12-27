# Export Excel du cycle d'un lot : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** ajouter un bouton qui exporte en `.xlsx` le cycle d'un lot de grossissement, avec une ligne par pesée.

**Architecture :**
- Une fonction pure (`export.logic.ts`) transforme le contrat `SuiviLot` en tableau.
- Un module (`exportExcel.ts`) en fait un classeur avec exceljs.
- Le Dashboard affiche le bouton si `useCan("lots_grossissement", "exporter_cycle")`.
- Le backend n'est pas modifié.

**Tech Stack :** Next.js 16, React 19, TypeScript, vitest (environnement node), exceljs 4.4.0.

**Spec :** `docs/superpowers/specs/2026-11-30-export-cycle-lot-design.md`

## Global Constraints

- Les commandes se lancent dans `J:\M2\fish_farm_project\project\fish_farm-frontend-export` (branche
  `feat/export-cycle-lot`), **jamais** dans `fish_farm-frontend`.
- Aucun fichier du backend n'est modifié. `GrossissementDetailHeader.tsx` n'est pas modifié.
- Le frontend ne recalcule aucune valeur, et `null` donne une cellule vide.
- Le bouton est visible pour l'Administrateur et le Directeur seulement.
- La dépendance est `exceljs`, en version exacte `4.4.0`.
- Les noms, libellés et commentaires sont en français. Les commits sont conventionnels, en français.
- Pas de fusion avant le tournage de la vidéo.

## Review Focus

1. **Lot sans pesée de suivi** (`series` vide) : le fichier contient seulement la ligne J0, sans erreur.
2. **Valeurs `null` au milieu de la série** (ICA non calculable) : la cellule est vide, et non 0 ni `"null"`.
3. **Code de lot contenant des caractères interdits dans un nom de fichier** : le nom reste valide (`/`, `\`, `:` remplacés par `-`).
4. **Double clic pendant la génération** : le bouton est désactivé tant que le fichier se prépare.
5. **Échec de chargement d'exceljs** (réseau) : un message d'erreur s'affiche, et la page ne casse pas.

---

### Task 1 : tableau d'export (logique pure)

**Files :**
- Create: `src/app/features/production/grossissements/export.logic.ts`
- Test: `src/app/features/production/grossissements/export.logic.test.ts`

**Interfaces :**
- Produces :
  - `type CelluleExport = string | number | null` ;
  - `type ColonneExport = { libelle: string; format: "date" | "entier" | "decimal" }` ;
  - `type TableauExport = { identite: [string, CelluleExport][]; colonnes: ColonneExport[]; lignes: CelluleExport[][] }` ;
  - `tableauExportCycle(suivi: SuiviLot, dateExport: string): TableauExport` ;
  - `nomFichierExport(code: string, dateExport: string): string`.
- Les dates restent des chaînes `AAAA-MM-JJ` dans le tableau. La conversion en date Excel se fait en Task 2.

- [ ] **Step 1 : écrire les tests** avec les fixtures `@/test/fixtures/suivi_lot.exemple.json` et `suivi_lot_vide.exemple.json`.
  - L'identité vaut `[["Code","GR-2026-0001"],["Espèce","CARPE"],["Bassin","GROSS-DEST"],["Mise en place","2026-01-01"],["Effectif initial",1000],["Statut","ACTIF"],["Exporté le","2026-11-30"]]`.
  - Les 10 libellés de colonnes, dans l'ordre de la spec, sont `["Date","Jour","Effectif vivant","Poids moyen (g)","GMQ période (g/j)","GMQ cumulé (g/j)","Provende période (kg)","Biomasse (kg)","ICA période","ICA cumulé"]`.
  - Les formats sont `date, entier, entier, decimal ×7`.
  - Avec la fixture pleine, il y a 3 lignes :
    - `lignes[0]` vaut `["2026-01-01",0,1000,20,null,null,null,20,null,null]` ;
    - `lignes[1]` vaut `["2026-01-31",30,980,45,0.83,0.83,50,44.1,2.07,2.07]` ;
    - `lignes[2][0]` vaut `"2026-03-02"`.
  - Avec la fixture vide, il y a 1 ligne, dont la valeur à l'index 3 est 40.
  - Avec une copie de la fixture pleine où `series[1].ic_periode = null`, `lignes[2][8]` vaut `null`.
  - `nomFichierExport("GR-2026-T02","2026-11-30")` vaut `"cycle_GR-2026-T02_2026-11-30.xlsx"`.
  - `nomFichierExport("A/B:C\\D","2026-11-30")` vaut `"cycle_A-B-C-D_2026-11-30.xlsx"`.
- [ ] **Step 2 :** `npx vitest run src/app/features/production/grossissements/export.logic.test.ts`. Attendu : FAIL (module introuvable).
- [ ] **Step 3 : implémenter** `export.logic.ts`, en recopiant les champs sans calcul.
- [ ] **Step 4 :** même commande. Attendu : PASS.
- [ ] **Step 5 :** commit `feat(grossissement): tableau d'export du cycle d'un lot`.

### Task 2 : classeur Excel

**Files :**
- Modify: `package.json`, `package-lock.json` (`npm install --save-exact exceljs@4.4.0`)
- Create: `src/app/features/production/grossissements/exportExcel.ts`
- Test: `src/app/features/production/grossissements/exportExcel.test.ts`

**Interfaces :**
- Consumes : `TableauExport` (Task 1).
- Produces :
  - `classeurCycle(tableau: TableauExport): Promise<ArrayBuffer>` ;
  - `telechargerCycle(suivi: SuiviLot, dateExport: string): Promise<void>`. Cette fonction réservée au navigateur crée un `Blob`, puis un lien temporaire avec `nomFichierExport`, et le clique.
- exceljs est chargé par `await import("exceljs")` à l'intérieur de `classeurCycle`.

- [ ] **Step 1 : écrire le test.** On construit `classeurCycle(tableauExportCycle(plein, "2026-11-30"))`, puis on relit le buffer avec exceljs. Il faut vérifier que :
  - la feuille « Cycle » existe ;
  - A1 vaut `"Code"` et B1 vaut `"GR-2026-0001"` ;
  - la ligne d'en-têtes (ligne 9 : 7 lignes d'identité, 1 ligne vide, puis les en-têtes) a la cellule A9 = `"Date"` en gras ;
  - A10 est une `Date` égale au 2026-01-01 (UTC) avec le format `dd/mm/yyyy` ;
  - E10 (GMQ période de J0) est vide (`value === null`) ;
  - E11 vaut 0.83, avec le type number ;
  - il y a 3 lignes de données (lignes 10 à 12).
- [ ] **Step 2 :** `npx vitest run src/app/features/production/grossissements/exportExcel.test.ts`. Attendu : FAIL.
- [ ] **Step 3 : installer exceljs** et implémenter le module.
  - Les dates `AAAA-MM-JJ` deviennent `new Date(Date.UTC(a, m-1, j))`.
  - Les formats sont `dd/mm/yyyy`, `0` et `0.00`.
  - Les largeurs de colonnes sont d'environ 14.
- [ ] **Step 4 :** même commande. Attendu : PASS.
- [ ] **Step 5 :** commit `feat(grossissement): classeur Excel du cycle (exceljs)`.

### Task 3 : droit et bouton dans le Dashboard

**Files :**
- Modify: `src/lib/permissions.ts` (`lots_grossissement.exporter_cycle: PILOTAGE`)
- Test: `src/lib/permissions.test.ts`
- Modify: `src/app/features/production/grossissements/components/GrossissementDashboard.tsx`

**Interfaces :**
- Consumes : `telechargerCycle` (Task 2) et `useCan` (`@/lib/currentUser`).

- [ ] **Step 1 : ajouter aux cas de `permissions.test.ts`** les droits de `lots_grossissement` / `exporter_cycle` :

  | Rôle | Attendu |
  |---|---|
  | Administrateur | true |
  | Directeur | true |
  | Gestionnaire | false |
  | Employé | false |

- [ ] **Step 2 :** `npx vitest run src/lib/permissions.test.ts`. Attendu : FAIL sur Administrateur et Directeur.
- [ ] **Step 3 :** ajouter `exporter_cycle: PILOTAGE`, avec un commentaire qui précise « interface seulement, aucune route backend ». Relancer : PASS.
- [ ] **Step 4 : ajouter le bouton dans `GrossissementDashboard`.**
  - Le bouton `button button-ghost` « Exporter (Excel) » est affiché si `useCan(...)`. Le hook est appelé avant les `return` anticipés.
  - Il est désactivé pendant la génération et affiche alors « Préparation… ».
  - En cas d'échec, le message est « Impossible de générer le fichier Excel. », dans un `form-error`.
  - La date d'export est la date locale du jour, au format `AAAA-MM-JJ`.
- [ ] **Step 5 :** `npm run typecheck && npm run lint && npm run test && npm run build`. Attendu : tout passe.
- [ ] **Step 6 :** commit `feat(grossissement): bouton d'export Excel du cycle (Administrateur, Directeur)`.

### Vérification finale

- Vérifier dans le navigateur, sur la base `fishfarm_demo`, **après le tournage** :
  - avec `directeur_demo`, le lot GR-2026-C01 (clôturé) affiche le bouton, et le fichier s'ouvre dans Excel ;
  - avec `employe_demo`, le bouton est absent.
- Faire une revue de toute la branche, puis la fusion sur demande de l'utilisateur.
