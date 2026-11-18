import { apiRequest } from "@/lib/apiClient";
import { listResults } from "@/lib/formatters";
import type { ApiEclosionRecord } from "@/app/features/production/ecloserie/data/ecloserieData";

const ECLOSERIE = "/api/v1/ecloserie/";

export type EclosionInput = {
	reference: string;
	reference_ponte: string;
	date_eclosion: string;
	quantite_oeufs_eclos: number | null;
	quantite_alevins_obtenu: number;
	observation: string;
};

export async function getEclosions(): Promise<ApiEclosionRecord[]> {
	return listResults(await apiRequest<ApiEclosionRecord[] | { results: ApiEclosionRecord[] }>(ECLOSERIE));
}

export function createEclosion(payload: EclosionInput): Promise<ApiEclosionRecord> {
	return apiRequest<ApiEclosionRecord>(ECLOSERIE, { method: "POST", body: JSON.stringify(payload) });
}
