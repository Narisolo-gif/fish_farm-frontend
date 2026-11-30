# Export Excel du cycle d'un lot de grossissement : conception

Validée le 2026-11-30.

## Intention

Il s'agit d'un bonus demandé par l'exploitant : récupérer dans Excel le cycle complet d'un lot de
grossissement, de la mise en grossissement à la dernière pesée, avec une ligne par pesée.

## Ce qui est fait

- Un bouton **« Exporter (Excel) »** dans l'onglet Dashboard d'un lot de grossissement.
- Le bouton n'est visible que pour l'**Administrateur** et le **Directeur** (décision de l'utilisateur).
  - C'est une restriction d'interface seulement. Les mêmes valeurs restent lisibles par tous les rôles
    sur le Dashboard.
- Le bouton est proposé aussi pour un lot clôturé, pour l'historique.
- Le fichier s'appelle `cycle_<code>_<AAAA-MM-JJ>.xlsx`, la date étant celle de l'export.
- Le fichier a une seule feuille, nommée « Cycle ».

### Bloc d'identité, en haut

| Libellé | Valeur |
|---|---|
| Code | `lot.code` |
| Espèce | `lot.espece` |
| Bassin | `lot.reference_bassin` |
| Mise en place | `lot.date_entree` |
| Effectif initial | `lot.effectif_initial` |
| Statut | `lot.statut` |
| Exporté le | date de l'export |

### Tableau des pesées

Le tableau a une ligne par pesée :
- **J0** : la pesée initiale, construite depuis `point_initial`, avec l'effectif `lot.effectif_initial` ;
- **ensuite** : une ligne par élément de `series`, dans l'ordre du backend.

| Colonne | Source (J0) | Source (pesées) |
|---|---|---|
| Date | `point_initial.date` | `date` |
| Jour | `point_initial.jour_de_cycle` | `jour_de_cycle` |
| Effectif vivant | `lot.effectif_initial` | `effectif_vivant` |
| Poids moyen (g) | `point_initial.poids_moyen` | `poids_moyen` |
| GMQ période (g/j) | vide | `gmq_periode` |
| GMQ cumulé (g/j) | vide | `gmq_cumule` |
| Provende période (kg) | vide | `provende_periode_kg` |
| Biomasse (kg) | `point_initial.biomasse_kg` | `biomasse_kg` |
| ICA période | vide | `ic_periode` |
| ICA cumulé | vide | `ic_cumule` |

**Règles du tableau :**
- Une valeur `null` donne une cellule **vide**, jamais un 0.
- Le frontend ne recalcule rien : Django reste la source de vérité.
- Les dates sont de vraies dates Excel, au format `jj/mm/aaaa`.
- Les nombres sont de vrais nombres Excel, et non du texte.
- Les en-têtes sont en gras.

## Contraintes

- **Backend : zéro changement.** Les données viennent de `GET lots-grossissement/{id}/suivi/`, déjà chargé
  par le Dashboard.
- On ne modifie pas `GrossissementDetailHeader.tsx`, que l'utilisateur a en cours.
- Le travail se fait dans la copie `../fish_farm-frontend-export`, sur la branche `feat/export-cycle-lot`,
  partie de `release/integration-1.0.0`.
- On fusionne seulement après le tournage de la vidéo de soutenance.

## Approches examinées

| Approche | Principe | Décision |
|---|---|---|
| A. Export dans le frontend | Construire le fichier à partir des données du suivi | **Retenue** : backend intact |
| B. Route `.xlsx` dans le backend | Nouvelle route qui renvoie le fichier | Écartée : touche la matrice, `requirements.txt` et l'image Docker |
| C. Route CSV dans le backend | Même route, au format CSV | Écartée : rendu brut, accents et séparateur à régler pour Excel en français |

## Choix laissés au développeur (faits par Claude)

- **Librairie `exceljs@4.4.0`**, version exacte : elle gère la mise en forme.
  - Elle est chargée par `import()` au clic seulement, pour ne pas alourdir la page.
- **Action `exporter_cycle: PILOTAGE`** dans la `MATRICE` du frontend, ressource `lots_grossissement`.
  - Cette action n'a pas d'équivalent dans le backend, puisqu'il n'y a pas de route.

## Hors périmètre

- Les phases de traitement et de stock : le cycle commence à la mise en grossissement.
- La provende cumulée : elle est absente du contrat et il faudrait la calculer.
- Toute modification du backend.
