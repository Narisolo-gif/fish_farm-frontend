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

/** Stocks dont le lot peut sortir : finalité grossissement et lot encore au stade « En stock ». */
export function stocksSortables<S extends { id_lot: number; finalite: string | null }>(
	stocks: S[],
	lots: { id: number; stade: string }[],
): S[] {
	const enStock = new Set(lots.filter((lot) => lot.stade === "EN_STOCK").map((lot) => lot.id));
	return stocks.filter((stock) => stock.finalite === "GROSSISSEMENT" && enStock.has(stock.id_lot));
}
