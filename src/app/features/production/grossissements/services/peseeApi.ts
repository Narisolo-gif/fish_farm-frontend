import { apiRequest } from "@/lib/apiClient";
import { listResults } from "@/lib/formatters";
import type { ApercuPesee, Pesee } from "@/app/features/production/grossissements/types/grossissement.types";

type ApiListResponse<T> = T[] | { results: T[] };

const PESEES = "/api/v1/grossissement/pesees/";

export type PeseePayload = {
	id_lot_grossissement: number;
	date?: string;
	nombre_poissons_peses?: number;
	poids_total_g?: string;
	observation?: string;
};

/** Correction de la dernière pesée (A, D) : la date et le lot sont figés. */
export type CorrectionPesee = { nombre_poissons_peses?: number; poids_total_g?: string; observation?: string };

export async function getPesees(filtres: { lot: number }) {
	return listResults(await apiRequest<ApiListResponse<Pesee>>(`${PESEES}?lot=${filtres.lot}`));
}

export function apercuPesee(payload: PeseePayload) {
	return apiRequest<ApercuPesee>(`${PESEES}apercu/`, { method: "POST", body: JSON.stringify(payload) });
}

export function creerPesee(payload: PeseePayload, { confirmer = false }: { confirmer?: boolean } = {}) {
	const corps = confirmer ? { ...payload, confirmer_echantillon_non_conforme: true } : payload;
	return apiRequest<Pesee>(PESEES, { method: "POST", body: JSON.stringify(corps) });
}

export function corrigerPesee(id: number, payload: CorrectionPesee, { confirmer = false }: { confirmer?: boolean } = {}) {
	const corps = confirmer ? { ...payload, confirmer_echantillon_non_conforme: true } : payload;
	return apiRequest<Pesee>(`${PESEES}${id}/`, { method: "PATCH", body: JSON.stringify(corps) });
}

export function annulerPesee(id: number, motif: string) {
	return apiRequest<Pesee>(`${PESEES}${id}/annuler/`, { method: "POST", body: JSON.stringify({ motif }) });
}
