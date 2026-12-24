/** Codes `TypeProvende.Type` du backend. */
export type TypeProvendeCode = "TRAITEMENT" | "DEMARRAGE" | "CROISSANCE" | "FINITION" | "GENITEURS";

export type TypeProvende = { id: number; type: TypeProvendeCode };

export type Provende = {
	id: number;
	type_provende: number;
	type_provende_libelle: string;
	reference: string;
	/** YYYY-MM-DD : aucune distribution ne peut la précéder. */
	date_creation: string;
	remarques: string;
};

export type StatutConsommation = "VALIDE" | "ANNULEE";

/** Les décimaux DRF arrivent sous forme de chaînes. */
export type Decimal = string | number;

export type ConsommationProvende = {
	id: number;
	id_bassin: number;
	reference_bassin: string;
	id_hapa: number | null;
	nom_hapa: string | null;
	id_provende: number;
	reference_provende: string;
	/** Libellé du type (ex. « Démarrage »). */
	type_provende: string;
	/** Période couverte (retour 4) ; une saisie ancienne couvre un seul jour. */
	date_debut: string;
	date_fin: string;
	nombre_jours: number;
	/** Fin de la période (23:59, ou l'heure de saisie si elle finit aujourd'hui). */
	date_distribution: string;
	quantite_kg: Decimal;
	/** Quantité donnée sur toute la période, en grammes. */
	quantite_g: number;
	observation: string;
	statut: StatutConsommation;
	motif_annulation: string;
	annulee_le: string | null;
	id_user: number;
	created_at: string;
};

/** Une ligne par hapa ; sans `id_hapa` pour un bassin sans hapa (grossissement). */
export type LignePeriode = { id_hapa?: number; quantite_g: number };

/** Corps de `POST consommations-provende/periode/`. */
export type PeriodePayload = {
	id_bassin: number;
	id_provende: number;
	date_debut: string;
	date_fin: string;
	lignes: LignePeriode[];
	observation?: string;
};

/** Total donné depuis l'ouverture du stade du lot présent, pour un hapa ou le bassin entier. */
export type CumulCible = {
	id_hapa: number | null;
	nom_hapa: string | null;
	/** null si aucun lot, ou plusieurs (`partage`). */
	lot: { id: number; reference: string; stade: string } | null;
	/** Plusieurs lots se partagent la cible. */
	partage: boolean;
	date_ouverture_stade: string | null;
	/** null tant qu'aucun stade n'est ouvert. */
	total_kg: Decimal | null;
	derniere_saisie: string | null;
};

export type CumulProvende = { id_bassin: number; total_kg: Decimal; cibles: CumulCible[] };

export type TotalJournalier = {
	date: string;
	/** kg, 3 décimales : les périodes sont réparties par jour au gramme près. */
	total_kg: Decimal;
	/** Nombre de saisies dont la période couvre ce jour. */
	nombre_distributions: number;
	detail_par_type: { type_provende: string; total_kg: Decimal; nombre_distributions: number }[];
};

/** Sans hapa sur un bassin traitement/stock : une entrée par hapa actif. */
export type JoursManquantsResponse = string[] | { id_hapa: number; nom_hapa: string; jours_manquants: string[] }[];

/** Règle backend (`_verifier_hapa_distribution`) : hapa obligatoire en traitement/stock, facultatif ailleurs. */
export type ProvendeHapaMode = "required" | "optional";

export function getProvendeHapaMode(categorie: string | null | undefined): ProvendeHapaMode {
	return categorie === "TRAITEMENT" || categorie === "STOCKS" ? "required" : "optional";
}

export function toKg(value: Decimal | null | undefined) {
	const number = Number(value ?? 0);
	return Number.isFinite(number) ? number : 0;
}

export function formatKg(value: Decimal | null | undefined) {
	return `${toKg(value).toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 3 })} kg`;
}

/** Jour au sens du backend (TIME_ZONE = UTC). */
export function toBackendDay(date: Date) {
	return date.toISOString().slice(0, 10);
}
