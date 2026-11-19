# État de l'intégration frontend ↔ backend

État au 2026-11-18. Référence backend : branche `release/1.0.0`, commit `54ffab2` (refonte de l'administration, 2026-11-17).

Les règles d'API (routes, formats, parcours, droits) sont dans le [guide d'intégration du backend](../../fish_farm-backend/context/GUIDE_INTEGRATION_FRONTEND.md). Ce document ne les recopie pas : il dit, écran par écran, ce qui est branché et ce qui reste à corriger.

Ordre de priorité en cas d'écart : **code backend et ses tests**, puis `REGLES_DE_GESTION_FISH_FARM.md`, puis le guide. Le frontend suit le code ; les écarts sont listés ci-dessous pour être corrigés dans la documentation backend.

## Socle commun (fait)

Le client API ajoute le jeton et rafraîchit la session sur 401 (`src/lib/apiClient.ts`). Les erreurs sont normalisées (`apiErrors.ts`). Les droits par rôle sont disponibles via `useCan(ressource, action)` (`permissions.ts`, `currentUser.ts`). Les formatteurs sont dans `formatters.ts`. Détails : [ARCHITECTURE.md](ARCHITECTURE.md).

**Aucun écran n'utilise encore `useCan`** : tous les boutons sont visibles pour tous les rôles. C'est le premier point de chaque écran dans la suite.

## Accès aux écrans par rôle

**Règle unique : un écran est accessible si et seulement si l'appel API principal de l'écran est autorisé pour le rôle.** Le frontend n'ajoute aucune règle : il lit `can(role, ressource, action)` sur la copie de `MATRICE` (`src/lib/permissions.ts`, voir `apps/core/permissions.py`). Si la matrice backend change, l'accès aux écrans suit après resynchronisation de `permissions.ts`.

Conséquences :
- la **gestion des utilisateurs** (`/utilisateurs`) repose sur `utilisateurs.list` (A, D, G) : elle n'est **jamais accessible à l'Employé**. Il n'y a plus d'espace d'administration séparé (décision du 2026-11-18) : un seul menu pour tous, filtré par la matrice ;
- un écran sans API n'a pas de droit dans la matrice et reste **refusé** (refus par défaut, comme le backend) ;
- un rôle non autorisé voit « Vous n'avez pas les droits nécessaires pour cette action. » (`MESSAGE_403`), sans qu'aucun appel d'API ne parte. La navigation ne montre pas les liens qu'il ne peut pas ouvrir ;
- tant que `/api/auth/me/` n'a pas répondu, l'écran n'affiche ni contenu ni refus ;
- masquer un écran ne remplace pas le 403 du backend, qui reste l'autorité.

