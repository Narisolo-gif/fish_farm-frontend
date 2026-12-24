import { apiRequest } from "@/lib/apiClient";
import { listResults } from "@/lib/formatters";
import type {
	ApercuClotureTraitement,
	ClotureTraitementResultat,
	EtatDuree,
	OptionBassin,
	OptionLot,
	OptionProvende,
	OptionTypeProvende,
	TraitementDetailData,
	TraitementPayload,
} from "@/app/features/production/traitement/types/traitement.types";

type Liste<T> = T[] | { results: T[] };

const TRAITEMENTS = "/api/v1/traitement/";

function traitementUrl(id: number | string) {
	return `${TRAITEMENTS}${encodeURIComponent(String(id))}/`;
}

/** Liste des traitements ; `etat_duree` filtre côté serveur (valeur inconnue : 400). */
export async function getTraitements<T = TraitementDetailData>(filtres: { etat_duree?: EtatDuree } = {}): Promise<T[]> {
	const parametre = filtres.etat_duree ? `?etat_duree=${encodeURIComponent(filtres.etat_duree)}` : "";
	return listResults(await apiRequest<Liste<T>>(`${TRAITEMENTS}${parametre}`));
}

export function getTraitement(id: number | string): Promise<TraitementDetailData> {
	return apiRequest<TraitementDetailData>(traitementUrl(id));
}

export function createTraitement(payload: TraitementPayload): Promise<{ id: number }> {
	return apiRequest<{ id: number }>(TRAITEMENTS, { method: "POST", body: JSON.stringify(payload) });
}

/** Aperçu de la clôture à une date donnée (aujourd'hui côté serveur si absente). */
export function getApercuCloture(id: number | string, dateCloture?: string): Promise<ApercuClotureTraitement> {
	const parametre = dateCloture ? `?date_cloture=${encodeURIComponent(dateCloture)}` : "";
	return apiRequest<ApercuClotureTraitement>(`${traitementUrl(id)}apercu-cloture/${parametre}`);
}

export function cloturerTraitement(id: number | string, dateCloture?: string): Promise<ClotureTraitementResultat> {
	return apiRequest<ClotureTraitementResultat>(`${traitementUrl(id)}cloturer/`, {
		method: "POST",
		body: JSON.stringify(dateCloture ? { date_cloture: dateCloture } : {}),
	});
}

type DonneesOuverture = {
	lots: OptionLot[];
	bassins: OptionBassin[];
	provendes: OptionProvende[];
	types: OptionTypeProvende[];
	traitements: { id_lot: number }[];
};

/**
 * Choix proposés à l'ouverture : lots créés, à traiter et sans traitement existant ;
 * bassins de traitement actifs ; provendes de type TRAITEMENT.
 */
export function optionsOuverture({ lots, bassins, provendes, types, traitements }: DonneesOuverture) {
	const typeTraitement = types.find((type) => type.type === "TRAITEMENT")?.id;
	const lotsTraites = new Set(traitements.map((traitement) => traitement.id_lot));
	return {
		lots: lots.filter(
			(lot) => lot.stade === "CREEE" && lot.parcours_production !== "SANS_TRAITEMENT" && !lotsTraites.has(lot.id),
		),
		bassins: bassins.filter((bassin) => bassin.categorie === "TRAITEMENT" && bassin.statut === "ACTIF"),
		provendes:
			typeTraitement === undefined ? [] : provendes.filter((provende) => provende.type_provende === typeTraitement),
	};
}

/** Charge et filtre les choix du formulaire d'ouverture. */
export async function getOptionsOuverture() {
	const [lots, bassins, provendes, types, traitements] = await Promise.all([
		apiRequest<Liste<OptionLot>>("/api/v1/lots/"),
		apiRequest<Liste<OptionBassin>>("/api/v1/bassins/?categorie=TRAITEMENT&statut=ACTIF"),
		apiRequest<Liste<OptionProvende>>("/api/v1/provende/"),
		apiRequest<Liste<OptionTypeProvende>>("/api/v1/provende/types/"),
		apiRequest<Liste<{ id_lot: number }>>(TRAITEMENTS),
	]);
	return optionsOuverture({
		lots: listResults(lots),
		bassins: listResults(bassins),
		provendes: listResults(provendes),
		types: listResults(types),
		traitements: listResults(traitements),
	});
}
