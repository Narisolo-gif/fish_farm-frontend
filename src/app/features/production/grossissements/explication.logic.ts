import { ApiError } from "@/lib/apiClient";
import type { AnalyseAlerte } from "@/app/features/production/grossissements/types/grossissement.types";

/**
 * Bouton « Expliquer l'alerte » (tâche 4.1) : l'utilisateur ne tape rien, il demande l'explication
 * d'une alerte affichée. Le suivi reste utilisable si l'IA est indisponible.
 */

/** État de l'explication d'une alerte, gardé en mémoire le temps de la visite (jamais enregistré). */
export type EtatExplication =
	| { statut: "chargement" }
	| { statut: "succes"; analyse: AnalyseAlerte }
	| { statut: "erreur"; message: string };

const MESSAGES = {
	400: "Cette alerte ne peut pas être expliquée. Rechargez le suivi du lot.",
	404: "Cette alerte n'existe plus pour ce lot. Rechargez le suivi du lot.",
	429: "Trop de demandes d'explication en peu de temps. Patientez une minute, puis réessayez.",
	503: "L'analyse IA n'est pas disponible pour le moment. Réessayez plus tard.",
	serveur: "L'analyse IA n'a pas pu être obtenue. Réessayez plus tard.",
	reseau: "Impossible de joindre le serveur. Vérifiez la connexion, puis réessayez.",
};

/**
 * Message affiché quand l'explication échoue, toujours en français simple.
 * Le `detail` du backend est repris pour 404 et 503 (rédigé en français) ; pas pour 400
 * (détail technique) ni 429 (texte anglais de DRF).
 */
export function messageErreurExplication(erreur: unknown): string {
	if (!(erreur instanceof ApiError)) return MESSAGES.reseau;
	switch (erreur.status) {
		case 400:
			return MESSAGES[400];
		case 404:
			return erreur.generalMessage || MESSAGES[404];
		case 429:
			return MESSAGES[429];
		case 503:
			return erreur.generalMessage || MESSAGES[503];
		case 403:
			return erreur.generalMessage || erreur.message;
		default:
			return MESSAGES.serveur;
	}
}

/**
 * Faut-il appeler le backend ? Jamais pendant une demande en cours (une seule à la fois) ;
 * pas si l'alerte est déjà expliquée, sauf « Régénérer » ; oui après un échec.
 */
export function doitDemanderExplication(etat: EtatExplication | undefined, regenerer: boolean): boolean {
	if (!etat) return true;
	if (etat.statut === "chargement") return false;
	if (etat.statut === "succes") return regenerer;
	return true;
}
