import { apiRequest } from "@/lib/apiClient";
import { listResults } from "@/lib/formatters";
import type { EnvironmentalBasin } from "@/app/features/production/shared/environnement/types/environment.types";
import type {
	PonteInput,
	PonteRecord,
	ReproductionInput,
	ReproductionRecord,
} from "@/app/features/production/reproduction/types/reproduction.types";

type Liste<T> = T[] | { results: T[] };

const REPRODUCTIONS = "/api/v1/reproduction/reproductions/";
const PONTES = "/api/v1/reproduction/pontes/";

export async function getBassinsReproduction(): Promise<EnvironmentalBasin[]> {
	return listResults(await apiRequest<Liste<EnvironmentalBasin>>("/api/v1/bassins/?categorie=REPRODUCTION"));
}

export async function getReproductions(): Promise<ReproductionRecord[]> {
	return listResults(await apiRequest<Liste<ReproductionRecord>>(REPRODUCTIONS));
}

export function createReproduction(payload: ReproductionInput): Promise<ReproductionRecord> {
	return apiRequest<ReproductionRecord>(REPRODUCTIONS, { method: "POST", body: JSON.stringify(payload) });
}

export async function getPontes(): Promise<PonteRecord[]> {
	return listResults(await apiRequest<Liste<PonteRecord>>(PONTES));
}

/** Le backend rattache la ponte à la reproduction active du bassin. */
export function createPonte(payload: PonteInput): Promise<PonteRecord> {
	return apiRequest<PonteRecord>(PONTES, { method: "POST", body: JSON.stringify(payload) });
}
