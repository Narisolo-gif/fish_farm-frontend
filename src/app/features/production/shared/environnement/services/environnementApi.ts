import { apiRequest } from "@/lib/apiClient";
import { listResults } from "@/lib/formatters";
import type {
	ApiListResponse,
	EnvironmentalBasin,
	EnvironmentalMeasurement,
	EnvironmentalMeasurementInput,
} from "@/app/features/production/shared/environnement/types/environment.types";

const ENVIRONNEMENT = "/api/v1/environnement/";

export async function getBassinsEnvironnement() {
	return listResults(await apiRequest<ApiListResponse<EnvironmentalBasin>>("/api/v1/bassins/"));
}

export async function getMesures({ bassin }: { bassin?: number | null }) {
	const suffixe = bassin ? `?bassin=${encodeURIComponent(String(bassin))}` : "";
	return listResults(await apiRequest<ApiListResponse<EnvironmentalMeasurement>>(`${ENVIRONNEMENT}${suffixe}`));
}

/** Dernière mesure de chaque bassin. */
export async function getDernieresMesures() {
	return listResults(await apiRequest<ApiListResponse<EnvironmentalMeasurement>>(`${ENVIRONNEMENT}latest/`));
}

/** Saisie : A, D, E. */
export function creerMesure(payload: EnvironmentalMeasurementInput) {
	return apiRequest<EnvironmentalMeasurement>(ENVIRONNEMENT, { method: "POST", body: JSON.stringify(payload) });
}

/** Modification : A, D. */
export function modifierMesure(id: number, payload: Partial<EnvironmentalMeasurementInput>) {
	return apiRequest<EnvironmentalMeasurement>(`${ENVIRONNEMENT}${id}/`, { method: "PATCH", body: JSON.stringify(payload) });
}

/** Suppression : A, D. */
export function supprimerMesure(id: number) {
	return apiRequest<void>(`${ENVIRONNEMENT}${id}/`, { method: "DELETE" });
}
