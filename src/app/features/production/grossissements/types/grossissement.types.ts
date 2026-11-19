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
