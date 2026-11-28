import { apiRequest } from "@/lib/apiClient";
import { listResults } from "@/lib/formatters";
import type {
	ApercuClotureLot,
	ExplicationAlerte,
	HistoriqueCloture,
	LotGrossissementRecord,
	SuiviLot,
} from "@/app/features/production/grossissements/types/grossissement.types";

type ApiListResponse<T> = T[] | { results: T[] };

const LOTS_GROSSISSEMENT = "/api/v1/grossissement/lots-grossissement/";

export type FiltresLots = {
	statut?: "ACTIF" | "CLOTURE" | "";
	espece?: string;
	bassin?: number | null;
	date_min?: string;
	date_max?: string;
};

function query(params: Record<string, string | number | null | undefined>) {
	const search = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value !== null && value !== undefined && value !== "") search.set(key, String(value));
	}
	const text = search.toString();
	return text ? `?${text}` : "";
}

export async function getLotsGrossissement(filtres: FiltresLots = {}) {
	return listResults(await apiRequest<ApiListResponse<LotGrossissementRecord>>(`${LOTS_GROSSISSEMENT}${query(filtres)}`));
}

export function getLotGrossissement(id: string | number) {
	return apiRequest<LotGrossissementRecord>(`${LOTS_GROSSISSEMENT}${encodeURIComponent(String(id))}/`);
}

/** Formulaire de clôture en lecture seule (guide § 4.7) : rien n'est écrit. */
export function getApercuClotureLot(id: number) {
	return apiRequest<ApercuClotureLot>(`${LOTS_GROSSISSEMENT}${id}/apercu-cloture/`);
}

export function cloturerLot(id: number, observation = "") {
	const texte = observation.trim();
	return apiRequest<LotGrossissementRecord & { message: string }>(`${LOTS_GROSSISSEMENT}${id}/cloturer/`, {
		method: "POST",
		body: JSON.stringify(texte ? { observation: texte } : {}),
	});
}

/** Évacuation du bassin après la clôture : sortie de l'effectif final. */
export function evacuer(id: number) {
	return apiRequest<LotGrossissementRecord & { message: string }>(`${LOTS_GROSSISSEMENT}${id}/evacuer/`, {
		method: "POST",
		body: JSON.stringify({}),
	});
}

/** Suivi : lots en cours ; historique : lots clôturés. La page impose le statut, l'utilisateur filtre le reste. */
export function filtresLots(statut: "ACTIF" | "CLOTURE", saisie: FiltresLots): FiltresLots {
	return { ...saisie, statut };
}

/** Lots clôturés, du plus récent au plus ancien ; `date_min` et `date_max` portent sur la date de clôture. */
export async function getHistoriqueClotures(filtres: Omit<FiltresLots, "statut"> = {}) {
	return listResults(
		await apiRequest<ApiListResponse<HistoriqueCloture>>(`${LOTS_GROSSISSEMENT}historique-clotures/${query(filtres)}`),
	);
}

/** Suivi de cycle d'un lot (onglet Dashboard) : lu tel quel, aucun indicateur recalculé. */
export function getSuivi(id: number) {
	return apiRequest<SuiviLot>(`${LOTS_GROSSISSEMENT}${id}/suivi/`);
}

/** Explication d'une alerte du suivi par l'IA (quelques secondes, jusqu'à ~45 s). Chaque appel coûte un appel au LLM. */
export function expliquerAlerte(idLot: number, codeAlerte: string) {
	return apiRequest<ExplicationAlerte>(`${LOTS_GROSSISSEMENT}${idLot}/expliquer-alerte/`, {
		method: "POST",
		body: JSON.stringify({ code_alerte: codeAlerte }),
	});
}