| Route | Appel principal | Droit API | A | D | G | E |
|---|---|---|:-:|:-:|:-:|:-:|
| `/utilisateurs` | `GET /api/users/` | `utilisateurs.list` | ✓ | ✓ | ✓ | — |
| `/utilisateurs/new` | `POST /api/users/` | `utilisateurs.create` | ✓ | — | ✓ | — |
| action de modification d'un compte | `PATCH /api/users/{id}/` | `utilisateurs.partial_update` (+ garde-fou : seul A agit sur un compte Administrateur ou attribue ce rôle) | ✓ | — | ✓ | — |
| action de désactivation / réinitialisation | `PATCH {statut}`, `POST reset-password/` | `utilisateurs.partial_update`, `utilisateurs.reset_password` | ✓ | — | ✓ | — |
| `/admin/...` (supprimé), commandes | aucune API (module commandes pas encore développé) ; maquettes supprimées, à recréer avec l'API | — | — | — | — | — |
| `/provende` (gestion des provendes : liste, création, modification) | `POST provende/`, `PATCH provende/{id}/` | `provendes.create` | ✓ | ✓ | — | — |
| `/provende/new` | `POST provende/` | `provendes.create` | ✓ | ✓ | — | — |
| `/change-password` | `POST /api/users/change-password/` | `utilisateurs.change_password` | ✓ | ✓ | ✓ | ✓ |
| `/bassins`, `/bassins/[bassinId]` | `GET bassins/` | `bassins.list`, `bassins.retrieve` | ✓ | ✓ | ✓ | ✓ |
| `/bassins/new` | `POST bassins/` | `bassins.create` | ✓ | ✓ | — | — |
| `/`, `/production`, `/dashboard` (accueils) | lecture de la production | `lots.list` | ✓ | ✓ | ✓ | ✓ |
| `/production/reproduction` | `GET reproductions/` | `reproductions.list` | ✓ | ✓ | ✓ | ✓ |
| `/production/ecloserie` | `GET ecloserie/` | `eclosions.list` | ✓ | ✓ | ✓ | ✓ |
| `/production/ecloserie/nouveau` | `POST ecloserie/` | `eclosions.create` | ✓ | ✓ | — | — |
| `/production/lots`, `/[lotId]` | `GET lots/` | `lots.list`, `lots.retrieve` | ✓ | ✓ | ✓ | ✓ |
| `/production/lots/new` | `POST lots/` | `lots.create` | ✓ | ✓ | — | — |
| `/production/lots/[lotId]/modifier` | `PATCH lots/{id}/` | `lots.partial_update` | ✓ | ✓ | — | — |
| `/production/traitement`, `/[traitementId]` | `GET traitement/` | `traitement.list`, `traitement.retrieve` | ✓ | ✓ | ✓ | ✓ |
| `/production/traitement/nouveau` | `POST traitement/` | `traitement.create` | ✓ | ✓ | — | — |
| `/production/stock`, `/[lotStockageId]` | `GET stocks/` | `stocks.list`, `stocks.retrieve` | ✓ | ✓ | ✓ | ✓ |
| `/production/stock/nouveau` | `POST stocks/` | `stocks.create` | ✓ | ✓ | — | — |
| `/production/grossissement`, `/[grossissementId]`, `/suivi`, `/historique` | `GET lots-grossissement/` (et `suivi`, `historique-clotures`) | `lots_grossissement.list`, `.retrieve`, `.suivi`, `.historique_clotures` | ✓ | ✓ | ✓ | ✓ |
| `/production/grossissement/nouveau` | `POST lots-grossissement/apercu-sortie/`, `POST lots-grossissement/` | `lots_grossissement.create` | ✓ | ✓ | — | — |
| `/environnement/new` | `POST environnement/` | `environnement.create` | ✓ | ✓ | — | ✓ |

Les boutons à l'intérieur d'un écran suivent la même règle, action par action (`useCan`).

**Page d'arrivée après connexion** : `/change-password` si `must_change_password` est vrai. Sinon `/utilisateurs` pour l'Administrateur et la Gestionnaire, et `/production` pour le Directeur et l'Employé.

**Navigation** : un lien n'apparaît que si sa route est accessible. Un seul menu pour tous les rôles : l'Employé ne voit pas « Utilisateurs », la Gestionnaire et l'Employé ne voient pas « Provenderies ».

**Mise en œuvre** : la table est codée dans `src/lib/acces.ts` (`DROITS_ECRANS`, `peutOuvrir`), et un test vérifie que chaque page de `src/app` y a un droit. Le contrôle est posé une seule fois, dans `AppShell`, autour de toutes les pages (`AccesProtege`), et les menus sont filtrés avec `peutOuvrir`. Une nouvelle page doit être ajoutée à la table, sinon elle est refusée à tous.

## Écarts entre le guide et le code backend

