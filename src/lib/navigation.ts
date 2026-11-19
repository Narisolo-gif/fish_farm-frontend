/** Navigation de l'application : liens du menu principal, lien actif, menu latéral Production. */

export type LienNavigation = { label: string; href: string };

/** Menu du haut ; chaque lien est encore filtré par `peutOuvrir`. Le Dashboard (maquette) n'y figure pas. */
export const NAVIGATION_PRINCIPALE: LienNavigation[] = [
	{ label: "Production", href: "/production" },
	{ label: "Bassins", href: "/bassins" },
	{ label: "Provenderies", href: "/provende" },
	{ label: "Utilisateurs", href: "/utilisateurs" },
];

/** Vrai si `pathname` est la page du lien ou l'une de ses pages enfants. */
export function lienActif(pathname: string, href: string): boolean {
	return pathname === href || pathname.startsWith(`${href}/`);
}

/** Le menu latéral Production n'a de sens que sur les écrans de production. */
export function afficheMenuProduction(pathname: string): boolean {
	return lienActif(pathname, "/production") || lienActif(pathname, "/environnement");
}

/** Onglet du menu du haut : « Production » couvre tout ce qui a le menu latéral Production. */
export function ongletActif(pathname: string, href: string): boolean {
	return href === "/production" ? afficheMenuProduction(pathname) : lienActif(pathname, href);
}
