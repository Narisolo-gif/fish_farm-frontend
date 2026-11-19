# Recette manuelle du frontend

Une checklist par écran et par rôle, à dérouler sur le frontend branché au backend local. Les règles attendues viennent du [guide d'intégration du backend](../../fish_farm-backend/context/GUIDE_INTEGRATION_FRONTEND.md). L'état des écrans est suivi dans [INTEGRATION.md](INTEGRATION.md).

## Bilan de recette (clôture de l'intégration, 2026-11-19)

Chaque section a été déroulée par l'utilisateur, rôle par rôle, puis validée avant le merge de son étape dans `release/integration-1.0.0`.

| | Section | Étape | Validée le |
|:-:|---|---|---|
| [x] | Accès aux écrans | 1, 1b | 2026-11-18 |
| [x] | Reproduction et pontes | 2 | 2026-11-18 |
| [x] | Écloserie | 2, 2b | 2026-11-18 |
| [x] | Lots | 3 | 2026-11-18 |
| [x] | Traitement, ouverture | 4 | 2026-11-18 |
| [x] | Traitement, clôture | 4 | 2026-11-18 |
| [x] | Mise en stock | 5 | 2026-11-18 |
| [x] | Journaux de terrain | 6 | 2026-11-19 |
| [x] | Sortie vers le grossissement | 7 | 2026-11-19 |
| [x] | Lots de grossissement : suivi, historique, fiche, pesées, clôture | 8 | 2026-11-19 |
| [x] | Historique des clôtures et Dashboard du lot | 9 | 2026-11-19 |
| [x] | Paramètres environnementaux | 10 | 2026-11-19 |
| [x] | Bassins et hapas | 11 | 2026-11-19 |
| [x] | Provenderies | 12 | 2026-11-19 |
| [x] | Connexion et session | 13 | 2026-11-19 |
| [x] | Comptes | 13 | 2026-11-19 |
| [x] | Navigation (lot A) | 14 | 2026-11-19 |
| [x] | Chargement | 14 | 2026-11-19 |
| [x] | Cohérence (lot B) | 14 | 2026-11-19 |
| [x] | Finitions (lot C) | 14 | 2026-11-19 |

## Préparation

1. Backend lancé (voir le README du dépôt `fish_farm-backend`), migrations appliquées.
2. Données de démonstration : `python manage.py seed_grossissement` (lots préfixés `SIM-`).
3. Un compte par rôle, au statut `ACTIF`. La commande exacte est dans `fish_farm-backend/tests/postman/README_TEST.md` (section « comptes ») :
   - `admin_demo` : Administrateur ;
   - `directeur_demo` : Directeur ;
   - `gestionnaire_demo` : Gestionnaire ;
   - `employe_demo` : Employé.
4. Frontend : `npm run dev`, avec `NEXT_PUBLIC_API_URL=http://localhost:8000`.

Rôles : **A** Administrateur, **D** Directeur, **G** Gestionnaire, **E** Employé.

## Contrôles communs (à chaque écran)

- Déconnecté : redirection vers `/login`.
- Jeton d'accès expiré : la page se recharge sans déconnexion. Pour le tester, remplacer `access_token` par une valeur fausse dans les DevTools.
- Refresh invalide : retour à `/login`.
- 403 renvoyé par le backend : message « Vous n'avez pas les droits nécessaires pour cette action. », sans page blanche.
- 400 : chaque message s'affiche sous son champ ; un message général s'affiche en tête.

## Modèle de checklist

Copier ce bloc pour chaque écran.

### <Écran> (`<route>`, guide § <n>)

| Rôle | Visible | Masqué | Parcours nominal | Refus attendus |
|---|---|---|---|---|
| A | | | | |
| D | | | | |
| G | | | | |
| E | | | | |

Cas limites : …

## Accès aux écrans (voir INTEGRATION.md, « Accès aux écrans par rôle »)

Avec chaque compte, taper l'URL à la main. ✓ = l'écran s'affiche ; ✗ = message « Vous n'avez pas les droits nécessaires pour cette action. ».

| Route | A | D | G | E |
|---|:-:|:-:|:-:|:-:|
| `/utilisateurs` | ✓ | ✓ | ✓ | ✗ |
| `/utilisateurs/new` | ✓ | ✗ | ✓ | ✗ |
| `/admin`, `/admin/users` (routes supprimées) | ✗ | ✗ | ✗ | ✗ |
| `/provende`, `/provende/new` | ✓ | ✓ | ✗ | ✗ |
| `/bassins` | ✓ | ✓ | ✓ | ✓ |
| `/bassins/new` | ✓ | ✓ | ✗ | ✗ |
| `/environnement/new` | ✓ | ✓ | ✗ | ✓ |
| `/production/lots`, une fiche de lot | ✓ | ✓ | ✓ | ✓ |
| `/production/lots/new`, `/production/lots/<id>/modifier` | ✓ | ✓ | ✗ | ✗ |
| `/production/traitement/nouveau`, `/production/stock/nouveau`, `/production/grossissement/nouveau`, `/production/ecloserie/nouveau` | ✓ | ✓ | ✗ | ✗ |
| `/production/grossissement/suivi`, `/production/grossissement/historique` | ✓ | ✓ | ✓ | ✓ |
| `/change-password` | ✓ | ✓ | ✓ | ✓ |

Contrôles :
- Employé sur `/utilisateurs` : refus, et aucun appel `/api/users/` dans l'onglet Réseau des DevTools.
- Un seul menu pour tous : « Utilisateurs » visible pour A, D, G seulement ; « Provenderies » pour A, D seulement ; aucun lien « Administration » ni « Commandes ».
- Arrivée après connexion : A et G sur `/utilisateurs`, D et E sur `/production`.
- Déconnecté (jetons supprimés dans les DevTools) : toute route renvoie vers `/login`.
- Pendant le chargement de l'utilisateur, ni contenu ni message de refus ne clignote.

## Reproduction et pontes (`/production/reproduction`, guide § 3)

| Rôle | Visible | Masqué | Parcours nominal | Refus attendus |
|---|---|---|---|---|
| A | « + Ajouter un lot de reproduction », « Enregistrer une ponte » | — | Comme D | — |
| D | les deux boutons | — | Choisir un bassin → ajouter un lot de reproduction → il apparaît dans l'historique ; enregistrer une ponte → elle apparaît dans l'historique des pontes | 400 : message sous le champ (ex. référence en double) |
| G | listes, historiques | les deux boutons et leurs messages d'aide | Lecture seule | — |
| E | listes, historiques | les deux boutons et leurs messages d'aide | Lecture seule | — |

Cas limites :
- bassin sans reproduction active : « Enregistrer une ponte » désactivé (D) ;
- aucun bassin libre : « + Ajouter un lot de reproduction » désactivé, avec le message d'aide (D).

## Écloserie (`/production/ecloserie`, `/production/ecloserie/nouveau`, guide § 3)

| Rôle | Visible | Masqué | Parcours nominal | Refus attendus |
|---|---|---|---|---|
| A | « Enregistrer une éclosion », « Créer le lot » | « Configurer bassin / hapa » (retiré pour tous) | Comme D | — |
| D | les deux actions | « Configurer bassin / hapa » (retiré pour tous) | Enregistrer une éclosion depuis une ponte → retour à la liste ; « Créer le lot » ouvre le formulaire de lot prérempli | 400 ou 403 : message en français |
| G | liste des éclosions, lien vers un lot existant | les deux actions (la colonne « Lot » affiche « — » si aucun lot) | Lecture seule | `/production/ecloserie/nouveau` tapé à la main : refus |
| E | liste des éclosions, lien vers un lot existant | les deux actions | Lecture seule | `/production/ecloserie/nouveau` tapé à la main : refus |

Cas limites :
- éclosion datée de moins de 3 jours après la ponte : doit être refusée (400 sous « Date d'éclosion »). **Aujourd'hui acceptée** : règle à corriger dans le backend (voir INTEGRATION.md, « Règles à corriger dans le backend »).

## Lots (`/production/lots`, `/new`, `/[lotId]`, `/[lotId]/modifier`, guide § 4.1)

| Rôle | Visible | Masqué | Parcours nominal | Refus attendus |
|---|---|---|---|---|
| A | « + Nouveau lot » ; sur la fiche : « Modifier », « Supprimer » (lot `CREEE`) | « Clôturer » (n'existe plus) | Comme D | — |
| D | idem A | « Clôturer » | Créer un lot depuis une éclosion → fiche au stade « Créé » ; modifier la référence ou les observations ; supprimer un lot `CREEE` → retour à la liste | 400 : message sous le champ (ex. référence en double) |
| G | liste, fiche, étapes du cycle, effectif | « + Nouveau lot », « Modifier », « Supprimer », « Clôturer » | Lecture seule | `/production/lots/new` et `/production/lots/<id>/modifier` tapés à la main : refus |
| E | idem G | idem G | Lecture seule | idem G |

Cas limites :
- lot au stade « En traitement » ou plus loin : « Supprimer » n'apparaît pas (D) ;
- lot clôturé : ni « Modifier » ni « Supprimer » (D) ;
- le stade ne se saisit nulle part : il s'affiche seulement (fiche, liste, formulaire de modification en lecture seule).

## Traitement, ouverture (`/production/traitement`, `/production/traitement/nouveau`, guide § 4.2)

| Rôle | Visible | Masqué | Parcours nominal | Refus attendus |
|---|---|---|---|---|
| A | « + Ouvrir un traitement » | — | Comme D | — |
| D | « + Ouvrir un traitement » | — | Choisir un lot créé (à traiter) : l'effectif entrant se remplit avec sa quantité initiale, non modifiable ; choisir un bassin de traitement actif, une provende de traitement ; répartir l'effectif sur les hapas → le traitement apparaît « En cours » dans la liste | somme des hapas ≠ effectif entrant : message ; 400 : message |
| G | liste, fiches | « + Ouvrir un traitement » | Lecture seule | `/production/traitement/nouveau` tapé à la main : refus |
| E | liste, fiches | « + Ouvrir un traitement » | Lecture seule | idem G |

Cas limites :
- un lot déjà en traitement, ou « sans traitement », n'est pas proposé ;
- onglet mortalité de la fiche : le journal liste les mortalités et pertes du lot **dans le bassin de la fiche** (`?bassin=<id>&lot=<id_lot>`), y compris celles saisies dans un hapa partagé ou sans hapa ; plus de filtre par hapa ni par date. Même règle sur la fiche de mise en stock (les morts du traitement n'y apparaissent pas) et sur la fiche de grossissement (lot d'origine dans le bassin de grossissement).

## Traitement, clôture (`/production/traitement/[id]`, onglet clôture, guide § 4.2)

| Rôle | Visible | Masqué | Parcours nominal | Refus attendus |
|---|---|---|---|---|
| A | récapitulatif, « Clôturer » | — | Comme D | — |
| D | récapitulatif, « Clôturer » | — | « Clôturer » → date (aujourd'hui par défaut) → aperçu en lecture seule (effectifs, morts et pertes, taux de survie), rechargé à chaque changement de date → « OK » → message de clôture → « Mettre en stock maintenant ? » : « Oui » ouvre `/production/stock/nouveau?lot=<id>` (préremplissage livré à l'étape mise en stock) ; « Non » ferme et la fiche passe à « Clôturé » | — |
| G | aperçu en lecture | « Clôturer » | Lecture seule | `POST cloturer/` → 403 si appelé |
| E | aperçu en lecture, saisie de mortalité tant que le traitement est en cours | « Clôturer » | Lecture et saisie | `POST cloturer/` → 403 si appelé |

Cas limites :
- date de clôture future, ou antérieure à l'ouverture : `cloturable` est faux, `raison_refus` s'affiche et « OK » est désactivé ;
- date antérieure à un mouvement des hapas : même comportement ;
- « Non » au dialogue de mise en stock : le lot reste `EN_TRAITEMENT` et toute mortalité ou perte sur ses hapas est refusée ;
- traitement déjà clôturé : l'aperçu montre la vraie date de clôture et le bouton n'apparaît plus ;
- « OK » cliqué deux fois rapidement : une seule clôture (bouton désactivé pendant l'envoi) ;
- changer la date plusieurs fois très vite : l'aperçu affiché correspond à la dernière date choisie.

## Mise en stock (`/production/stock`, `/nouveau`, `/[lotStockageId]`, guide § 4.3)

| Rôle | Visible | Masqué | Parcours nominal | Refus attendus |
|---|---|---|---|---|
| A | « + Mettre en stock », « Sortir vers le grossissement », annulation d'une sortie | — | Comme D | — |
| D | idem A | onglet « Clôturer » (supprimé), modification, suppression | Clôture d'un traitement → « Oui » → formulaire prérempli avec le lot ; référence affichée (effectif final du traitement) ; date proposée : aujourd'hui, au plus tôt la date de clôture ; répartir l'effectif sur les hapas du bassin de stock → retour à la liste ; la fiche affiche « En stock » | 400 : message sous le champ (date, hapas, justification) |
| G | liste, fiches, historique des sorties | « + Mettre en stock », « Sortir vers le grossissement », annulation | Lecture seule | `/production/stock/nouveau` tapé à la main : refus |
| E | liste, fiches, saisie de mortalité et de provende tant que le lot est en stock | idem G | Lecture et saisie | idem G |

Cas limites :
- lot sans traitement (parcours « sans traitement ») : référence = quantité initiale du lot ;
- total des hapas différent de la référence : le champ « Justification de l'écart » apparaît et devient obligatoire ;
- total supérieur à la référence : message sous les hapas, « Mettre en stock » désactivé ;
- date antérieure à la clôture du traitement : bloquée par le champ ; si forcée, 400 sous « Date de mise en stock » ;
- bassin de stock sans hapa actif : message, « Mettre en stock » désactivé ;
- `?lot=` d'un lot déjà en stock ou dont le traitement n'est pas clôturé : message « Ce lot ne peut pas être mis en stock » ;
- lot sorti vers le grossissement : la fiche affiche « Sorti », les journaux passent en lecture seule ;
- « Sortir vers le grossissement » mène à `/production/grossissement/nouveau?stock=<id>` : le préremplissage arrive à l'étape grossissement (sortie).

## Journaux de terrain (onglets mortalité et provende des fiches, guide § 4.5, § 4.6)

À dérouler sur une fiche traitement en cours, puis sur une fiche stock.

| Rôle | Visible | Masqué | Parcours nominal | Refus attendus |
|---|---|---|---|---|
| A | « + Mortalité / perte », « + Consommation », « Corriger », « Annuler » | — | Comme D | — |
| D | idem A | — | Saisir une mortalité (cause), une perte (catégorie et justification), une distribution → ligne ajoutée, totaux à jour ; « Corriger » → motif + nouvelle saisie → ancienne ligne « Annulé », nouvelle ligne valide ; « Annuler » → motif → ligne « Annulé » | 400 affiché tel quel : effectif insuffisant, plus de 3 distributions dans la journée, date future |
| G | journaux, totaux | saisie, « Corriger », « Annuler » | Lecture seule | — |
| E | « + Mortalité / perte », « + Consommation » | « Corriger », « Annuler » | Saisir une mortalité et une distribution | idem D |

Cas limites :
- traitement clôturé avec « Non » à la mise en stock (hapas bloqués) : saisie refusée par le backend, message affiché sous le formulaire ;
- lot clôturé : journal en lecture seule (pas de bouton) ou refus du backend ;
- correction dont la nouvelle saisie échoue : message « l'événement d'origine a été annulé, mais la nouvelle saisie a échoué… » ;
- utilisateur pas encore chargé : aucun bouton d'écriture, puis apparition sans erreur ;
- double clic sur « Enregistrer » ou « Confirmer » : bouton désactivé pendant l'envoi.

## Sortie vers le grossissement (`/production/grossissement/nouveau`, guide § 4.7)

| Rôle | Visible | Masqué | Parcours nominal | Refus attendus |
|---|---|---|---|---|
| A | formulaire, « Sortir un lot du stock » (accueil grossissement), « Sortir vers le grossissement » (fiche stock) | — | Comme D | — |
| D | idem A | — | Fiche d'un stock à finalité grossissement → « Sortir vers le grossissement » → **étape 1** : lot prérempli, choisir le bassin → bilan de la sortie (effectif sortant, hapas vidés) → « Suivant » ; **étape 2** : date, poissons pesés, poids total → pourcentage de l'effectif et poids moyen calculés (pas de champ pourcentage) → « Suivant » ; **étape 3** : code proposé, date de mise en place, effectif entrant, bilan complet → « Valider » → fiche du lot créé ; la fiche stock affiche « Sorti » | 400 sous le champ (date future, code déjà utilisé, bassin non actif, justification manquante) |
| G | — | formulaire, liens de sortie | — | `/production/grossissement/nouveau` tapé à la main : refus |
| E | — | idem G | — | idem G |

Cas limites :
- « Suivant » désactivé tant que l'étape est incomplète ou que le backend signale une erreur sur ses champs ; « Précédent » garde les valeurs ;
- référence de lot ou de bassin longue : tronquée avec « … » dans la liste, complète au survol ; aucun champ ne déborde (aussi sur mobile) ;
- refus du backend à la validation sur un champ d'une étape précédente : retour à cette étape, message sous le champ ;
- poissons pesés sous la cible → « Valider » → dialogue « Échantillon sous la cible » → « Confirmer et créer le lot » crée le lot ; « Revenir au formulaire » ne crée rien ;
- effectif entrant modifié (différent de l'effectif sortant) : « Justification de l'écart » apparaît et devient obligatoire ;
- date de pesée postérieure à la mise en place : bloquée par le champ, sinon 400 sous « Date de la pesée » ;
- `?stock=` d'un stock à finalité vente ou d'un lot déjà sorti : message « Ce stock ne peut pas sortir » ;
- saisie rapide : l'aperçu affiché correspond toujours aux dernières valeurs ;
- double clic sur « Valider » : bouton désactivé pendant l'envoi ;
- annulation de la sortie depuis la fiche stock (A, D) : le lot revient en stock, refusée si le lot de grossissement a une pesée.

## Lots de grossissement : suivi, historique, fiche, pesées, clôture (`/production/grossissement/suivi`, `/historique`, `/[grossissementId]`, guide § 4.7)

| Rôle | Visible | Masqué | Parcours nominal | Refus attendus |
|---|---|---|---|---|
| A | « + Sortir un lot du stock », « + Nouvelle pesée », « Corriger » et « Annuler » sur la dernière pesée, « Clôturer le lot », « Évacuer le bassin » | — | Comme D | — |
| D | idem A | — | Suivi : lots en cours seulement (poids moyen actuel, prochaine pesée) ; historique : lots clôturés seulement (clôture, effectif et poids finaux, évacuation) ; filtres espèce et période de mise en place, même apparence que la recherche ; pas de filtre de statut. Fiche : poids moyen actuel (avec date de pesée), prochaine pesée (badge « En retard »), lien vers le lot d'origine. Pesée : date, poissons pesés, poids total → aperçu (effectif vivant, pourcentage de l'effectif, échantillon recommandé, poids moyen) → « Enregistrer » → ligne ajoutée, poids actuel à jour. Corriger puis annuler la dernière pesée. « Clôturer le lot » → bilan (effectifs, poids initial et final, seuil de vente, écart) → « Valider » → message → « Évacuer le bassin ? » Oui → « Évacué le … » | 400 sous le champ (date antérieure à la dernière pesée, date future, poissons pesés > effectif vivant) |
| G | liste, fiche, pesées | toutes les actions d'écriture | Lecture seule | — |
| E | « + Nouvelle pesée » | « Corriger », « Annuler », « Clôturer le lot », « Évacuer le bassin », « + Sortir un lot du stock » | Enregistrer une pesée | idem D |

Cas limites :
- un lot clôturé disparaît du suivi et apparaît dans l'historique ;
- barre de filtres : recherche de largeur fixe, champs date à la même hauteur que la recherche ; sur mobile, tout passe en colonne sans débordement ;
- poissons pesés sous la cible → « Enregistrer » → « Échantillon sous la taille recommandée » → « Confirmer la pesée » ;
- « Clôturer le lot » sans pesée, ou dernière pesée sous le seuil de vente : bilan affiché, `raison_refus` en rouge, « Valider » désactivé ;
- clôture puis « Non » à l'évacuation : badge « Évacuation à faire » et bouton « Évacuer le bassin » sur la fiche ;
- lot clôturé : pesées, mortalités et provende en lecture seule, plus de « Clôturer le lot » ;
- correction : date figée, seuls le nombre, le poids et l'observation changent ;
- double clic sur « Enregistrer », « Valider », « Oui, évacuer » : bouton désactivé pendant l'envoi.

## Historique des clôtures et Dashboard du lot (`/production/grossissement/historique`, onglet Dashboard de la fiche, guide § 4.7)

Lecture pour les quatre rôles (A, D, G, E) ; aucune action d'écriture sur ces vues. Données : lots `SIM-` de `seed_grossissement`.

| Contrôle | Attendu |
|---|---|
| Historique | lots clôturés seulement, du plus récent au plus ancien ; colonnes durée du cycle (j), taux de survie (%), écart de poids (%), effectif et poids initial → final, évacuation ; filtres espèce et période **de clôture** |
| Dashboard, lot avec pesées | quatre cartes (poids moyen, GMQ cumulé, biomasse « estimée », ICA cumulé) ; jour de cycle, effectif vivant, prochaine pesée (retard), seuil de vente et « Fin de cycle possible » ; quatre courbes en grille 2 × 2 (poids avec ligne de seuil, biomasse, GMQ et ICA en barres de période + ligne cumulée) ; sous chaque point, l'étape (P0 = mise en place, P1, P2… = pesées) et le jour de cycle, sans chevauchement ; légende sous chaque courbe (séries, seuil de vente) ; infobulle au survol d'un point : date, jour, valeur, nature |
| Dashboard, lot sans pesée | cartes à « — », courbes réduites au point initial, message « Aucune pesée enregistrée. Première pesée prévue le … » |
| Dashboard, lot clôturé | bandeau « Cycle clôturé », pas de prochaine pesée ni d'alerte ; rappel d'évacuation si le bassin n'est pas évacué |
| Clic sur un point ou une barre | fenêtre carrée (liseré bleu en haut) : série, étape, date, jour de cycle, valeur avec unité, nature ; un second clic sur le même point, la croix, Échap ou un clic ailleurs la ferme ; au clavier : Tab jusqu'au point puis Entrée ; près d'un bord, la fenêtre reste dans la courbe (alignée à gauche, à droite ou sous le point) |
| Après une pesée, une correction, une annulation, une clôture | le Dashboard se recharge |
| Alertes | « ⚠ » (attention, en rouge) pour une pesée en retard, « ℹ » (info) pour le poids de vente atteint |
| Erreur réseau | message et bouton « Réessayer » |
| Largeurs | deux courbes par ligne (grille 2 × 2), une par ligne sous 900 px de large |

## Paramètres environnementaux (menu « Paramètres environnementaux » `/environnement`, onglets des fiches traitement, stock, grossissement ; guide § 3 et § 6.3)

| Rôle | Historique global (`/environnement`) | Fiche d'un lot (bassin du lot seulement) | Refus attendus |
|---|---|---|---|
| A | lecture, filtres bassin et date, « Modifier », « Supprimer » | lecture, « + Nouveau prélèvement », « Modifier », « Supprimer » | 400 affiché (bassin inactif, valeur hors bornes) |
| D | idem A | idem A | idem A |
| G | lecture, filtres | lecture seule | `/environnement/new` tapé à la main : refus |
| E | lecture, filtres | lecture, « + Nouveau prélèvement » | idem A |

Parcours : sur une fiche traitement, la section ne liste que le bassin du traitement, sans filtre de bassin ; saisir un prélèvement (bassin imposé) → il apparaît aussi dans `/environnement` avec le filtre de ce bassin. Pas de saisie sur la page globale.

Cas limites :
- heure saisie 08:30 → enregistrée `…T08:30:00+03:00`, réaffichée 08:30 dans le tableau et dans le formulaire de modification, quel que soit le fuseau du navigateur ;
- modification d'une mesure dont le pH (ou un autre taux) n'est pas dans la liste des choix : la valeur enregistrée apparaît cochée ;
- « Annuler » dans la boîte de suppression : rien n'est supprimé ;
- double clic sur « Enregistrer » ou « Supprimer » : bouton désactivé pendant l'envoi.

## Bassins et hapas (`/bassins`, `/bassins/new`, `/bassins/[id]`, guide § 3)

| Rôle | Visible | Masqué | Parcours nominal | Refus attendus |
|---|---|---|---|---|
| A | « + Nouveau bassin », « Modifier », « Désactiver / Réactiver le bassin », ajout et (dés)activation des hapas | — | Comme D | — |
| D | idem A | — | Créer un bassin Stocks avec deux hapas → fiche du bassin ; onglet Hapas : ajouter un hapa, en désactiver un ; « Modifier » la capacité ; « Désactiver le bassin » → confirmation → bassin et hapas inactifs | 400 sous le champ : référence déjà utilisée, nom de hapa en double dans le bassin |
| G | liste (filtres catégorie, statut), fiches, onglets | toutes les actions d'écriture | Lecture seule | `/bassins/new` tapé à la main : refus |
| E | idem G | idem G | Lecture seule | idem G |

Cas limites :
- catégorie Écloserie ou Grossissement : pas de section hapas dans le formulaire, pas d'onglet Hapas sur la fiche ;
- capacité d'un hapa laissée vide : hapa créé sans capacité ;
- bassin inactif : pas d'ajout de hapa, pas de réactivation de hapa avant d'avoir réactivé le bassin ; journal de mortalité en lecture seule ;
- double clic sur « Enregistrer le bassin » : bouton désactivé pendant l'envoi.

## Provenderies : catalogue des provendes (`/provende`, `/provende/new`)

| Rôle | Visible | Masqué | Parcours nominal | Refus attendus |
|---|---|---|---|---|
| A | lien « Provenderies », « + Nouvelle provende », « Modifier », « Supprimer » | — | Comme D | — |
| D | idem A | — | Créer une provende (type, référence, date du jour par défaut, remarques) → elle apparaît dans la liste et dans le formulaire de distribution ; la modifier ; supprimer une provende jamais utilisée | référence en double : message sous « Référence » ; suppression d'une provende utilisée : message du backend en tête |
| G | — | lien, écran | — | `/provende` tapé à la main : refus |
| E | — | lien, écran | Voit la provende créée dans le formulaire de distribution d'une fiche | idem G |

Cas limites :
- plus de chiffres de stock (quantités, entrées, sorties) : le backend n'en tient pas ;
- filtre par type et recherche (référence, remarques) ;
- date de création dans le futur : bloquée par le champ.

## Connexion et session (`/`, `/login`)

| Situation | Attendu |
|---|---|
| Ouvrir l'adresse de l'application (`/`) sans session | page de connexion, sans message |
| Ouvrir `/` avec une session valide | départ direct vers l'accueil du rôle (Utilisateurs pour A et G, liste des Lots pour D et E) |
| Ouvrir une page (ex. `/production/lots/12`) sans être connecté | connexion avec « Veuillez vous connecter pour accéder à l'application. » ; après connexion, retour à `/production/lots/12` si le rôle y a droit, sinon accueil du rôle |
| Session expirée pendant le travail (refresh refusé) | connexion avec « Votre session a expiré. Veuillez vous reconnecter. » ; retour à la page en cours après reconnexion |
| « Déconnexion » | connexion avec « Vous êtes déconnecté. » |
| Mauvais identifiants | « Nom d'utilisateur ou mot de passe incorrect. » |
| Mot de passe à changer | après connexion, toujours `/change-password` |
| Mot de passe changé | session fermée, retour sur `/login` avec « Votre mot de passe a été modifié. Veuillez vous reconnecter. » ; reconnexion avec le nouveau mot de passe → accueil du rôle (plus de retour sur `/change-password`) |

Pour simuler une session expirée : supprimer `access_token` et `refresh_token` du stockage local du navigateur (outils de développement), puis agir sur la page.

## Comptes (`/utilisateurs`, `/utilisateurs/new`)

| Rôle | Visible | Masqué | Parcours nominal | Refus attendus |
|---|---|---|---|---|
| A | « + Ajouter un utilisateur », « Modifier », « Désactiver / Activer », « Réinitialiser le mot de passe » sur tous les comptes ; rôle Administrateur proposé | — | Créer un compte → mot de passe temporaire affiché une fois ; changer le rôle d'un compte ; réinitialiser → nouveau mot de passe affiché | — |
| G | mêmes actions sur les comptes non Administrateur | actions sur les comptes Administrateur (« — »), rôle Administrateur dans les listes | Créer un Employé ; passer un Employé en Directeur ; désactiver un compte | 403 si forcé (rôle Administrateur ou compte Administrateur) |
| D | liste des comptes | toutes les actions, « + Ajouter » | Lecture seule | `/utilisateurs/new` tapé à la main : refus |
| E | — | lien, écran | — | `/utilisateurs` tapé à la main : refus |

Cas limites :
- son propre compte : « Désactiver » grisé, statut figé dans « Modifier » ;
- nom d'utilisateur déjà pris : message sous « Nom d'utilisateur » ;
- après un changement de rôle, la colonne Rôle se met à jour (avant, le rôle n'était pas envoyé au bon champ et restait inchangé).

## À automatiser plus tard (Playwright)

Phase suivante, rien n'est installé pour l'instant ; plan : `docs/superpowers/plans/2026-11-19-tests-e2e-playwright.md`. Un parcours par rôle sur la base `seed_grossissement` :

- **D** : lot → traitement → clôture → mise en stock → sortie vers le grossissement → pesée → clôture → évacuation ;
- **E** : saisie de mortalité, de perte, de distribution de provende et de pesée ; aucun bouton de décision visible ;
- **G** : création, modification et désactivation d'un compte ; production en lecture seule ; impossible d'attribuer le rôle Administrateur ;
- **A** : tout est accessible, y compris l'attribution du rôle Administrateur.

## Navigation (étape 14, lot A)

| Vérification | Attendu |
|---|---|
| Menu du haut | Production, Bassins, Provenderies, Utilisateurs selon le rôle ; plus de Dashboard, ni de recherche ni de notifications |
| Page courante | l'onglet du haut et le lien du menu latéral de la page ouverte sont mis en évidence (fiche lot → « Lots », paramètres environnementaux → onglet « Production ») |
| Menu latéral | présent sur les écrans de production et les paramètres environnementaux ; absent sur Bassins, Provenderies, Utilisateurs |
| Petit écran (< 900 px) | le menu du haut reste visible et défile horizontalement |
| Accueil D et E | après connexion, liste des Lots |

## Chargement (étape 14)

| Vérification | Attendu |
|---|---|
| Clic sur un lien interne, ou redirection après une saisie (création de lot, mise en stock…) | dès le clic, une icône tourne au centre de l'écran avec « Chargement de la page… », y compris pendant la compilation en dev ; elle disparaît à l'arrivée sur la page, qui montre ses squelettes tant que ses données chargent |
| Clic sur un lien de la page ouverte, Ctrl+clic, lien vers un autre site | pas d'icône |
| Contraste des squelettes | blocs gris-bleu nettement visibles sur le fond de page et sur les cartes blanches |
| Menu latéral, lien de la page ouverte | fond bleu foncé, texte et icône blancs ; survol d'un autre lien : fond bleu clair, texte bleu foncé (plus de cyan) |
| Premier chargement d'une liste (Lots, Stocks, Traitements, Bassins, Provenderies, Utilisateurs, Grossissement) | squelette de tableau (barre de filtres + lignes pulsées) au lieu de « Chargement... » |
| Fiche lot, fiche bassin | squelette de fiche (titre, informations, onglets) |
| Onglets des fiches (mortalité, provende, plan, environnement, historique, pesées) | squelette de section |
| Formulaires (lot, mise en stock, sortie vers le grossissement, provende) | squelette de formulaire |
| En-têtes des fiches traitement, stock, grossissement | valeurs en attente grisées et pulsées |
| Après une saisie (pesée, mortalité…) | le contenu reste affiché pendant le rechargement |
| Lecteur d'écran | « Chargement de … » annoncé ; le dessin est ignoré |
| Réglage « réduire les animations » | animations ralenties |

## Cohérence (étape 14, lot B)

| Vérification | Attendu |
|---|---|
| Libellé au-dessus du titre | même forme partout, déduite du menu : « Production · Lots », « Production · Stocks », « Bassins », « Provenderies », « Utilisateurs »… (fiche bassin : « Bassin · catégorie ») |
| Lien de retour | sur chaque fiche et chaque formulaire : « ← Traitement », « ← Stocks », « ← Grossissements », « ← Lots », « ← Bassins », « ← Utilisateurs »… ; aucun sur les listes ; plus de fil d'Ariane « Accueil / … » |
| Titres | « Stocks », « Reproduction », « Écloserie » ; fiches : « Traitement du lot … », « Stock du lot … », « Lot de grossissement … » |
| Suppression d'un lot | boîte de dialogue de l'application (plus la fenêtre du navigateur) |
| Logo | mène à l'accueil du rôle, sans passer par « Vérification de la session... » |
| Menu du profil | nom et rôle ; seule entrée « Déconnexion » de l'application (plus dans le menu latéral) |
| Pied de page | « Fish Farm Anosy · Gestion de la production piscicole » |

## Finitions (étape 14, lot C)

| Vérification | Attendu |
|---|---|
| Dates dans les listes, fiches, journaux, courbes | date longue en lettres : « 19 novembre 2026 », « 1er décembre 2026 » ; partout la même forme |
| Dates-heures (journaux de mortalité et de provende, sorties, prélèvements environnementaux, création d'un lot) | « 19 novembre 2026 à 08:07 », heure de Madagascar, quel que soit le fuseau du poste |
| Recherche dans les listes | une date se cherche en lettres (« novembre ») |
| Boutons et champs en attente | « Enregistrement… », « Nom, email, rôle… » (points de suspension typographiques) |

## Corrections de la revue finale (étape 14)

| Vérification | Attendu |
|---|---|
| « Déconnexion » depuis une fiche (ex. `/production/lots/12`) | adresse finale `/login?raison=deconnexion`, message « Vous êtes déconnecté. », pas de `suite` ; « Retour » du navigateur → invitation à se connecter |
| Compte avec mot de passe temporaire : clic sur « Production », « Bassins » ou une adresse saisie à la main | retour immédiat sur `/change-password` tant que le mot de passe n'est pas changé |
| Erreur serveur sur un formulaire (backend arrêté pendant la saisie, ou DevTools → Network → bloquer la requête) | message « Une erreur est survenue… » en tête du formulaire, jamais un échec silencieux |
