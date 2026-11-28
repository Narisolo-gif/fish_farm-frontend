import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/apiClient";
import { doitDemanderExplication, messageErreurExplication } from "./explication.logic";

describe("messageErreurExplication", () => {
	it("404 : reprend le detail du backend (alerte disparue)", () => {
		const detail = "Cette alerte n'existe plus pour ce lot : elle a peut-être disparu depuis l'affichage. Rechargez le suivi du lot.";
		expect(messageErreurExplication(new ApiError(detail, 404, {}, detail))).toBe(detail);
	});

	it("404 sans detail : message par défaut en français", () => {
		expect(messageErreurExplication(new ApiError("", 404))).toBe("Cette alerte n'existe plus pour ce lot. Rechargez le suivi du lot.");
	});

	it("503 : reprend le detail du backend (IA indisponible)", () => {
		const detail = "L'analyse IA n'est pas disponible pour le moment. Réessayez plus tard.";
		expect(messageErreurExplication(new ApiError(detail, 503, {}, detail))).toBe(detail);
	});

	it("503 sans detail : message par défaut", () => {
		expect(messageErreurExplication(new ApiError("", 503))).toBe("L'analyse IA n'est pas disponible pour le moment. Réessayez plus tard.");
	});

	it("429 : message français fixe (le detail de DRF est en anglais)", () => {
		const erreur = new ApiError("Request was throttled.", 429, {}, "Request was throttled. Expected available in 42 seconds.");
		expect(messageErreurExplication(erreur)).toBe("Trop de demandes d'explication en peu de temps. Patientez une minute, puis réessayez.");
	});

	it("400 : code d'alerte refusé, message simple sans détail technique", () => {
		const erreur = new ApiError("code_alerte: Code d'alerte invalide", 400, { code_alerte: ["Code d'alerte invalide : lettres majuscules, chiffres et « _ »."] });
		expect(messageErreurExplication(erreur)).toBe("Cette alerte ne peut pas être expliquée. Rechargez le suivi du lot.");
	});

	it("403 : reprend le message de droits", () => {
		const erreur = new ApiError("Vous n'avez pas les droits nécessaires pour cette action.", 403, {}, "Vous n'avez pas les droits nécessaires pour cette action.");
		expect(messageErreurExplication(erreur)).toBe("Vous n'avez pas les droits nécessaires pour cette action.");
	});

	it("autre erreur serveur (500, 502, 504) : message générique, jamais vide", () => {
		expect(messageErreurExplication(new ApiError("Une erreur est survenue.", 502))).toBe("L'analyse IA n'a pas pu être obtenue. Réessayez plus tard.");
	});

	it("erreur réseau (fetch rejeté) : serveur injoignable", () => {
		expect(messageErreurExplication(new TypeError("Failed to fetch"))).toBe("Impossible de joindre le serveur. Vérifiez la connexion, puis réessayez.");
	});
});

describe("doitDemanderExplication", () => {
	const analyse = { constat: "c", explication: "e", action_proposee: "a" };

	it("jamais demandée : appel", () => {
		expect(doitDemanderExplication(undefined, false)).toBe(true);
	});

	it("déjà expliquée : pas de nouvel appel", () => {
		expect(doitDemanderExplication({ statut: "succes", analyse }, false)).toBe(false);
	});

	it("déjà expliquée, « Régénérer » : nouvel appel", () => {
		expect(doitDemanderExplication({ statut: "succes", analyse }, true)).toBe(true);
	});

	it("échec précédent : nouvel appel au clic", () => {
		expect(doitDemanderExplication({ statut: "erreur", message: "x" }, false)).toBe(true);
	});

	it("demande en cours : jamais un second appel, même en forçant", () => {
		expect(doitDemanderExplication({ statut: "chargement" }, false)).toBe(false);
		expect(doitDemanderExplication({ statut: "chargement" }, true)).toBe(false);
	});
});
