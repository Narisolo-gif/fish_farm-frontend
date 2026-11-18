import { listResults } from "@/lib/formatters";
import { apiRequest } from "@/lib/apiClient";
import { type ApiListResponse } from "@/app/features/production/stocks/services/stockApi";
import type { SortieStock } from "@/app/features/production/stocks/types/sortieStock.types";

/**
 * Sorties de stock vers le grossissement. Elles sont créées par l'écran de sortie du grossissement
 * (guide § 4.7), sans brouillon : ici, on ne fait que les lire et les annuler.
 */
const SORTIES = "/api/v1/effectifs/sorties-stock/";

export async function getSortiesDuLot(lotId: number) {
	return listResults(
		await apiRequest<ApiListResponse<SortieStock>>(`${SORTIES}?lot=${lotId}`),
	);
}

/** A et D, correction d'erreur ; refusée dès que le lot de grossissement a une pesée ou est clôturé. */
export function annulerSortie(id: number, motif: string) {
	return apiRequest<SortieStock>(`${SORTIES}${id}/annuler/`, {
		method: "POST",
		body: JSON.stringify({ motif }),
	});
}
