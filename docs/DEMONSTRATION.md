# Démonstration à l'exploitant : flux complet

Durée visée : 45 minutes, plus les questions. Un seul fil conducteur : un lot de tilapias suivi de la reproduction jusqu'au grossissement, saisi en direct. Les données simulées (`SIM-`) servent ensuite à montrer ce que le temps ne permet pas de produire en direct : alertes, courbes sur six mois, clôture d'un cycle et historique.

Toutes les dates de la saisie en direct sont **dans le passé** (fin août à mi-novembre 2026). C'est voulu : une pesée doit tomber après la mise en place et au plus aujourd'hui, et les formulaires acceptent les dates antérieures.

## 1. Préparation (la veille ou une heure avant)

### Backend et données

Depuis `fish_farm-backend` :

```powershell
docker compose up -d --build
docker compose exec backend python manage.py migrate
```

Comptes de démonstration (mot de passe `ChangeMe-Local-2026!`) : commande de la section « Prérequis » de `fish_farm-backend/tests/postman/README_TEST.md`. Elle crée `admin_demo`, `directeur_demo`, `gestionnaire_demo`, `employe_demo` sans toucher aux comptes existants.

Données fictives :

```powershell
# Cinq provendes, une par type (dont PRO-TRA-20260115 pour le traitement, PRO-CRO-20260318 pour le grossissement)
docker compose exec backend python manage.py seed_mock_provendes

# Huit lots de grossissement simulés, bassins SIM-<SCÉNARIO>
docker compose exec backend python manage.py seed_grossissement --dry-run
docker compose exec backend python manage.py seed_grossissement
```

