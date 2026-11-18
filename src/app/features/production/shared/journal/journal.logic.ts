/**
 * Actions proposées dans un journal de terrain (mortalités et pertes, provende).
 * Saisie : A, D, E ; annulation : A, D. Corriger = annuler puis ressaisir, donc les deux droits.
 * Un journal en lecture seule (opération clôturée) n'offre aucune action.
 */
export function actionsJournal({
	peutSaisir,
	peutAnnuler,
	readOnly,
}: {
	peutSaisir: boolean;
	peutAnnuler: boolean;
	readOnly: boolean;
}): { saisir: boolean; corriger: boolean; annuler: boolean } {
	if (readOnly) return { saisir: false, corriger: false, annuler: false };
	return { saisir: peutSaisir, corriger: peutSaisir && peutAnnuler, annuler: peutAnnuler };
}