| Sujet | Le guide dit | Le code fait (`apps/core/permissions.py`) | Le frontend suit |
|---|---|---|---|
| Environnement (§ 3 et § 6.3) | « les trois rôles lisent, saisissent et modifient ; seul l'Administrateur supprime une mesure » | lecture : tous ; saisie : A, D, E ; modification et suppression : A, D | le code |
| Rôles | muet | création, modification, suppression : Administrateur seul ; lecture : tous | le code |
| Comptes : liste et détail | A, D, G | A, D, G (concorde) ; écriture : A, G | le code |
| `/api/auth/me/` (§ 1) | `role` cité comme libellé | `role` est un objet `{id, libelle, …}`, plus `role_id` et `must_change_password` | le code |
| Durée des jetons (§ 6.8) | accès 15 j > refresh 7 j, « à corriger » | toujours 15 j / 7 j (`config/settings.py`) | à signaler au backend |
| Sortie de stock | sortie et création du lot via `grossissement/lots-grossissement/apercu-sortie/` et `POST lots-grossissement/` (§ 4.7) | `effectifs/sorties-stock/` est en lecture seule, plus l'action `annuler` | le code ; frontend migré à l'étape mise en stock (lecture et annulation seulement) |

## Règles à corriger dans le backend

Constatées pendant la recette du frontend. Le backend reste l'autorité : le frontend n'ajoute pas ces contrôles de son côté. Il les reflétera (date minimale du champ, message) une fois la règle en place côté backend.

| Constat (date) | Règle attendue | État actuel du backend | Où corriger |
|---|---|---|---|
| Éclosion le jour même de la ponte acceptée (recette du 2026-11-18) | `date_eclosion` ≥ `date_ponte` + **3 jours** ; sinon 400 sur la clé `date_eclosion`, avec un message en français | `validate_date_eclosion` refuse seulement une date future ; aucune comparaison avec la date de la ponte (`reference_ponte`) | `apps/ecloserie/serializers.py` (validation croisée avec la ponte), test associé, `REGLES_DE_GESTION_FISH_FARM.md`, guide d'intégration § 4 |
| Effectif d'un lot calculé par le frontend (étape lots, 2026-11-18) | le backend expose l'effectif vivant **par lot** (avec mortalités et pertes), par exemple un champ `effectif_vivant` dans `GET /api/v1/lots/{id}/` ou un filtre `effectifs/solde/?lot=` ; le frontend l'affiche sans recalcul (guide § 2) | effectif disponible seulement par bassin et espèce (`effectifs/solde/`) ou par hapa (`effectifs/par-hapa/`) ; le frontend télécharge tout le registre `effectifs/` et additionne les mouvements du lot (`computeLotEffectif`) | `apps/lots/serializers.py` ou `apps/effectifs/` (calcul existant `effectif_vivant`), test associé, guide § 4.1 et § 4.4. Côté frontend ensuite : supprimer `computeLotEffectif` et `getLotEffectif`. |
| Durée des jetons (guide § 6.8) | jeton d'accès plus court que le refresh | accès 15 j, refresh 7 j | `config/settings.py` |

Côté frontend, une fois la règle corrigée : le formulaire `/production/ecloserie/nouveau` prendra comme date minimale la date de la ponte choisie + 3 jours.

## Écrans

