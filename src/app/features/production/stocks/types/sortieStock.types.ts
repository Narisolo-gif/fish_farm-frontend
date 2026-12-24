export type StatutSortieStock = "VALIDEE" | "ANNULEE";

export const STATUT_SORTIE_LABELS: Record<StatutSortieStock, string> = {
	VALIDEE: "Validée",
	ANNULEE: "Annulée",
};

/** Types de sortie du backend (`SortieStock.TypeSortie`). */
export type TypeSortie = "GROSSISSEMENT" | "VENTE";

export const TYPE_SORTIE_LABELS: Record<string, string> = {
	GROSSISSEMENT: "Grossissement",
	VENTE: "Vente",
};

export type SortieStockLigne = { id_hapa: number; nom_hapa: string; quantite: number };

export type SortieStock = {
	id: number;
	type_sortie: string;
	id_lot: number;
	reference_lot: string;
	espece: string;
	id_bassin_source: number | null;
	/** `null` pour une vente. */
	id_bassin_destination: number | null;
	reference_bassin_source: string | null;
	reference_bassin_destination: string | null;
	date_sortie: string;
	statut: StatutSortieStock;
	observation: string;
	effectif_sortant: number | null;
	effectif_entrant: number | null;
	ecart_effectif: number | null;
	justification_ecart: string;
	lignes: SortieStockLigne[];
	id_user: number;
	validee_le: string | null;
	annulee_le: string | null;
	motif_annulation: string;
	created_at: string;
};

/** `GET …/sorties-stock/apercu-vente/?id_lot=` : hapas « vente » du lot où il reste des poissons. */
export type ApercuVente = {
	id_lot: number;
	lignes: { id_hapa: number; nom_hapa: string; effectif: number }[];
};

/** Corps de `POST …/sorties-stock/vente/` ; vente partielle permise. */
export type VentePayload = {
	id_lot: number;
	date_sortie?: string;
	lignes: { id_hapa: number; quantite: number }[];
	observation?: string;
};
