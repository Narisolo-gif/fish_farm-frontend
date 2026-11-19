import { describe, expect, it } from "vitest";
import { destinationApresConnexion, fermeLaSession, messageConnexion, urlConnexion } from "./connexion";

describe("urlConnexion", () => {
	it("session expirée : motif et page à retrouver après reconnexion", () => {
		expect(urlConnexion("session-expiree", "/production/lots/12")).toBe(
			"/login?raison=session-expiree&suite=%2Fproduction%2Flots%2F12",
		);
	});

	it("non connecté, sans page utile (racine, login) : motif seul", () => {
		expect(urlConnexion("non-connecte", "/")).toBe("/login?raison=non-connecte");
		expect(urlConnexion("non-connecte", "/login")).toBe("/login?raison=non-connecte");
		expect(urlConnexion("deconnexion")).toBe("/login?raison=deconnexion");
	});
});

describe("messageConnexion", () => {
	it("invite à se reconnecter selon le motif", () => {
		expect(messageConnexion("session-expiree")).toBe("Votre session a expiré. Veuillez vous reconnecter.");
		expect(messageConnexion("non-connecte")).toBe("Veuillez vous connecter pour accéder à l'application.");
		expect(messageConnexion("deconnexion")).toBe("Vous êtes déconnecté.");
		expect(messageConnexion("mot-de-passe-change")).toBe("Votre mot de passe a été modifié. Veuillez vous reconnecter.");
		expect(urlConnexion("mot-de-passe-change", "/change-password")).toBe("/login?raison=mot-de-passe-change");
		expect(messageConnexion(undefined)).toBeNull();
		expect(messageConnexion("autre")).toBeNull();
	});
});

describe("destinationApresConnexion", () => {
	it("retour à la page demandée si le rôle y a droit", () => {
		expect(destinationApresConnexion({ suite: "/production/lots/12", role: "Employé", mustChangePassword: false })).toBe("/production/lots/12");
	});

	it("page interdite au rôle, lien externe ou absent : page d'accueil du rôle", () => {
		expect(destinationApresConnexion({ suite: "/utilisateurs", role: "Employé", mustChangePassword: false })).toBe("/production/lots");
		expect(destinationApresConnexion({ suite: "//exemple.com", role: "Directeur", mustChangePassword: false })).toBe("/production/lots");
		expect(destinationApresConnexion({ suite: "https://exemple.com", role: "Directeur", mustChangePassword: false })).toBe("/production/lots");
		expect(destinationApresConnexion({ suite: undefined, role: "Gestionnaire", mustChangePassword: false })).toBe("/utilisateurs");
	});

	it("mot de passe à changer : toujours /change-password", () => {
		expect(destinationApresConnexion({ suite: "/production", role: "Directeur", mustChangePassword: true })).toBe("/change-password");
	});
});

describe("fermeLaSession", () => {
	it("après un changement de mot de passe, la connexion ferme la session au lieu de la reprendre", () => {
		expect(fermeLaSession("mot-de-passe-change")).toBe(true);
		expect(fermeLaSession("deconnexion")).toBe(true);
		expect(fermeLaSession("session-expiree")).toBe(false);
		expect(fermeLaSession("non-connecte")).toBe(false);
		expect(fermeLaSession(undefined)).toBe(false);
	});
});
