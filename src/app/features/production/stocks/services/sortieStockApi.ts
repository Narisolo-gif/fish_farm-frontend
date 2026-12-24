import { listResults } from "@/lib/formatters";
import { apiRequest } from "@/lib/apiClient";
import { type ApiListResponse } from "@/app/features/production/stocks/services/stockApi";
import type {
	ApercuVente,
	SortieStock,
	TypeSortie,
	VentePayload,
} from "@/app/features/production/stocks/types/sortieStock.types";

/**
 * Sorties de stock. Celles vers le grossissement sont créées par l'écran de sortie du grossissement
 * (guide § 4.7) ; les ventes, ici (guide § 4.3). Ensuite, on ne fait que les lire et les annuler.
 */
const SORTIES = "/api/v1/effectifs/sorties-stock/";

export async function getSortiesDuLot(lotId: number, typeSortie?: TypeSortie) {
	const filtre = typeSortie ? `&type_sortie=${typeSortie}` : "";
	return listResults(
		await apiRequest<ApiListResponse<SortieStock>>(`${SORTIES}?lot=${lotId}${filtre}`),
	);
}

/** A et D : hapas « vente » du lot et leur effectif, pour préremplir la vente. */
export function apercuVente(lotId: number, date?: string) {
	const filtreDate = date ? `&date=${encodeURIComponent(date)}` : "";
	return apiRequest<ApercuVente>(`${SORTIES}apercu-vente/?id_lot=${lotId}${filtreDate}`);
}

/** A et D : vente depuis les hapas « vente » ; 400 sur `lignes` si une quantité dépasse l'effectif. */
export function enregistrerVente(payload: VentePayload) {
	return apiRequest<SortieStock>(`${SORTIES}vente/`, {
		method: "POST",
		body: JSON.stringify(payload),
	});
}

/** A et D, correction d'erreur ; refusée dès que le lot de grossissement a une pesée ou est clôturé. */
export function annulerSortie(id: number, motif: string) {
	return apiRequest<SortieStock>(`${SORTIES}${id}/annuler/`, {
		method: "POST",
		body: JSON.stringify({ motif }),
	});
}
