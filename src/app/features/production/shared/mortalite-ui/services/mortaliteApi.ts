import { listResults } from "@/lib/formatters";
import { apiRequest } from "@/lib/apiClient";
import type {
	EvenementMortalitePerte,
	EvenementPayload,
	MouvementEffectif,
	Referentiel,
} from "@/app/features/production/shared/mortalite-ui/types/mortalite.types";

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

const EVENEMENTS = "/api/v1/effectifs/evenements-mortalite-perte/";

export type FiltresEvenements = { bassin?: number; lot?: number; date_min?: string };

export function getEvenements(filters: FiltresEvenements) {
	return getList<EvenementMortalitePerte>(`${EVENEMENTS}${query(filters)}`);
}

/**
 * Journal d'un lot à un emplacement : le backend rattache chaque événement au lot présent à la saisie
 * (`?lot=`) ; le bassin écarte les événements du même lot ailleurs (ex. : traitement vu depuis le stock).
 * Sans lot, journal du bassin depuis `dateMin`.
 */
export function filtresEvenements({
	bassinId,
	lotId,
	dateMin,
}: {
	bassinId: number;
	lotId: number | null;
	dateMin: string | null;
}): FiltresEvenements {
	if (lotId !== null) {
		return { bassin: bassinId, lot: lotId };
	}
	return dateMin ? { bassin: bassinId, date_min: dateMin } : { bassin: bassinId };
}

export function getCauses() {
	return getList<Referentiel>("/api/v1/effectifs/causes-mortalite/?actif=true");
}

export function getCategories() {
	return getList<Referentiel>("/api/v1/effectifs/categories-perte/?actif=true");
}

export function createEvenement(payload: EvenementPayload) {
	return apiRequest<EvenementMortalitePerte>(EVENEMENTS, {
		method: "POST",
		body: JSON.stringify(payload),
	});
}

export function annulerEvenement(id: number, motif: string) {
	return apiRequest<EvenementMortalitePerte>(`${EVENEMENTS}${id}/annuler/`, {
		method: "POST",
		body: JSON.stringify({ motif }),
	});
}

export class CorrectionPartielleError extends Error {
	cause: unknown;
	constructor(cause: unknown) {
		super(
			`L'événement d'origine a été annulé, mais la nouvelle saisie a échoué : ${
				cause instanceof Error ? cause.message : "erreur inconnue"
			} Corrigez le formulaire puis enregistrez-le comme nouvel événement.`,
		);
		this.name = "CorrectionPartielleError";
		this.cause = cause;
	}
}

/**
 * Le backend interdit la modification d'un événement : on l'annule (motif obligatoire)
 * puis on enregistre la version corrigée. L'annulation passe en premier pour libérer
 * l'effectif contrôlé par le backend à la création.
 */
export async function corrigerEvenement(id: number, motif: string, payload: EvenementPayload) {
	await annulerEvenement(id, motif);
	try {
		return await createEvenement(payload);
	} catch (error) {
		throw new CorrectionPartielleError(error);
	}
}

export function getMouvements(filters: { bassin: number }) {
	return getList<MouvementEffectif>(`/api/v1/effectifs/${query(filters)}`);
}
