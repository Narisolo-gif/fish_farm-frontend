import type { DestinationHapa, FinaliteStock } from "@/app/features/production/stocks/services/stockApi";

/**
 * Règles d'affichage de la mise en stock (guide § 4.3). Le backend reste l'autorité :
 * ces fonctions servent seulement à guider la saisie.
 */

/** Effectif de référence : effectif final du traitement clôturé, sinon quantité initiale d'un lot sans traitement. */
export function referenceEffectif(
	lot: { parcours_production: string; quantite_initiale: number },
	traitement: { effectif_final: number | null } | null,
): number | null {
	if (traitement) {
		return traitement.effectif_final;
	}
	return lot.parcours_production === "SANS_TRAITEMENT" ? lot.quantite_initiale : null;
}

/** Tout écart avec la référence exige une justification. */
export function justificationRequise(totalEntrant: number, reference: number | null): boolean {
	return reference !== null && totalEntrant !== reference;
}

/** La mise en stock ne précède pas la clôture du traitement (comparaison au jour). */
export function dateMinimale(traitement: { date_cloture: string | null } | null): string | null {
	return traitement?.date_cloture ? traitement.date_cloture.slice(0, 10) : null;
}

/** Finalité déduite des destinations (comme le backend) : une seule destination, ou MIXTE ; `null` sans hapa. */
export function finaliteCalculee(destinations: DestinationHapa[]): FinaliteStock | null {
	if (destinations.length === 0) return null;
	if (destinations.every((destination) => destination === "GROSSISSEMENT")) return "GROSSISSEMENT";
	if (destinations.every((destination) => destination === "VENTE")) return "VENTE";
	return "MIXTE";
}

/** Résumé affiché pendant la saisie : total, part grossissement, part vente et finalité calculée. */
export function resumeDestinations(lignes: { effectif_entrant: number; destination: DestinationHapa }[]) {
	const somme = (destination: DestinationHapa) =>
		lignes
			.filter((ligne) => ligne.destination === destination)
			.reduce((total, ligne) => total + ligne.effectif_entrant, 0);
	const grossissement = somme("GROSSISSEMENT");
	const vente = somme("VENTE");
	return {
		total: grossissement + vente,
		grossissement,
		vente,
		finalite: finaliteCalculee(lignes.map((ligne) => ligne.destination)),
	};
}
