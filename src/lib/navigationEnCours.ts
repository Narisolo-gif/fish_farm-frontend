/**
 * Navigation en cours : vraie du clic sur un lien interne (ou d'une redirection par le code)
 * jusqu'à l'arrivée sur la nouvelle page. Sert à afficher l'icône de chargement dès le clic,
 * sans attendre que Next ait chargé (ou, en dev, compilé) la page cible.
 */

/** Filet de sécurité : l'indicateur disparaît si la page n'arrive jamais (erreur réseau). */
export const DELAI_MAXIMUM_NAVIGATION = 20_000;

let enCours = false;
let minuterie: ReturnType<typeof setTimeout> | null = null;
const abonnes = new Set<() => void>();

function changer(valeur: boolean) {
	if (minuterie) {
		clearTimeout(minuterie);
		minuterie = null;
	}
	if (valeur) minuterie = setTimeout(() => changer(false), DELAI_MAXIMUM_NAVIGATION);
	if (enCours === valeur) return;
	enCours = valeur;
	abonnes.forEach((abonne) => abonne());
}

export function demarrerNavigation() {
	changer(true);
}

export function terminerNavigation() {
	changer(false);
}

export function navigationEnCours(): boolean {
	return enCours;
}

export function surNavigation(abonne: () => void): () => void {
	abonnes.add(abonne);
	return () => {
		abonnes.delete(abonne);
	};
}

/** Vrai si ce clic ouvre une autre page de l'application dans l'onglet courant. */
export function clicDeNavigation(
	clic: { href: string | null; target: string; download: boolean; button: number; modificateur: boolean },
	ici: { origin: string; pathname: string },
): boolean {
	if (!clic.href || clic.download || clic.button !== 0 || clic.modificateur) return false;
	if (clic.target && clic.target !== "_self") return false;
	let cible: URL;
	try {
		cible = new URL(clic.href, `${ici.origin}${ici.pathname}`);
	} catch {
		return false;
	}
	return cible.origin === ici.origin && cible.pathname !== ici.pathname;
}
