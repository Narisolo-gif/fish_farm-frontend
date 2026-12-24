import { listResults } from "@/lib/formatters";
import { apiRequest } from "@/lib/apiClient";
import {
	computeLotEffectif,
	type LotCreatePayload,
	type LotEspece,
	type LotRecord,
	type LotUpdatePayload,
} from "@/app/features/production/lots/types/lot.types";
import type { MouvementEffectif } from "@/app/features/production/shared/mortalite-ui/types/mortalite.types";
import { getEclosions } from "@/app/features/production/ecloserie/services/ecloserieApi";
import {
	getPontes,
	getReproductions,
} from "@/app/features/production/reproduction/services/reproductionApi";
import type { ApiEclosionRecord } from "@/app/features/production/ecloserie/data/ecloserieData";

type ApiListResponse<T> = T[] | { results: T[] };

export type EclosionDisponible = ApiEclosionRecord & { espece: LotEspece };

function lotUrl(lotId: number | string) {
	return `/api/v1/lots/${encodeURIComponent(String(lotId))}/`;
}

export async function getLots() {
	return listResults(
		await apiRequest<ApiListResponse<LotRecord>>("/api/v1/lots/"),
	);
}

export async function getLot(lotId: number | string) {
	return apiRequest<LotRecord>(lotUrl(lotId));
}

/**
 * L'API des mouvements ne filtre pas par lot : on récupère le registre et on filtre sur `lot_origine`
 * (voir `computeLotEffectif`).
 */
export async function getLotEffectif(lot: Pick<LotRecord, "id" | "quantite_initiale">) {
	const mouvements = listResults(
		await apiRequest<ApiListResponse<MouvementEffectif>>("/api/v1/effectifs/"),
	);
	return computeLotEffectif(lot, mouvements);
}

/** Éclosions actives dont une partie des alevins reste disponible pour un lot. */
export async function getAvailableEclosions() {
	const candidates = (await getEclosions()).filter(
		(eclosion) => eclosion.statut === "ACTIF" && eclosion.quantite_alevins_disponible > 0,
	);
	if (candidates.length === 0) return [];

	const [pontes, reproductions] = await Promise.all([getPontes(), getReproductions()]);
	const ponteByReference = new Map(pontes.map((ponte) => [ponte.reference, ponte]));
	const reproductionById = new Map(reproductions.map((reproduction) => [reproduction.id, reproduction]));

	return candidates.map((eclosion) => {
		const ponte = ponteByReference.get(eclosion.reference_ponte);
		const reproduction = ponte ? reproductionById.get(ponte.reproduction) : undefined;
		if (!reproduction) {
			throw new Error(`Impossible de déterminer l'espèce de l'éclosion ${eclosion.reference}.`);
		}
		return { ...eclosion, espece: reproduction.espece };
	});
}

export async function createLot(payload: LotCreatePayload) {
	return apiRequest<LotRecord>("/api/v1/lots/", {
		method: "POST",
		body: JSON.stringify(payload),
	});
}

export async function updateLot(lotId: number | string, payload: LotUpdatePayload) {
	return apiRequest<LotRecord>(lotUrl(lotId), {
		method: "PATCH",
		body: JSON.stringify(payload),
	});
}

export async function deleteLot(lotId: number | string) {
	await apiRequest<null>(lotUrl(lotId), { method: "DELETE" });
}