Statuts : **fait** (branché et conforme), **partiel** (branché, mais des écarts à corriger), **à faire** (maquette ou non branché), **hors périmètre** (pas d'API backend).

Les deux écarts communs relevés au départ sont corrigés : chaque action est conditionnée par le rôle (`useCan`), et la session est gérée par le client API (rafraîchissement, invitation à se reconnecter).

| Route | Écran | Endpoints appelés | Statut | Écarts à corriger (section du guide) |
|---|---|---|---|---|
| `/`, `/login` | Connexion | `auth/login/`, `auth/me/` | fait | `/` renvoie vers `/login` (entrée de l'application) ; session valide : départ direct. Non connecté, session expirée (refresh refusé), déconnexion : `/login?raison=…&suite=…` avec un message d'invitation ; après connexion, retour à `suite` si le rôle y a droit, sinon arrivée : `/utilisateurs` pour A et G, `/production` pour D et E (`connexion.ts`). |
| tous | Accès aux écrans | `auth/me/` | fait | Contrôle par écran conforme au droit API (voir « Accès aux écrans par rôle »). |
| tous | Cadre commun | — | fait | Étape 14 : accueil Lots pour D et E ; menu sans Dashboard ni commandes factices ; page courante en évidence ; menu latéral sur la production seulement ; rubrique et lien de retour déduits du menu ; icône de chargement dès le clic, squelettes de contenu ; dates en lettres (heure de Madagascar). |
| `/change-password` | Mot de passe | `users/change-password/` | fait | — |
| `/utilisateurs`, `/utilisateurs/new` | Comptes | `users/`, `users/{id}/` (PATCH), `users/{id}/reset-password/`, `roles/` (service `usersApi.ts`) | fait | Écriture : A et G ; le Directeur lit. Rôle Administrateur proposé seulement à l'Administrateur ; comptes Administrateur sans action pour la Gestionnaire (`comptes.logic.ts`, le backend refuse aussi en 403). **Corrigé** : le rôle partait en `role` et l'activation en `is_active`, champs ignorés par le backend ; ils partent en `role_id` et `statut`. Mot de passe temporaire affiché une fois (création, réinitialisation). Pas de suppression de compte : désactivation seulement. |
| `/dashboard` | Indicateurs | aucun | à faire | Maquette aux données fictives, retirée du menu (accessible seulement par son adresse) jusqu'à la vraie version. |
| `/production` | Accueil production | aucun (`src/lib/data.ts`) | à faire | Maquette, plus page d'accueil : D et E arrivent sur `/production/lots`. |
| `/production/reproduction` | Reproductions et pontes | `bassins/?categorie=REPRODUCTION`, `reproduction/reproductions/`, `reproduction/pontes/` (service `reproductionApi.ts`) | fait | Création réservée à A, D (`useCan`). Désactivation non exposée : aucun bouton à l'écran, et `pontes` n'a pas de route `desactiver` côté backend (seules les reproductions et les éclosions en ont une). |
| `/production/ecloserie`, `/nouveau` | Éclosions | `bassins/`, `reproduction/*`, `ecloserie/`, `lots/` (service `ecloserieApi.ts`) | fait | « Enregistrer une éclosion » : A, D ; « Créer le lot » : A, D. Pas de lien « Configurer bassin / hapa » (retiré le 2026-11-18 : la configuration se fait depuis Bassins). |
| `/production/lots`, `/new`, `/[lotId]`, `/[lotId]/modifier` | Lots | `lots/`, `effectifs/`, `ecloserie/` (service `lotApi.ts`) | fait | Bouton « Clôturer » retiré (`PATCH lots/{id}/cloturer/` répond 404, § 4.1, § 6.1). « + Nouveau lot » : `lots.create` (A, D) ; « Modifier » : `lots.partial_update` et lot non clôturé ; « Supprimer » : `lots.destroy` et lot au stade `CREEE` (`actionsLot`). Le stade s'affiche, ne se saisit pas. **Écart restant** : l'effectif est calculé côté client (`computeLotEffectif`) car le backend n'expose pas d'effectif par lot (`effectifs/solde/` est par bassin et espèce) ; à demander au backend si l'effectif par lot doit s'afficher sans calcul. |
| `/production/traitement`, `/nouveau` | Traitements | `traitement/`, `lots/`, `bassins/`, `provende/`, `provende/types/` (service `traitementApi.ts`) | fait | « + Nouveau traitement » : `traitement.create` (A, D). Choix proposés à l'ouverture filtrés par `optionsOuverture` (lots créés à traiter sans traitement, bassins de traitement actifs, provendes de type TRAITEMENT). |
| `/production/traitement/[traitementId]` | Fiche traitement | `traitement/{id}/`, `apercu-cloture/`, `cloturer/`, mortalités, provende | fait | **Clôture branchée** (§ 4.2) : récapitulatif pour tous ; « Clôturer » (A, D) → date (aujourd'hui par défaut) → aperçu rechargé à chaque date, « OK » désactivé si `cloturable` est faux (`raison_refus` affichée) → `cloturer/` → « Mettre en stock maintenant ? » (Oui : `/production/stock/nouveau?lot=<id>`, prérempli à l'étape mise en stock ; Non : hapas bloqués). Onglets mortalité / perte, provende et environnement branchés sur les journaux communs (étapes 6 et 10). |
| `/production/stock`, `/nouveau` | Mises en stock | `stocks/`, `lots/`, `bassins/`, `traitement/` | fait | « + Mettre en stock » : A, D. Préremplissage par `?lot=` (depuis la clôture d'un traitement). Lots proposés : sans traitement (stade « Créé », parcours sans traitement) ou traitement clôturé. Référence affichée (effectif final du traitement, ou quantité initiale) ; total des hapas ≤ référence ; justification si écart ; date entre la clôture du traitement et aujourd'hui ; hapas obligatoires (§ 4.3). Pas de modification ni de suppression (§ 6.4, § 6.5). |
| `/production/stock/[lotStockageId]` | Fiche stock | `stocks/`, `effectifs/sorties-stock/`, `lots/{id}/` | fait | Plus de formulaire de sortie, de brouillon ni de section « Clôture du stock ». Statut lu sur le stade du lot (« En stock » / « Sorti »). Historique des sorties en lecture ; « Sortir vers le grossissement » (A, D) mène à `/production/grossissement/nouveau?stock=<id>` (écran livré à l'étape grossissement) ; annulation d'une sortie (A, D) par `sorties-stock/{id}/annuler/`. |
| `/production/grossissement/suivi`, `/historique` | Lots en cours (suivi), lots clôturés (historique) | `grossissement/lots-grossissement/?statut=ACTIF|CLOTURE&espece=&date_min=&date_max=` | fait | Une liste commune (`GrossissementLotsList`), statut imposé par la page (`filtresLots`). Suivi : poids moyen actuel, prochaine pesée et retard, « + Sortir un lot du stock » (A, D). Historique : voir la ligne « Historique des clôtures ». Filtres espèce et période de mise en place, recherche locale ; chaque ligne ouvre la fiche. |
| `/production/grossissement/nouveau` | Sortie vers le grossissement | `lots-grossissement/apercu-sortie/`, `POST lots-grossissement/`, `stocks/`, `lots/`, `bassins/` (service `sortieGrossissementApi.ts`) | fait | Assistant en trois étapes (sortie, pesée initiale, lot ; « Suivant » si l'étape est complète et sans erreur), pourcentage d'échantillon non saisi : pourcentage réel affiché (pesés ÷ effectif sortant), cible du backend conservée (10 %), aperçu à chaque changement (`dernierAppelSeul`, 300 ms), code prérempli par `code_propose`, effectif entrant par l'effectif sortant, justification si écart, dialogue de confirmation sur l'échantillon non conforme, redirection vers la fiche du lot. Préremplissage `?stock=<id>` depuis la fiche stock. Champs réels : `id_lot` et `id_bassin_destination`. Entrée « Sortir un lot du stock » sur l'accueil grossissement (A, D). |
| `/production/grossissement/[grossissementId]` | Fiche lot de grossissement | `lots-grossissement/{id}/`, `apercu-cloture/`, `cloturer/`, `evacuer/`, `pesees/` (`apercu/`, création, `PATCH`, `annuler/`) | fait | En-tête : poids moyen actuel, prochaine pesée et retard, lien vers le lot d'origine, effectif et poids finaux une fois clôturé. Pesées : saisie A, D, E avec aperçu et confirmation d'échantillon ; correction et annulation de la dernière pesée validée : A, D. « Clôturer le lot » (A, D, lot actif) → bilan, `raison_refus`, « Valider » → « Évacuer le bassin ? » ; « Évacuer le bassin » tant que `evacuation_requise`. Non faits : `origine/` (le lien vers la fiche du lot suffit), `PATCH` observation et `pourcentage_groupe_pesee`, dashboard (maquette). |
| Onglet Dashboard de la fiche | Suivi de cycle | `lots-grossissement/{id}/suivi/` | fait | Cartes (poids, GMQ cumulé, biomasse estimée, ICA cumulé), alertes, calendrier, seuil et fin de cycle possible, quatre courbes en SVG sans dépendance (abscisse en jours de cycle, J0, trous sur `null`), derniers paramètres environnementaux, autres lots du bassin. Aucune valeur recalculée (`suivi.logic.ts`, testé sur les exemples du backend). Zones réservées (homogénéité, sexage, IA) : texte seulement. |
| `/production/grossissement/historique` | Historique des clôtures | `lots-grossissement/historique-clotures/?espece=&date_min=&date_max=` | fait | Durée du cycle, taux de survie, écart de poids, effectif et poids initial → final, évacuation ; période filtrée sur la date de clôture. |
| `/bassins`, `/new`, `/[bassinId]` | Bassins et hapas | `bassins/`, `bassins/{id}/` (PATCH), `bassins/hapas/` (POST, PATCH) (service `bassinApi.ts`) | fait | Liste : filtres catégorie et statut ; « + Nouveau bassin » : A, D. Création avec hapas imbriqués seulement pour Stocks, Traitement, Reproduction (règle `creer_hapa`), capacité de hapa facultative, erreurs sous les champs. Fiche : onglet Hapas (ajout, désactivation, réactivation), « Modifier » (référence, capacité), « Désactiver / Réactiver le bassin » avec confirmation : A, D. Pas de suppression (non exposée). |
| `/environnement`, `/environnement/new`, onglets environnement des fiches | Mesures | `environnement/`, `environnement/latest/`, `environnement/{id}/` (PATCH, DELETE), `bassins/` (service `environnementApi.ts`) | fait | Page « Paramètres environnementaux » du menu (`/environnement`, `environnement.list`, tous les rôles) : historique global, filtres bassin et date, « Modifier » et « Supprimer » : A, D ; pas de saisie. Fiches traitement, stock, grossissement et reproduction : seulement le bassin de l'opération, saisie A, D, E, modification et suppression A, D. Dates-heures à l'heure de la ferme (`+03:00`). Plus d'appel direct à l'API dans les composants. |
| `/provende`, `/provende/new` | Provenderies : catalogue des provendes | `provende/` (GET, POST, PATCH, DELETE), `provende/types/` | fait | Liste (référence, type, date de création, remarques), filtre par type, recherche ; « + Nouvelle provende », « Modifier », « Supprimer » (confirmation, refus du backend affiché si la provende est utilisée) : A, D. Plus de maquette de stock : le backend ne tient pas de stock de provende. |
| Journaux (dans les fiches) | Mortalités, pertes, provende | `effectifs/evenements-mortalite-perte/`, `causes-mortalite/`, `categories-perte/`, `provende/consommations-provende/` | fait | Saisie (« + Mortalité / perte », « + Consommation ») : `create` (A, D, E) ; « Annuler » : `annuler` (A, D) ; « Corriger » (annuler puis ressaisir) : les deux droits, donc A, D (`actionsJournal`, § 4.5, § 4.6). Refus du backend affichés tels quels (hapa bloqué, lot clôturé, effectif insuffisant, plus de 3 distributions). Journal d'un lot : `?bassin=&lot=`. Pas d'annulation de mouvement brut dans le registre (`effectifs/{id}/annuler/` non proposé). |

## Clôture de l'intégration (2026-11-19)

Tous les écrans du périmètre sont **faits** : plus aucun écran « partiel ».

### Hors périmètre

| Écran | Raison | Suite |
|---|---|---|
| Commandes (`/admin/orders`, `/admin/...`) | aucune API (module commandes pas encore développé) | maquettes supprimées ; à recréer avec l'API |
| `/dashboard` | aucune API d'indicateurs | maquette aux données fictives, retirée du menu ; joignable seulement par son adresse |
| `/production` | page vitrine, données fixes (`src/lib/data.ts`) | n'est plus une page d'accueil ; à refaire avec les vrais modules ou à retirer |

### Écarts restants

- **Effectif d'un lot calculé par le frontend** : en attente du champ côté backend (voir « Règles backend à corriger »).
- **`src/lib/data.ts`** : maquettes, utilisées seulement par `/production`.
- **Lint** : 2 erreurs et 1 avertissement antérieurs à l'intégration.
- **Tests de bout en bout** : à automatiser avec Playwright (plan séparé).
