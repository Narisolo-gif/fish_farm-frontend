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
