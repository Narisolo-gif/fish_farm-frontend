import { listResults } from "@/lib/formatters";
import { apiRequest } from "@/lib/apiClient";
import type {
	ConsommationProvende,
	CumulProvende,
	JoursManquantsResponse,
	PeriodePayload,
	Provende,
	TotalJournalier,
	TypeProvende,
} from "@/app/features/production/shared/provende-ui/types/provende.types";

type ApiListResponse<T> = T[] | { results: T[] };

function query(params: Record<string, string | number | null | undefined>) {
	const search = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value !== null && value !== undefined && value !== "") {
			search.set(key, String(value));
		}
	}
	const text = search.toString();
	return text ? `?${text}` : "";
}

async function getList<T>(endpoint: string) {
	return listResults(await apiRequest<ApiListResponse<T>>(endpoint));
}

const CONSOMMATIONS = "/api/v1/provende/consommations-provende/";

export function getProvendes() {
	return getList<Provende>("/api/v1/provende/");
}

export function getTypesProvende() {
	return getList<TypeProvende>("/api/v1/provende/types/");
}

/** Retient une saisie dès que sa période touche [date_min, date_max]. */
export function getConsommations(filters: { bassin: number; hapa?: number; date_min?: string; date_max?: string }) {
	return getList<ConsommationProvende>(`${CONSOMMATIONS}${query(filters)}`);
}

/** Provende réellement donnée sur une période : une saisie créée par ligne, toutes ou aucune. */
export function enregistrerPeriode(payload: PeriodePayload) {
	return apiRequest<ConsommationProvende[]>(`${CONSOMMATIONS}periode/`, {
		method: "POST",
		body: JSON.stringify(payload),
	});
}

/** Total donné depuis l'ouverture du stade du lot présent, par hapa (ou pour le bassin). */
export function cumulProvende(idBassin: number) {
	return apiRequest<CumulProvende>(`${CONSOMMATIONS}cumul/${query({ id_bassin: idBassin })}`);
}

export function annulerConsommation(id: number, motif: string) {
	return apiRequest<ConsommationProvende>(`${CONSOMMATIONS}${id}/annuler/`, {
		method: "POST",
		body: JSON.stringify({ motif }),
	});
}

/** Annule toutes les lignes d'une saisie par période, avec le même motif. */
export async function annulerSaisie(ids: number[], motif: string) {
	for (const id of ids) {
		await annulerConsommation(id, motif);
	}
}

export class CorrectionPartielleError extends Error {
	cause: unknown;
	constructor(cause: unknown) {
		super(
			`La saisie d'origine a été annulée, mais la nouvelle saisie a échoué : ${
				cause instanceof Error ? cause.message : "erreur inconnue"
			} Corrigez le formulaire puis enregistrez-le comme nouvelle saisie.`,
		);
		this.name = "CorrectionPartielleError";
		this.cause = cause;
	}
}

/**
 * Le backend interdit la modification d'une saisie : on annule toutes ses lignes (motif obligatoire)
 * puis on ressaisit la période corrigée. L'annulation passe en premier : sinon la
 * nouvelle période chevaucherait l'ancienne (même provende, même hapa).
 */
export async function corrigerConsommation(ids: number[], motif: string, payload: PeriodePayload) {
	await annulerSaisie(ids, motif);
	try {
		return await enregistrerPeriode(payload);
	} catch (error) {
		throw new CorrectionPartielleError(error);
	}
}

type PeriodeFilters = { bassin: number; hapa?: number | null; date_min: string; date_max: string };

export function getTotauxJournaliers(filters: PeriodeFilters) {
	return apiRequest<TotalJournalier[]>(`${CONSOMMATIONS}totaux-journaliers/${query(filters)}`, {
	});
}

export function getJoursManquants(filters: PeriodeFilters) {
	return apiRequest<JoursManquantsResponse>(`${CONSOMMATIONS}jours-manquants/${query(filters)}`, {
	});
}

/** Corps du catalogue (`ProvendeSerializer`) : `type_provende_libelle` est en lecture seule, jamais envoyé. */
export type ProvendePayload = { type_provende: number; reference: string; date_creation: string; remarques: string };

/** Création d'une provende du catalogue (A, D). */
export function creerProvende(payload: ProvendePayload) {
	return apiRequest<Provende>("/api/v1/provende/", { method: "POST", body: JSON.stringify(payload) });
}

/** Modification (A, D) ; la référence reste unique. */
export function modifierProvende(id: number, payload: Partial<ProvendePayload>) {
	return apiRequest<Provende>(`/api/v1/provende/${id}/`, { method: "PATCH", body: JSON.stringify(payload) });
}

/** Suppression (A, D) ; refusée par le backend si la provende est déjà utilisée. */
export function supprimerProvende(id: number) {
	return apiRequest<void>(`/api/v1/provende/${id}/`, { method: "DELETE" });
}
