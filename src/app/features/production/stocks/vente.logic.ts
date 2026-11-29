/**
 * Règles d'affichage de la sortie vente (guide § 4.3). Le backend reste l'autorité :
 * ces fonctions servent seulement à guider la saisie.
 */

/**
 * Stocks proposés à la vente : au moins un hapa « vente » (finalité VENTE ou MIXTE) et lot
 * pas encore clôturé. Un lot mixte parti au grossissement garde ses hapas vente en stock.
 */
export function stocksVendables<S extends { id_lot: number; finalite: string | null }>(
	stocks: S[],
	lots: { id: number; stade: string }[],
): S[] {
	const ouverts = new Set(
		lots.filter((lot) => lot.stade === "EN_STOCK" || lot.stade === "EN_GROSSISSEMENT").map((lot) => lot.id),
	);
	return stocks.filter(
		(stock) => (stock.finalite === "VENTE" || stock.finalite === "MIXTE") && ouverts.has(stock.id_lot),
	);
}

export type LigneVente = {
	id_hapa: number;
	nom_hapa: string;
	effectif: number;
	/** Quantité saisie valide, `null` si vide ou invalide. */
	quantite: number | null;
	/** Effectif restant dans le hapa après la vente. */
	reste: number;
	libere: boolean;
	/** « Hapa libéré » ou « Reste N en stock ». */
	etat: string;
	erreur: string | null;
};

/**
 * Lignes de l'aperçu + quantités saisies → état de chaque hapa, total vendu, hapas libérés,
 * corps à envoyer (sans les quantités vides ou nulles) et validité du formulaire.
 */
export function venteLignes(
	apercu: { id_hapa: number; nom_hapa: string; effectif: number }[],
	saisies: Record<number, string>,
) {
	const lignes: LigneVente[] = apercu.map((hapa) => {
		const texte = saisies[hapa.id_hapa]?.trim() ?? "";
		const valeur = texte === "" ? null : Number(texte);
		let erreur: string | null = null;
		if (valeur !== null && (!Number.isInteger(valeur) || valeur < 0)) {
			erreur = "Saisissez un nombre entier positif.";
		} else if (valeur !== null && valeur > hapa.effectif) {
			erreur = `La quantité dépasse l'effectif du hapa (${hapa.effectif.toLocaleString("fr-FR")}).`;
		}
		const quantite = erreur === null ? valeur : null;
		const reste = hapa.effectif - (quantite ?? 0);
		return {
			...hapa,
			quantite,
			reste,
			libere: reste === 0,
			etat: reste === 0 ? "Hapa libéré" : `Reste ${reste.toLocaleString("fr-FR")} en stock`,
			erreur,
		};
	});
	const corps = lignes.flatMap((ligne) =>
		ligne.quantite ? [{ id_hapa: ligne.id_hapa, quantite: ligne.quantite }] : [],
	);
	return {
		lignes,
		total: corps.reduce((somme, ligne) => somme + ligne.quantite, 0),
		liberes: lignes.filter((ligne) => ligne.libere).length,
		corps,
		valide: corps.length > 0 && lignes.every((ligne) => ligne.erreur === null),
	};
}

/**
 * Date de vente saisie (AAAA-MM-JJ) → `date_sortie` envoyée. Vide ou aujourd'hui : rien
 * (le serveur prend l'heure courante) ; un autre jour : midi, avec le décalage de Madagascar.
 */
export function dateSortieVente(date: string, aujourdhui: string): string | undefined {
	if (!date || date === aujourdhui) return undefined;
	return `${date}T12:00:00+03:00`;
}
