import { describe, expect, it } from "vitest";
import { DROITS_ECRANS, droitEcran, peutOuvrir, redirectionObligatoire } from "./acces";
import { MATRICE } from "./permissions";

describe("accès aux écrans (conforme à l'accès API)", () => {
	it.each(["/utilisateurs", "/utilisateurs/new"])(
		"l'Employé n'ouvre jamais %s",
		(chemin) => expect(peutOuvrir("Employé", chemin)).toBe(false),
	);

	it("l'accès suit le droit API de l'écran", () => {
		expect(droitEcran("/utilisateurs")).toEqual({ ressource: "utilisateurs", action: "list" });
		expect(droitEcran("/production/lots/12/modifier")).toEqual({ ressource: "lots", action: "partial_update" });
		expect(droitEcran("/production/grossissement/nouveau")).toEqual({ ressource: "lots_grossissement", action: "create" });
		expect(droitEcran("/environnement")).toEqual({ ressource: "environnement", action: "list" });
	});

	it.each([
		["Administrateur", true],
		["Directeur", true],
		["Gestionnaire", false],
		["Employé", false],
	] as const)("/provende pour %s → %s (provendes.create)", (role, attendu) => {
		expect(peutOuvrir(role, "/provende")).toBe(attendu);
		expect(peutOuvrir(role, "/provende/new")).toBe(attendu);
	});

	it.each(["/admin", "/admin/users", "/admin/orders", "/route-inconnue"])(
		"%s n'existe plus ou n'a pas d'API : refusé, même à l'Administrateur",
		(chemin) => {
			expect(droitEcran(chemin)).toBeNull();
			expect(peutOuvrir("Administrateur", chemin)).toBe(false);
		},
	);

	it("chaque ligne de DROITS_ECRANS désigne une action de la matrice", () => {
		for (const { ressource, action } of DROITS_ECRANS) {
			expect(MATRICE[ressource]).toHaveProperty(action);
		}
	});

	it.each([
		["Administrateur", "/utilisateurs", true],
		["Directeur", "/utilisateurs", true],
		["Gestionnaire", "/utilisateurs", true],
		["Directeur", "/utilisateurs", true],
		["Directeur", "/utilisateurs/new", false],
		["Gestionnaire", "/utilisateurs/new", true],
		["Gestionnaire", "/production/lots/new", false],
		["Directeur", "/production/lots/12/modifier", true],
		["Employé", "/environnement/new", true],
		["Gestionnaire", "/environnement", true],
		["Employé", "/environnement", true],
		["Gestionnaire", "/environnement/new", false],
		["Employé", "/production/grossissement/nouveau", false],
		["Employé", "/production/lots/12", true],
		["Gestionnaire", "/bassins/new", false],
		["Employé", "/bassins", true],
		["Employé", "/", true],
		["Employé", "/change-password", true],
		["Gestionnaire", "/production/grossissement/suivi", true],
		["Employé", "/utilisateurs/", false],
	] as const)("%s sur %s → %s", (role, chemin, attendu) => expect(peutOuvrir(role, chemin)).toBe(attendu));

	it("refuse un rôle inconnu ou absent", () => {
		expect(peutOuvrir(null, "/production")).toBe(false);
		expect(peutOuvrir("Stagiaire", "/production")).toBe(false);
	});
});

describe("couverture des routes", () => {
	it("chaque page de src/app a un droit, sauf /login (aucune route /admin ne subsiste)", async () => {
		const { globSync } = await import("node:fs");
		const pages = globSync("src/app/**/page.tsx").map((fichier) =>
			("/" + fichier.split(/[\\/]/).slice(2, -1).join("/")).replace(/\[[^\]]+\]/g, "42"),
		);
		expect(pages.length).toBeGreaterThan(20);
		const sansDroit = pages.filter((chemin) => droitEcran(chemin) === null).sort();
		expect(sansDroit).toEqual(["/login"]);
	});
});

describe("redirectionObligatoire (mot de passe temporaire)", () => {
	it("mot de passe à changer : toute autre page renvoie vers /change-password", () => {
		expect(redirectionObligatoire({ must_change_password: true }, "/production/lots")).toBe("/change-password");
		expect(redirectionObligatoire({ must_change_password: true }, "/utilisateurs")).toBe("/change-password");
	});

	it("sur /change-password, ou mot de passe déjà changé : aucune redirection", () => {
		expect(redirectionObligatoire({ must_change_password: true }, "/change-password")).toBeNull();
		expect(redirectionObligatoire({ must_change_password: false }, "/production/lots")).toBeNull();
		expect(redirectionObligatoire(null, "/production/lots")).toBeNull();
	});
});
