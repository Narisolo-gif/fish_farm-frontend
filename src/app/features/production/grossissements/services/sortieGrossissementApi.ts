import { apiRequest } from "@/lib/apiClient";
import { listResults } from "@/lib/formatters";
import type { SortiePayload } from "@/app/features/production/grossissements/sortie.logic";
import type { LotGrossissementRecord } from "@/app/features/production/grossissements/types/grossissement.types";
import type { StockRecord } from "@/app/features/production/stocks/services/stockApi";

const LOTS_GROSSISSEMENT = "/api/v1/grossissement/lots-grossissement/";

/** Réponse de `apercu-sortie/` : valeurs préremplies et calculées, rien n'est écrit. */
export type ApercuSortie = {
	id_lot: number;
	reference_lot_origine: string;
	espece: string;
	id_bassin_source: number;
	reference_bassin_source: string;
	id_bassin_destination: number;
	reference_bassin_destination: string;
	lignes: { id_hapa: number; nom_hapa: string; quantite: number }[];
	quantite_sortie: number;
	code_propose: string;
	code: string;
	date_mise_en_place: string | null;
	date_pesee_initiale: string | null;
	pourcentage_echantillon: string | null;
	taille_echantillon_cible: number | null;
	nombre_poissons_peses: number | null;
	poids_total_g: string | null;
	poids_moyen_initial: string | null;
	echantillon_conforme: boolean | null;
	effectif_entrant: number | null;
	ecart_effectif: number | null;
	justification_requise: boolean;
};

export type BassinGrossissement = { id: number; reference: string; categorie: string; statut: string };
type LotStade = { id: number; reference: string; stade: string };
type ApiListResponse<T> = T[] | { results: T[] };

export function apercuSortie(payload: SortiePayload) {
	return apiRequest<ApercuSortie>(`${LOTS_GROSSISSEMENT}apercu-sortie/`, {
		method: "POST",
		body: JSON.stringify(payload),
	});
}

export function creerLotGrossissement(payload: SortiePayload, { confirmer = false }: { confirmer?: boolean } = {}) {
	const corps: SortiePayload = confirmer ? { ...payload, confirmer_echantillon_non_conforme: true } : payload;
	return apiRequest<LotGrossissementRecord>(LOTS_GROSSISSEMENT, {
		method: "POST",
		body: JSON.stringify(corps),
	});
}

/** Données du formulaire : mises en stock, lots (stade), bassins de grossissement actifs. */
export async function getOptionsSortie() {
	const [stocks, lots, bassins] = await Promise.all([
		apiRequest<ApiListResponse<StockRecord>>("/api/v1/stocks/"),
		apiRequest<ApiListResponse<LotStade>>("/api/v1/lots/"),
		apiRequest<ApiListResponse<BassinGrossissement>>("/api/v1/bassins/?categorie=GROSSISSEMENT&statut=ACTIF"),
	]);
	return {
		stocks: listResults(stocks),
		lots: listResults(lots),
		bassins: listResults(bassins).filter((b) => b.categorie === "GROSSISSEMENT" && b.statut === "ACTIF"),
	};
}
