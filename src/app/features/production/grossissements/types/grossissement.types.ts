export type GrossissementFeature =
	| "mortalite"
	| "pesees"
	| "provende"
	| "environnement"
	| "dashboard"
	| "cloture";

export type LotGrossissementRecord = {
	id: number;
	code: string;
	id_lot_origine: number;
	reference_lot_origine: string;
	id_bassin: number;
	reference_bassin: string;
	espece: string;
	date_mise_en_place: string;
	effectif_sortant?: number;
	effectif_initial: number;
	poids_moyen_initial?: string | null;
	statut: "ACTIF" | "CLOTURE" | string;
	date_cloture: string | null;
	effectif_final?: number | null;
	poids_moyen_final?: string | null;
	evacue_le?: string | null;
	evacuation_requise?: boolean;
	age_jours: number | null;
	jour_de_cycle?: number | null;
	etape_courante: number | string | null;
	prochaine_echeance_pesee?: string | null;
	pesee_en_retard?: boolean;
	poids_moyen_actuel?: string | null;
	date_derniere_pesee?: string | null;
	observation: string;
};

export type GrossissementSection = Extract<
	GrossissementFeature,
	"mortalite" | "pesees" | "provende" | "environnement" | "dashboard"
>;

export type Pesee = {
	id: number;
	id_lot_grossissement: number;
	date: string;
	effectif_vivant: number | null;
	pourcentage_echantillon: string | null;
	taille_echantillon_cible: number | null;
	nombre_poissons_peses: number;
	pourcentage_reel: string | null;
	poids_total_g: string;
	poids_moyen: string | null;
	echantillon_conforme: boolean;
	observation: string;
	statut: "VALIDEE" | "ANNULEE" | string;
	motif_annulation: string;
};

export type ApercuPesee = {
	date: string;
	date_min: string;
	date_derniere_pesee: string | null;
	effectif_vivant: number | null;
	pourcentage_echantillon: string | null;
	taille_echantillon_cible: number | null;
	nombre_poissons_peses: number | null;
	pourcentage_reel: string | null;
	poids_total_g: string | null;
	poids_moyen: string | null;
	echantillon_conforme: boolean | null;
};

export type ApercuClotureLot = {
	code: string;
	espece: string;
	statut: string;
	date_cloture: string;
	effectif_initial: number;
	effectif_final: number;
	poids_moyen_initial: number | null;
	poids_moyen_final: number | null;
	date_derniere_pesee: string | null;
	seuil_poids_vente_g: number | null;
	ecart_poids_pourcentage: number | null;
	cloturable: boolean;
	raison_refus: string | null;
};

/** Ligne de `historique-clotures/` : durée, taux de survie et écart de poids calculés par le backend. */
export type HistoriqueCloture = {
	id: number;
	code: string;
	espece: string;
	id_bassin: number;
	reference_bassin: string;
	date_entree: string;
	date_cloture: string;
	duree_cycle_jours: number;
	effectif_initial: number;
	effectif_final: number | null;
	taux_survie: string | null;
	poids_moyen_initial: string | null;
	poids_moyen_final: string | null;
	ecart_poids_pourcentage: string | null;
	evacue: boolean;
	evacue_le: string | null;
};

/** Point de `series` du suivi : une pesée valide. */
export type PointSuivi = {
	pesee_id: number;
	date: string;
	jour_de_cycle: number;
	poids_moyen: number | null;
	effectif_vivant: number | null;
	gmq_periode: number | null;
	gmq_cumule: number | null;
	ic_periode: number | null;
	ic_cumule: number | null;
	biomasse_kg: number | null;
	provende_periode_kg: number | null;
};

/** Niveaux produits par le backend, du plus grave au moins grave. */
export type NiveauAlerte = "critique" | "attention" | "info";

export type AlerteSuivi = { code: string; niveau: NiveauAlerte; message: string };

/** Contrat de `lots-grossissement/{id}/suivi/` (CONTEXTE_PHASE4_PAGE_SUIVI.md § 4) : toutes les clés présentes. */
export type SuiviLot = {
	lot: {
		id: number;
		code: string;
		espece: string;
		reference_bassin: string;
		statut: string;
		date_entree: string;
		jour_de_cycle: number | null;
		effectif_initial: number;
		poids_moyen_initial: number | null;
		effectif_vivant_actuel: number | null;
		evacuation_requise: boolean;
	};
	nombre_pesees: number;
	dernieres_valeurs: {
		date_pesee: string;
		jour_de_cycle: number;
		effectif_vivant: number | null;
		poids_moyen: number | null;
		biomasse_kg: number | null;
		gmq_periode: number | null;
		gmq_cumule: number | null;
		ic_periode: number | null;
		ic_cumule: number | null;
		provende_periode_kg: number | null;
	} | null;
	point_initial: { date: string; jour_de_cycle: number; poids_moyen: number | null; biomasse_kg: number | null };
	series: PointSuivi[];
	calendrier: {
		prochaine_pesee: {
			numero: number;
			jour_cible: number;
			date_prevue: string;
			jours_restants: number;
			en_retard: boolean;
			jours_de_retard: number;
		} | null;
		pesees_prevues: { numero: number; jour_cible: number; date_prevue: string }[];
	};
	seuil: { poids_vente_g: number | null; atteint: boolean; fin_cycle_possible: boolean; date_premiere_pesee_au_seuil: string | null };
	alertes: AlerteSuivi[];
	parametres_environnementaux: Record<string, number | string | null> | null;
	autres_lots_du_bassin: { id: number; code: string; espece: string }[];
};

/** Réponse de l'IA en 3 parties (contrat backend `expliquer_alerte.exemple.json`). */
export type AnalyseAlerte = { constat: string; explication: string; action_proposee: string };

/** `POST lots-grossissement/{id}/expliquer-alerte/` : rien n'est enregistré, aide à la décision seulement. */
export type ExplicationAlerte = { id_lot_grossissement: number; code_alerte: string; analyse: AnalyseAlerte };
