export type TraitementFeature =
	| "mortalite"
	| "provende"
	| "plan"
	| "environnement"
	| "cloture"
	| "historique-sortie";

export type TraitementSection = TraitementFeature;

export type TraitementDetailData = {
	id: number;
	id_lot: number;
	reference_lot: string;
	id_bassin: number;
	reference_bassin: string;
	date_ouverture: string;
	statut: "EN_COURS" | "CLOTUREE";
	hapas: { id_hapa: number; nom_hapa: string; effectif_initial: number; effectif_final: number | null }[];
};
/** Corps de `POST /api/v1/traitement/` (guide § 4.2) ; la somme des hapas est validée par le backend. */
export type TraitementPayload = {
	id_lot: number;
	id_bassin: number;
	id_used_provende: number;
	date_ouverture: string;
	effectif_initial: number;
	observation: string;
	hapas?: { id_hapa: number; effectif_initial: number }[];
};

/** Boîte de validation de la clôture (`GET …/apercu-cloture/`), en lecture seule ; rien n'est écrit. */
export type ApercuClotureTraitement = {
	id_traitement: number;
	id_lot: number;
	reference_lot: string;
	espece: string;
	id_bassin: number;
	reference_bassin: string;
	statut: "EN_COURS" | "CLOTUREE";
	date_ouverture: string;
	date_cloture: string;
	duree_jours: number;
	effectif_initial: number;
	effectif_final: number;
	morts_et_pertes: number;
	/** Pourcentage en chaîne (« 95.00 »), `null` si l'effectif initial est nul. */
	taux_survie: string | null;
	cloturable: boolean;
	raison_refus: string | null;
};

/** Réponse de `POST …/cloturer/` : le traitement clôturé, plus un message. */
export type ClotureTraitementResultat = TraitementDetailData & {
	message: string;
	mise_en_stock_possible: boolean;
};

export type OptionHapa = { id: number; nom: string; actif: boolean; statut: string };
export type OptionBassin = { id: number; reference: string; categorie: string; statut: string; hapas: OptionHapa[] };
export type OptionLot = {
	id: number;
	reference: string;
	quantite_initiale: number;
	parcours_production: string;
	stade: string;
};
export type OptionProvende = { id: number; reference: string; type_provende: number };
export type OptionTypeProvende = { id: number; type: string };
