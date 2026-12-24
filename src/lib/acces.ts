/**
 * Accès aux écrans : un écran s'ouvre si et seulement si le droit API de son appel principal
 * est accordé (`can()` sur `MATRICE`). Aucune règle propre au frontend.
 * Table de référence : docs/INTEGRATION.md, « Accès aux écrans par rôle ».
 */
import { can, type Ressource } from "./permissions";

type DroitEcran = { motif: RegExp; ressource: Ressource; action: string };

const ID = "[^/]+";

/** Une ligne par route ; la première qui correspond l'emporte (routes précises avant les routes générales). */
export const DROITS_ECRANS: readonly DroitEcran[] = [
	// Accueils
	{ motif: /^\/$/, ressource: "lots", action: "list" },
	{ motif: /^\/dashboard$/, ressource: "lots", action: "list" },
	{ motif: /^\/production$/, ressource: "lots", action: "list" },
	// Compte
	{ motif: /^\/change-password$/, ressource: "utilisateurs", action: "change_password" },
	// Utilisateurs (gestion des comptes)
	{ motif: /^\/utilisateurs\/new$/, ressource: "utilisateurs", action: "create" },
	{ motif: /^\/utilisateurs$/, ressource: "utilisateurs", action: "list" },
	// Provendes (gestion du catalogue)
	{ motif: /^\/provende(\/new)?$/, ressource: "provendes", action: "create" },
	// Bassins
	{ motif: /^\/bassins\/new$/, ressource: "bassins", action: "create" },
	{ motif: /^\/bassins$/, ressource: "bassins", action: "list" },
	{ motif: new RegExp(`^/bassins/${ID}$`), ressource: "bassins", action: "retrieve" },
	// Environnement
	{ motif: /^\/environnement\/new$/, ressource: "environnement", action: "create" },
	{ motif: /^\/environnement$/, ressource: "environnement", action: "list" },
	// Production : créations et modifications
	{ motif: /^\/production\/ecloserie\/nouveau$/, ressource: "eclosions", action: "create" },
	{ motif: /^\/production\/lots\/new$/, ressource: "lots", action: "create" },
	{ motif: new RegExp(`^/production/lots/${ID}/modifier$`), ressource: "lots", action: "partial_update" },
	{ motif: /^\/production\/traitement\/nouveau$/, ressource: "traitement", action: "create" },
	{ motif: /^\/production\/stock\/nouveau$/, ressource: "stocks", action: "create" },
	{ motif: /^\/production\/grossissement\/nouveau$/, ressource: "lots_grossissement", action: "create" },
	// Production : lectures
	{ motif: /^\/production\/reproduction$/, ressource: "reproductions", action: "list" },
	{ motif: /^\/production\/ecloserie$/, ressource: "eclosions", action: "list" },
	{ motif: /^\/production\/lots$/, ressource: "lots", action: "list" },
	{ motif: new RegExp(`^/production/lots/${ID}$`), ressource: "lots", action: "retrieve" },
	{ motif: /^\/production\/traitement$/, ressource: "traitement", action: "list" },
	{ motif: new RegExp(`^/production/traitement/${ID}$`), ressource: "traitement", action: "retrieve" },
	{ motif: /^\/production\/stock$/, ressource: "stocks", action: "list" },
	{ motif: new RegExp(`^/production/stock/${ID}$`), ressource: "stocks", action: "retrieve" },
	{ motif: /^\/production\/grossissement$/, ressource: "lots_grossissement", action: "list" },
	{ motif: /^\/production\/grossissement\/suivi$/, ressource: "lots_grossissement", action: "suivi" },
	{ motif: /^\/production\/grossissement\/historique$/, ressource: "lots_grossissement", action: "historique_clotures" },
	{ motif: new RegExp(`^/production/grossissement/${ID}$`), ressource: "lots_grossissement", action: "retrieve" },
];

/** Droit API de l'écran ; `null` pour une route sans API ou inconnue (refusée). */
export function droitEcran(chemin: string): { ressource: Ressource; action: string } | null {
	const normalise = chemin.length > 1 ? chemin.replace(/\/+$/, "") : chemin;
	const ligne = DROITS_ECRANS.find(({ motif }) => motif.test(normalise));
	return ligne ? { ressource: ligne.ressource, action: ligne.action } : null;
}

/** Vrai si le rôle peut ouvrir l'écran ; refus par défaut. */
export function peutOuvrir(role: string | null | undefined, chemin: string): boolean {
	const droit = droitEcran(chemin);
	return droit !== null && can(role, droit.ressource, droit.action);
}

/** Mot de passe temporaire : tant qu'il n'est pas changé, seule la page de changement est ouverte. */
export function redirectionObligatoire(
	user: { must_change_password: boolean } | null,
	chemin: string,
): "/change-password" | null {
	return user?.must_change_password && chemin !== "/change-password" ? "/change-password" : null;
}