Le `--dry-run` affiche les pesées prévues par scénario : noter le poids de la dernière pesée de `SIM-NORMAL` (utile à l'acte 9).

Facultatif, pour avoir en plus un cycle déjà clôturé et évacué dans l'historique (lot P, tilapia, 320 g) : lancer la collection Postman « flux complet » (commande newman dans le même README).

### Frontend

```powershell
npm run dev
```

Ouvrir chaque écran une fois avant la démonstration : en mode dev, la première ouverture d'une page la compile et prend plusieurs secondes.

### Référentiels créés à l'avance (compte `directeur_demo`, menu Bassins)

| Référence | Catégorie | Capacité | Hapas |
|---|---|---|---|
| `DEMO-REP` | Reproduction | 500 | aucun |
| `DEMO-GRO` | Grossissement | 10 000 | (pas de hapa en grossissement) |

`DEMO-TRT` et `DEMO-STK` sont créés en direct à l'acte 2.

### Poste

- Deux fenêtres côte à côte : fenêtre normale connectée en **Directeur**, fenêtre privée connectée en **Employé**. On passe de l'une à l'autre sans se déconnecter.
- Zoom navigateur à 110–125 % si l'écran est projeté.
- Ce document ouvert sur un second écran ou imprimé.

### Répétition

Dérouler les actes 2 à 7 une fois la veille sur une base jetable, avec les mêmes valeurs, puis remettre la base à zéro (section 6). Vérifier surtout l'acte 9, qui dépend des poids générés.

## 2. Données saisies en direct

Un seul lot, du début à la fin. Les chiffres s'enchaînent : chaque effectif est celui de l'étape précédente moins les pertes saisies.

| Étape | Valeur à saisir | Effectif après l'étape |
|---|---|---:|
| Lot de reproduction | `DEMO-REPRO-TIL`, bassin `DEMO-REP`, Tilapia, ajouté le 20/08/2026, 10 mâles, 30 femelles | — |
| Ponte | `DEMO-PONTE-01`, bassin `DEMO-REP`, 25/08/2026, 6 000 œufs | — |
| Éclosion | `DEMO-ECL-01`, depuis `DEMO-PONTE-01`, 28/08/2026, 4 800 œufs éclos, 4 000 alevins | 4 000 |
| Lot | `DEMO-TIL-01`, depuis `DEMO-ECL-01`, créé le 29/08/2026 08:00, parcours « Traitement requis » | 4 000 |
| Ouverture du traitement | 30/08/2026, bassin `DEMO-TRT`, provende `PRO-TRA-20260115`, hapa H1 : 2 000, hapa H2 : 2 000 | 4 000 |
| Mortalité (Employé) | 02/09/2026 07:30, hapa H1, 45 morts, cause « Inconnue » | 3 955 |
| Perte (Employé) | 05/09/2026 17:00, hapa H2, 5 poissons, catégorie au choix, justification « Prédation par des oiseaux » | 3 950 |
| Distribution (Employé) | 02/09/2026 08:00, provende `PRO-TRA-20260115`, 1,5 kg | — |
| Clôture du traitement | 13/09/2026 → survie attendue 3 950 / 4 000 = 98,75 % | 3 950 |
| Mise en stock | 14/09/2026, bassin `DEMO-STK`, finalité Grossissement, H1 : 2 000, H2 : 1 950 | 3 950 |
| Mortalité en stock (Employé) | 01/10/2026 07:30, hapa H1, 20 morts | 3 930 |
| Sortie vers le grossissement | bassin `DEMO-GRO` ; pesée initiale le 15/10/2026 : 393 poissons pour 7 074 g (18,00 g) ; mise en place le 15/10/2026, code proposé, effectif entrant 3 930 | 3 930 |
| Distribution en grossissement (Employé) | 10/11/2026 08:00, provende `PRO-CRO-20260318`, 12 kg | — |
| Pesée J30 (Employé) | 14/11/2026, 393 poissons pour 21 615 g (55,00 g) | 3 930 |

393 est la taille d'échantillon cible : 10 % de 3 930, arrondi au-dessus. L'écran la propose ; si l'effectif diffère (mortalité supplémentaire), garder le nombre proposé et multiplier par 18 g (P0) ou 55 g (J30).

## 3. Déroulé

Rôles : **D** Directeur, **E** Employé, **G** Gestionnaire, **A** Administrateur.

### Acte 1 — Connexion et rôles (3 min, D)

1. Ouvrir `http://localhost:3000`, se connecter en `directeur_demo` : arrivée sur la liste des Lots.
2. Montrer le menu du haut et le menu latéral de la production.
3. Message à faire passer : chaque personne a un compte et un rôle ; l'écran n'affiche que ce que le rôle permet de faire.

### Acte 2 — Bassins et hapas (5 min, D)

1. Bassins → « + Nouveau bassin » : `DEMO-TRT`, catégorie Traitement, capacité 5 000, deux hapas `H1` et `H2` (capacité 2 500 chacun).
2. Même chose pour `DEMO-STK`, catégorie Stocks, capacité 5 000, hapas `H1` et `H2`.
3. Ouvrir la fiche de `DEMO-STK` : onglet Hapas.
4. Montrer les filtres de la liste (catégorie, statut) : on retrouve `DEMO-REP`, `DEMO-GRO` et les bassins `SIM-`.

### Acte 3 — Reproduction, ponte, éclosion, lot (7 min, D)

1. Production → Reproduction : choisir `DEMO-REP`, « + Ajouter un lot de reproduction » avec les valeurs du tableau.
2. « Enregistrer une ponte » : `DEMO-PONTE-01`.
3. Production → Écloserie → « Enregistrer une éclosion » depuis la ponte.
4. Dans la liste des éclosions, « Créer le lot » : le formulaire arrive prérempli. Référence `DEMO-TIL-01`, parcours « Traitement requis ».
5. Fiche du lot : stade « Créé », effectif 4 000. Le stade ne se saisit jamais : il avance avec les opérations.

### Acte 4 — Traitement (10 min, D puis E puis D)

1. **D** : Production → Traitement → « + Ouvrir un traitement ». Choisir `DEMO-TIL-01` : l'effectif entrant (4 000) se remplit seul et n'est pas modifiable. Répartir 2 000 / 2 000 sur les hapas.
   - Montrer le contrôle : mettre 2 000 / 1 900, le message apparaît ; corriger.
2. **E** (fenêtre privée) : ouvrir la fiche du traitement.
   - Onglet mortalité : la mortalité de 45 puis la perte de 5 (le tableau donne les valeurs).
   - Onglet provende : la distribution de 1,5 kg.
   - Onglet environnement : un prélèvement (valeurs proposées par la liste, par exemple pH 7, température 27 °C).
   - Faire remarquer que l'Employé n'a ni « Clôturer », ni « Corriger », ni « Annuler ».
3. **D** : recharger la fiche. Les journaux montrent les saisies de l'Employé.
   - Facultatif : « Corriger » la mortalité (45 → 44, motif « Erreur de comptage ») pour montrer la traçabilité : l'ancienne ligne reste visible, marquée « Annulé ». Dans ce cas, tous les effectifs suivants diminuent de 1 en plus.
4. **D** : « Clôturer », date 13/09/2026. L'aperçu montre 4 000 entrants, 50 morts et pertes, survie 98,75 %. Changer la date pour une date antérieure au 30/08 : « OK » se désactive, avec la raison. Remettre 13/09, « OK ».
5. « Mettre en stock maintenant ? » → **Oui**.

### Acte 5 — Mise en stock (5 min, D puis E)

1. **D** : le formulaire arrive prérempli avec le lot. Référence affichée : 3 950. Date 14/09/2026, bassin `DEMO-STK`, finalité Grossissement.
2. Répartir 2 000 / 1 940 : le champ « Justification de l'écart » apparaît. Corriger en 2 000 / 1 950, le champ disparaît. Valider.
3. Fiche du stock : statut « En stock ».
4. **E** : sur la fiche du stock, mortalité de 20 au 01/10/2026.

### Acte 6 — Sortie vers le grossissement (6 min, D)

1. Fiche du stock → « Sortir vers le grossissement ».
2. Étape 1 : lot prérempli, bassin `DEMO-GRO` ; bilan de la sortie (3 930 poissons, hapas vidés). « Suivant ».
3. Étape 2 : pesée initiale le 15/10/2026, 393 poissons, 7 074 g. Le pourcentage de l'effectif et le poids moyen (18,00 g) sont calculés, pas saisis. « Suivant ».
   - Facultatif : mettre 300 poissons pour montrer le dialogue « Échantillon sous la cible », puis « Revenir au formulaire ».
4. Étape 3 : code proposé (`GR-2026-…`), mise en place le 15/10/2026, effectif entrant 3 930. « Valider ».
5. Arrivée sur la fiche du lot de grossissement ; le stock affiche « Sorti ».

### Acte 7 — Suivi du lot en grossissement (5 min, E puis D)

1. **E** : sur la fiche du lot de grossissement, distribution de 12 kg (`PRO-CRO-20260318`) au 10/11/2026.
2. **E** : « + Nouvelle pesée » le 14/11/2026, 393 poissons, 21 615 g. L'aperçu donne l'effectif vivant, l'échantillon recommandé et le poids moyen (55,00 g). « Enregistrer ».
3. **D** : onglet Dashboard du lot. Cartes poids moyen, GMQ, biomasse estimée, ICA ; prochaine pesée (J60, le 14/12/2026) ; courbes de P0 à P1. Cliquer sur un point de la courbe de poids.
4. Retour au lot d'origine `DEMO-TIL-01` par le lien de la fiche : stade « En grossissement ». Tout le parcours du lot est lisible depuis sa fiche.

### Acte 8 — Pilotage sur six mois avec les données simulées (6 min, D)

Production → Grossissement → Suivi : les lots `SIM-` à côté du lot de démonstration. Ouvrir le Dashboard de quelques lots :

| Lot simulé | Ce qu'il montre |
|---|---|
| `SIM-NORMAL` | cycle complet de 185 jours, courbe de poids régulière, ligne du seuil de vente |
| `SIM-PESEE_EN_RETARD` | alerte « ⚠ » pesée en retard (J90 non faite), badge « En retard » dans la liste |
| `SIM-MORTALITE_ANORMALE` | pic de mortalité d'environ 10 % vers J70, visible sur l'effectif et la biomasse |
| `SIM-CROISSANCE_FAIBLE` | poids environ 40 % sous la courbe normale |
| `SIM-IC_ELEVE` | ICA élevé : 60 % de provende en trop pour la même croissance |
| `SIM-PARAMETRE_HORS_PLAGE` | oxygène en baisse et eau plus chaude sur les 7 derniers jours (onglet environnement) |
| `SIM-DONNEES_MANQUANTES` | une seule pesée, trous dans la provende et les paramètres |
| `SIM-DEUX_LOTS` | carpe et tilapia dans le même bassin, provende saisie par bassin |

Choisir trois ou quatre lots selon l'intérêt de l'exploitant ; inutile de tout montrer.

### Acte 9 — Fin de cycle : clôture, évacuation, historique (5 min, D)

Le seuil de vente est de 300 g pour la carpe et 250 g pour le tilapia (`SEUIL_POIDS_VENTE_G`, backend). `SIM-NORMAL` est une carpe qui finit vers 250 g : sa clôture est refusée tant qu'aucune pesée n'atteint 300 g.

1. Sur `SIM-NORMAL`, « Clôturer le lot » : le bilan s'affiche, la raison du refus est en rouge, « Valider » est désactivé. C'est la règle métier : on ne clôt pas un lot sous le poids de vente.
2. « + Nouvelle pesée » aujourd'hui, avec un poids moyen d'au moins 300 g : prendre le nombre de poissons proposé et un poids total égal à ce nombre × 305 g. Présenter cette pesée comme la pesée de fin de cycle.
3. « Clôturer le lot » : bilan complet (effectifs, poids initial et final, écart au seuil). « Valider ».
4. « Évacuer le bassin ? » → **Oui** : « Évacué le … ».
5. Production → Grossissement → Historique : `SIM-NORMAL` apparaît avec durée du cycle, taux de survie, écart de poids, évacuation. Si la collection Postman a été lancée, le lot P y est aussi.

Ce saut de poids (de 250 à 305 g en quelques jours) n'est pas réaliste ; c'est le seul raccourci de la démonstration. À vérifier pendant la répétition.

### Acte 10 — Droits et comptes (3 min, G puis A)

1. Se connecter en `gestionnaire_demo` : arrivée sur Utilisateurs. Production entièrement en lecture : aucune saisie, aucune décision.
2. Créer un compte Employé : le mot de passe temporaire s'affiche une seule fois. Le rôle Administrateur n'est pas proposé.
3. Facultatif : en `admin_demo`, le rôle Administrateur est proposé.

## 4. Ce qu'il ne faut pas montrer

| Écran | Raison |
|---|---|
| `/dashboard` | maquette aux données fictives, retirée du menu |
| `/production` | page vitrine aux données fixes |
| Commandes | module non développé |

L'effectif d'un lot est aujourd'hui calculé par le frontend, en attendant un champ du backend. Il est juste, mais si la question vient, c'est un point connu (voir INTEGRATION.md).

## 5. En cas d'incident

| Problème | Réaction |
|---|---|
| Page lente à la première ouverture | compilation du mode dev ; ouvrir les écrans avant la démonstration |
| Un formulaire refuse une saisie | lire le message sous le champ : c'est une règle métier, à présenter comme telle |
| Le backend ne répond plus | « Une erreur est survenue… » en tête de formulaire ; `docker compose restart backend` |
| Une étape du fil ne passe pas | passer aux lots `SIM-` (acte 8), qui couvrent toutes les étapes déjà faites |
| Session expirée | reconnexion, retour automatique sur la page en cours |

## 6. Remise à zéro

Pour répéter puis repartir d'une base propre, depuis `fish_farm-backend` :

```powershell
docker compose down -v
docker compose up -d --build
docker compose exec backend python manage.py migrate
```

Puis reprendre la section 1 (comptes, provendes, `seed_grossissement`, bassins `DEMO-REP` et `DEMO-GRO`). `down -v` supprime **toutes** les données de la base locale.

## 7. Questions à poser à l'exploitant

À noter pendant la séance, pour la suite du projet :

- Les étapes et leur ordre correspondent-ils au travail sur le terrain ? Une étape manque-t-elle ?
- Les seuils de vente (300 g carpe, 250 g tilapia) et le calendrier des pesées (J30, J60, puis tous les 15 jours) sont-ils les bons ?
- Qui saisit quoi sur le terrain ? La répartition Directeur / Employé / Gestionnaire convient-elle ?
- Quels indicateurs regarde-t-il en premier ? Lesquels manquent ?
- Saisie sur téléphone au bord des bassins : est-ce un besoin ?
- Le module Commandes et le tableau de bord général : quelles attentes ?
