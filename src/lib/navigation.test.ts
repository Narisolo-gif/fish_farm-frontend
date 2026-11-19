import { describe, expect, it } from "vitest";
import { afficheMenuProduction, lienActif, NAVIGATION_PRINCIPALE, ongletActif } from "./navigation";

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
