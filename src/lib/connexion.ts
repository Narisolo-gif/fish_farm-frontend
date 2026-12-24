/**
 * Connexion : `/login` est l'entrée de l'application. Un utilisateur non connecté, ou dont la session
 * a expiré, y est renvoyé avec un motif (message d'invitation) et la page à retrouver après reconnexion.
 */
import { peutOuvrir } from "./acces";
import { pageAccueil } from "./accueil";

export type RaisonConnexion = "session-expiree" | "non-connecte" | "deconnexion" | "mot-de-passe-change";

const MESSAGES: Record<RaisonConnexion, string> = {
	"session-expiree": "Votre session a expiré. Veuillez vous reconnecter.",
	"non-connecte": "Veuillez vous connecter pour accéder à l'application.",
	deconnexion: "Vous êtes déconnecté.",
	"mot-de-passe-change": "Votre mot de passe a été modifié. Veuillez vous reconnecter.",
};

/** Chemin interne utile à retrouver : commence par un seul « / », ni la racine, ni la connexion, ni le changement de mot de passe. */
function cheminInterne(chemin: string | undefined | null): chemin is string {
	return Boolean(chemin) && chemin!.startsWith("/") && !chemin!.startsWith("//") && chemin !== "/" && !chemin!.startsWith("/login") && chemin !== "/change-password";
}

export function urlConnexion(raison: RaisonConnexion, chemin?: string | null): string {
	const params = new URLSearchParams({ raison });
	if (cheminInterne(chemin)) params.set("suite", chemin);
	return `/login?${params.toString()}`;
}

export function messageConnexion(raison: string | undefined | null): string | null {
	return raison && raison in MESSAGES ? MESSAGES[raison as RaisonConnexion] : null;
}

/** Après connexion : la page demandée si le rôle y a droit, sinon l'accueil du rôle ; mot de passe à changer d'abord. */
export function destinationApresConnexion({
	suite,
	role,
	mustChangePassword,
}: {
	suite: string | undefined | null;
	role: string | null;
	mustChangePassword: boolean;
}): string {
	if (mustChangePassword) return pageAccueil(role, true);
	if (cheminInterne(suite) && peutOuvrir(role, suite)) return suite;
	return pageAccueil(role, false);
}

/**
 * Motifs où l'ancienne session ne doit pas être reprise : la page de connexion la ferme.
 * La fermer là, et non sur la page quittée, évite que la garde d'accès de cette page
 * ne renvoie d'abord vers la connexion avec le motif « non connecté ».
 */
export function fermeLaSession(raison: string | undefined | null): boolean {
	return raison === "mot-de-passe-change" || raison === "deconnexion";
}
