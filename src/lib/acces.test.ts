import { describe, expect, it } from "vitest";
import { DROITS_ECRANS, droitEcran, peutOuvrir } from "./acces";
import { MATRICE } from "./permissions";

describe("accès aux écrans (conforme à l'accès API)", () => {
	it.each(["/admin", "/admin/users", "/admin/users/new", "/admin/orders", "/admin/orders/CMD-1"])(
		"l'Employé n'ouvre jamais %s",
		(chemin) => expect(peutOuvrir("Employé", chemin)).toBe(false),
	);

	it("l'accès suit le droit API de l'écran", () => {
		expect(droitEcran("/admin")).toEqual({ ressource: "utilisateurs", action: "list" });
		expect(droitEcran("/production/lots/12/modifier")).toEqual({ ressource: "lots", action: "partial_update" });
		expect(droitEcran("/production/grossissement/nouveau")).toEqual({ ressource: "lots_grossissement", action: "create" });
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

	it.each(["/admin/orders", "/admin/orders/CMD-1", "/route-inconnue"])(
		"%s sans API : caché, même pour l'Administrateur",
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
		["Administrateur", "/admin", true],
		["Directeur", "/admin", true],
		["Gestionnaire", "/admin", true],
		["Directeur", "/admin/users", true],
		["Directeur", "/admin/users/new", false],
		["Gestionnaire", "/admin/users/new", true],
		["Gestionnaire", "/production/lots/new", false],
		["Directeur", "/production/lots/12/modifier", true],
		["Employé", "/environnement/new", true],
		["Gestionnaire", "/environnement/new", false],
		["Employé", "/production/grossissement/nouveau", false],
		["Employé", "/production/lots/12", true],
		["Gestionnaire", "/bassins/new", false],
		["Employé", "/bassins", true],
		["Employé", "/", true],
		["Employé", "/change-password", true],
		["Gestionnaire", "/production/grossissement/suivi", true],
		["Employé", "/admin/", false],
	] as const)("%s sur %s → %s", (role, chemin, attendu) => expect(peutOuvrir(role, chemin)).toBe(attendu));

	it("refuse un rôle inconnu ou absent", () => {
		expect(peutOuvrir(null, "/production")).toBe(false);
		expect(peutOuvrir("Stagiaire", "/production")).toBe(false);
	});
});

describe("couverture des routes", () => {
	it("chaque page de src/app a un droit, sauf /login et les commandes (cachées)", async () => {
		const { globSync } = await import("node:fs");
		const pages = globSync("src/app/**/page.tsx").map((fichier) =>
			("/" + fichier.split(/[\\/]/).slice(2, -1).join("/")).replace(/\[[^\]]+\]/g, "42"),
		);
		expect(pages.length).toBeGreaterThan(20);
		const sansDroit = pages.filter((chemin) => droitEcran(chemin) === null).sort();
		expect(sansDroit).toEqual(["/admin/orders", "/admin/orders/42", "/login"]);
	});
});
