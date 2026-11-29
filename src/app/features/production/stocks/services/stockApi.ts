import { listResults } from "@/lib/formatters";
import { apiRequest } from "@/lib/apiClient";

/** Destination des poissons d'un hapa, choisie à la mise en stock (retour 6). */
export type DestinationHapa = "GROSSISSEMENT" | "VENTE";

export type StockHapa = {
	id_hapa: number;
	nom_hapa: string;
	effectif_entrant: number;
	destination: DestinationHapa;
};

/** `MiseEnStock.Finalite` : calculée par le backend à partir des destinations des hapas. */
export type FinaliteStock = "GROSSISSEMENT" | "VENTE" | "MIXTE";

export type StockRecord = {
	id: number;
	id_lot: number;
	reference_lot: string;
	id_bassin: number;
	reference_bassin: string;
	finalite: FinaliteStock | null;
	hapas: StockHapa[];
	effectif_entrant: number;
	ecart_effectif: number | null;
	date_mise_en_stock: string;
	justification_ecart: string;
	observation: string;
};

export type StockLot = {
	id: number;
	reference: string;
	quantite_initiale: number;
	parcours_production: string;
	stade: "CREEE" | "EN_TRAITEMENT" | "EN_STOCK" | "CLOTUREE" | string;
};

export type StockBassin = {
	id: number;
	reference: string;
	categorie: string;
	statut: string;
	hapas: {
		id: number;
		nom: string;
		actif: boolean;
		statut: string;
	}[];
};

export type StockTreatment = {
	id_lot: number;
	effectif_final: number | null;
	date_cloture: string | null;
	statut: string;
};

export type ApiListResponse<T> = T[] | { results: T[] };

export async function getStockHistory() {
	return listResults(
		await apiRequest<ApiListResponse<StockRecord>>("/api/v1/stocks/", {
		}),
	);
}

/** Mise en stock d'un lot (au plus une par lot) ; l'API ne filtre pas par lot. */
export async function getMiseEnStockDuLot(lotId: number) {
	const stocks = await getStockHistory();
	return stocks.find((stock) => stock.id_lot === lotId) ?? null;
}

export async function getStockDetail(stockId: string) {
	return apiRequest<StockRecord>(
		`/api/v1/stocks/${encodeURIComponent(stockId)}/`,
	);
}

export async function getStockFormOptions() {
	const [lotsResponse, basinsResponse, treatmentsResponse] = await Promise.all([
		apiRequest<ApiListResponse<StockLot>>("/api/v1/lots/"),
		apiRequest<ApiListResponse<StockBassin>>(
			"/api/v1/bassins/?categorie=STOCKS&statut=ACTIF",
		),
		apiRequest<ApiListResponse<StockTreatment>>("/api/v1/traitement/"),
	]);

	return {
		lots: listResults(lotsResponse),
		basins: listResults(basinsResponse).filter(
			(basin) => basin.categorie === "STOCKS" && basin.statut === "ACTIF",
		),
		treatments: listResults(treatmentsResponse),
	};
}

/**
 * Corps de `POST /api/v1/stocks/` (guide § 4.3) : les hapas sont obligatoires, chacun avec sa destination.
 * La finalité n'est plus envoyée : le backend la calcule.
 */
export type StockPayload = {
	id_lot: number;
	id_bassin: number;
	date_mise_en_stock: string;
	justification_ecart: string;
	observation: string;
	hapas: { id_hapa: number; effectif_entrant: number; destination: DestinationHapa }[];
};

export async function createStock(payload: StockPayload) {
	return apiRequest<StockRecord>("/api/v1/stocks/", {
		method: "POST",
		body: JSON.stringify(payload),
	});
}

/** Aperçu de la clôture manuelle d'un lot 100 % vente (lecture seule, tous les rôles). */
export type ApercuClotureStock = {
	cloturable: boolean;
	raison_refus: string;
	effectif_restant: number;
	lignes: { id_hapa: number; nom_hapa: string; effectif: number }[];
	stade: string;
};

export type ClotureStock = { id_lot: number; reference_lot: string; stade: "CLOTUREE" | string };

export function apercuClotureStock(stockId: number) {
	return apiRequest<ApercuClotureStock>(`/api/v1/stocks/${stockId}/apercu-cloture/`);
}

/** A et D : clôture un lot 100 % vente dont les hapas vente sont vides ; 400 sur `id_lot` sinon. */
export function cloturerStock(stockId: number) {
	return apiRequest<ClotureStock>(`/api/v1/stocks/${stockId}/cloturer/`, { method: "POST" });
}
