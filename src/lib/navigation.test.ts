import { describe, expect, it } from "vitest";
import { afficheMenuProduction, lienActif, lienRetour, NAVIGATION_PRINCIPALE, NAVIGATION_PRODUCTION, ongletActif, rubrique } from "./navigation";

describe("lienActif", () => {
	it("page exacte ou page enfant : le lien est actif", () => {
		expect(lienActif("/production/lots", "/production/lots")).toBe(true);
		expect(lienActif("/production/lots/12", "/production/lots")).toBe(true);
		expect(lienActif("/production/grossissement/suivi", "/production/grossissement")).toBe(true);
		expect(lienActif("/production/lots", "/production")).toBe(true);
	});

	it("simple préfixe de nom : le lien n'est pas actif", () => {
		expect(lienActif("/production/lots-archive", "/production/lots")).toBe(false);
		expect(lienActif("/bassins", "/production")).toBe(false);
		expect(lienActif("/", "/production")).toBe(false);
	});
});

describe("afficheMenuProduction", () => {
	it("menu latéral Production sur les écrans de production et les paramètres environnementaux", () => {
		expect(afficheMenuProduction("/production")).toBe(true);
		expect(afficheMenuProduction("/production/lots/3")).toBe(true);
		expect(afficheMenuProduction("/environnement")).toBe(true);
		expect(afficheMenuProduction("/environnement/new")).toBe(true);
	});

	it("pas de menu Production sur les autres onglets", () => {
		expect(afficheMenuProduction("/utilisateurs")).toBe(false);
		expect(afficheMenuProduction("/bassins/2")).toBe(false);
		expect(afficheMenuProduction("/provende")).toBe(false);
		expect(afficheMenuProduction("/change-password")).toBe(false);
	});
});

describe("NAVIGATION_PRINCIPALE", () => {
	it("le Dashboard (maquette aux données fictives) n'est pas dans le menu", () => {
		expect(NAVIGATION_PRINCIPALE.map((lien) => lien.href)).not.toContain("/dashboard");
		expect(NAVIGATION_PRINCIPALE.map((lien) => lien.href)).toEqual(["/production", "/bassins", "/provende", "/utilisateurs"]);
	});
});

describe("ongletActif", () => {
	it("l'onglet Production reste actif sur les paramètres environnementaux (menu latéral Production)", () => {
		expect(ongletActif("/environnement", "/production")).toBe(true);
		expect(ongletActif("/production/stock/4", "/production")).toBe(true);
		expect(ongletActif("/bassins/2", "/bassins")).toBe(true);
		expect(ongletActif("/environnement", "/bassins")).toBe(false);
	});
});

describe("NAVIGATION_PRODUCTION", () => {
	it("menu latéral dans l'ordre du cycle de vie", () => {
		expect(NAVIGATION_PRODUCTION.map((lien) => lien.label)).toEqual([
			"Reproduction",
			"Écloserie",
			"Lots",
			"Traitement",
			"Stocks",
			"Grossissements",
			"Paramètres environnementaux",
		]);
	});
});

describe("rubrique (libellé au-dessus du titre)", () => {
	it.each([
		["/production", "Production"],
		["/production/lots", "Production · Lots"],
		["/production/lots/12/modifier", "Production · Lots"],
		["/production/stock/nouveau", "Production · Stocks"],
		["/production/grossissement/historique", "Production · Grossissements"],
		["/environnement/new", "Production · Paramètres environnementaux"],
		["/bassins/3", "Bassins"],
		["/provende/new", "Provenderies"],
		["/utilisateurs", "Utilisateurs"],
		["/change-password", null],
	] as const)("%s → %s", (chemin, attendu) => {
		expect(rubrique(chemin)).toBe(attendu);
	});
});

describe("lienRetour", () => {
	it("fiche ou formulaire : retour à la liste de la rubrique", () => {
		expect(lienRetour("/production/traitement/4")).toEqual({ href: "/production/traitement", label: "Traitement" });
		expect(lienRetour("/production/stock/7")).toEqual({ href: "/production/stock", label: "Stocks" });
		expect(lienRetour("/production/grossissement/2")).toEqual({ href: "/production/grossissement", label: "Grossissements" });
		expect(lienRetour("/production/lots/12/modifier")).toEqual({ href: "/production/lots", label: "Lots" });
		expect(lienRetour("/utilisateurs/new")).toEqual({ href: "/utilisateurs", label: "Utilisateurs" });
		expect(lienRetour("/environnement/new")).toEqual({ href: "/environnement", label: "Paramètres environnementaux" });
	});

	it("page de liste ou hors rubrique : pas de lien de retour", () => {
		expect(lienRetour("/production/lots")).toBeNull();
		expect(lienRetour("/bassins")).toBeNull();
		expect(lienRetour("/production")).toBeNull();
		expect(lienRetour("/change-password")).toBeNull();
	});
});
