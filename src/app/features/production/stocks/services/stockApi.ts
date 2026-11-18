import { listResults } from "@/lib/formatters";
import { apiRequest } from "@/lib/apiClient";

export type StockHapa = {
	id_hapa: number;
	nom_hapa: string;
	effectif_entrant: number;
};

/** `MiseEnStock.Finalite` : obligatoire à la création, non modifiable ensuite. */
export type FinaliteStock = "GROSSISSEMENT" | "VENTE";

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

/** Corps de `POST /api/v1/stocks/` (guide § 4.3) : les hapas sont obligatoires. */
export type StockPayload = {
	id_lot: number;
	id_bassin: number;
	finalite: FinaliteStock;
	date_mise_en_stock: string;
	justification_ecart: string;
	observation: string;
	hapas: { id_hapa: number; effectif_entrant: number }[];
};

export async function createStock(payload: StockPayload) {
	return apiRequest<StockRecord>("/api/v1/stocks/", {
		method: "POST",
		body: JSON.stringify(payload),
	});
}
