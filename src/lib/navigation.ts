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

/** Menu latéral Production, dans l'ordre du cycle de vie ; chaque lien est encore filtré par `peutOuvrir`. */
export const NAVIGATION_PRODUCTION: (LienNavigation & { icon: string })[] = [
	{ label: "Reproduction", href: "/production/reproduction", icon: "♡" },
	{ label: "Écloserie", href: "/production/ecloserie", icon: "◯" },
	{ label: "Lots", href: "/production/lots", icon: "▤" },
	{ label: "Traitement", href: "/production/traitement", icon: "✣" },
	{ label: "Stocks", href: "/production/stock", icon: "▣" },
	{ label: "Grossissements", href: "/production/grossissement", icon: "↟" },
	{ label: "Paramètres environnementaux", href: "/environnement", icon: "≈" },
];

/** Lien de menu le plus précis qui contient la page. */
function lienParent(pathname: string): { lien: LienNavigation; production: boolean } | null {
	const rubriqueProduction = NAVIGATION_PRODUCTION.find((lien) => lienActif(pathname, lien.href));
	if (rubriqueProduction) return { lien: rubriqueProduction, production: true };
	const onglet = NAVIGATION_PRINCIPALE.find((lien) => lienActif(pathname, lien.href));
	return onglet ? { lien: onglet, production: false } : null;
}

/** Libellé au-dessus du titre : la rubrique du menu (« Production · Lots », « Bassins »…). */
export function rubrique(pathname: string): string | null {
	const parent = lienParent(pathname);
	if (!parent) return null;
	return parent.production ? `Production · ${parent.lien.label}` : parent.lien.label;
}

/** Fiche ou formulaire : lien vers la liste de sa rubrique ; aucun sur la liste elle-même. */
export function lienRetour(pathname: string): LienNavigation | null {
	const parent = lienParent(pathname);
	if (!parent || pathname === parent.lien.href) return null;
	return { href: parent.lien.href, label: parent.lien.label };
}
