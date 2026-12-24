import { ApiError } from "@/lib/apiErrors";

/**
 * Corps de l'aperçu et de la création (`SortieGrossissementSerializer`, guide § 4.7).
 * Le backend refuse tout champ inconnu. Les décimaux restent en texte (pas d'arrondi flottant).
 */
export type SortiePayload = {
	id_lot: number;
	id_bassin_destination: number;
	date_pesee_initiale?: string;
	pourcentage_echantillon?: string;
	nombre_poissons_peses?: number;
	poids_total_g?: string;
	code?: string;
	date_mise_en_place?: string;
	effectif_entrant?: number;
	justification_ecart?: string;
	observation?: string;
	confirmer_echantillon_non_conforme?: true;
};

const ENTIERS = ["id_lot", "id_bassin_destination", "nombre_poissons_peses", "effectif_entrant"] as const;
const DECIMAUX = ["pourcentage_echantillon", "poids_total_g"] as const;
const TEXTES = ["date_pesee_initiale", "code", "date_mise_en_place", "justification_ecart", "observation"] as const;

/** Valeurs du formulaire → corps : champs vides retirés, entiers convertis, clés inconnues ignorées. */
export function nettoyerPayload(valeurs: Record<string, string>): SortiePayload {
	const corps: Record<string, string | number> = {};
	for (const champ of ENTIERS) {
		const valeur = valeurs[champ]?.trim();
		if (valeur) corps[champ] = Number(valeur);
	}
	for (const champ of DECIMAUX) {
		const valeur = valeurs[champ]?.trim();
		if (valeur) corps[champ] = valeur.replace(",", ".");
	}
	for (const champ of TEXTES) {
		const valeur = valeurs[champ]?.trim();
		if (valeur) corps[champ] = valeur;
	}
	return corps as unknown as SortiePayload;
}

/** 400 « échantillon sous la cible » (guide § 4.7) : à confirmer avant de renvoyer. Sinon `null`. */
export function echantillonNonConforme(erreur: unknown): { message: string; lignes: unknown[] } | null {
	if (!(erreur instanceof ApiError) || erreur.status !== 400) return null;
	const data = erreur.data as { echantillon_non_conforme?: unknown; lignes_non_conformes?: unknown } | null;
	if (!data || typeof data.echantillon_non_conforme !== "string") return null;
	return {
		message: data.echantillon_non_conforme,
		lignes: Array.isArray(data.lignes_non_conformes) ? data.lignes_non_conformes : [],
	};
}

/**
 * Stocks dont le lot peut sortir vers le grossissement : au moins un hapa « grossissement »
 * (finalité GROSSISSEMENT ou MIXTE) et lot encore au stade « En stock ».
 */
export function stocksSortables<S extends { id_lot: number; finalite: string | null }>(
	stocks: S[],
	lots: { id: number; stade: string }[],
): S[] {
	const enStock = new Set(lots.filter((lot) => lot.stade === "EN_STOCK").map((lot) => lot.id));
	return stocks.filter((stock) => (stock.finalite === "GROSSISSEMENT" || stock.finalite === "MIXTE") && enStock.has(stock.id_lot));
}

/** Pourcentage réel de l'échantillon : poissons pesés ÷ effectif sortant × 100 (affiché, non envoyé). */
export function pourcentageEchantillon(nombre: number | null | undefined, effectif: number | null | undefined): number | null {
	if (!nombre || !effectif || effectif <= 0) return null;
	return Math.round((nombre / effectif) * 10000) / 100;
}

export type EtapeSortie = 1 | 2 | 3;

const CHAMPS_ETAPE: Record<1 | 2, (keyof SortiePayload)[]> = {
	1: ["id_lot", "id_bassin_destination"],
	2: ["date_pesee_initiale", "nombre_poissons_peses", "poids_total_g"],
};

/**
 * L'étape peut-elle passer à la suivante ? Ses champs sont remplis, l'aperçu a répondu
 * (étape 1) et le backend ne signale aucune erreur sur ses champs.
 */
export function etapeComplete(
	etape: 1 | 2,
	payload: Partial<SortiePayload>,
	erreurs: Record<string, string[]>,
	apercuRecu: boolean,
): boolean {
	if (etape === 1 && !apercuRecu) return false;
	return CHAMPS_ETAPE[etape].every(
		(champ) => payload[champ] !== undefined && payload[champ] !== "" && !(erreurs[champ]?.length),
	);
}

/** Libellé d'au plus `max` caractères, ellipse comprise (référence de lot trop longue dans une liste). */
export function libelleCourt(texte: string, max = 28): string {
	return texte.length > max ? `${texte.slice(0, max - 1)}…` : texte;
}
