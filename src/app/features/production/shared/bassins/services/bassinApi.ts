import { apiRequest } from "@/lib/apiClient";
import { listResults } from "@/lib/formatters";
import type { BassinPayload, BassinRecord, HapaRecord } from "@/app/features/production/shared/bassins/types/bassin.types";

type ApiListResponse<T> = T[] | { results: T[] };

const BASSINS = "/api/v1/bassins/";

export async function getBassins() {
	return listResults(await apiRequest<ApiListResponse<BassinRecord>>(BASSINS));
}

export function getBassin(id: string | number) {
	return apiRequest<BassinRecord>(`${BASSINS}${encodeURIComponent(String(id))}/`);
}

/** Création (A, D) avec les hapas imbriqués. */
export function creerBassin(payload: BassinPayload) {
	return apiRequest<BassinRecord>(BASSINS, { method: "POST", body: JSON.stringify(payload) });
}

/** Modification (A, D) : référence, capacité, statut (INACTIF désactive aussi les hapas). */
export function modifierBassin(id: number, payload: Partial<Pick<BassinRecord, "reference" | "capacity" | "statut">>) {
	return apiRequest<BassinRecord>(`${BASSINS}${id}/`, { method: "PATCH", body: JSON.stringify(payload) });
}

/** Ajout d'un hapa à un bassin existant (A, D). */
export function creerHapa(payload: { bassin: number; nom: string }) {
	return apiRequest<HapaRecord>(`${BASSINS}hapas/`, { method: "POST", body: JSON.stringify(payload) });
}

/** Renommage ou activation d'un hapa (A, D). */
export function modifierHapa(id: number, payload: { nom?: string; actif?: boolean }) {
	return apiRequest<HapaRecord>(`${BASSINS}hapas/${id}/`, { method: "PATCH", body: JSON.stringify(payload) });
}
