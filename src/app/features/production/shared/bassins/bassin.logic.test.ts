import { describe, expect, it } from "vitest";
import { accepteHapas, corpsBassin } from "./bassin.logic";

describe("accepteHapas", () => {
	it("hapas seulement en stocks, traitement et reproduction (règle du backend)", () => {
		expect(["STOCKS", "TRAITEMENT", "REPRODUCTION"].every(accepteHapas)).toBe(true);
		expect(accepteHapas("ECLOSERIE")).toBe(false);
		expect(accepteHapas("GROSSISSEMENT")).toBe(false);
	});
});

describe("corpsBassin", () => {
	it("nettoie la saisie : référence et noms rognés, capacités en nombres, capacité de hapa vide omise", () => {
		expect(
			corpsBassin({
				reference: "  ST-01 ",
				categorie: "STOCKS",
				capacity: "5000",
				hapas: [
					{ nom: " H1 ", capacity: "" },
					{ nom: "H2", capacity: "800" },
				],
			}),
		).toEqual({
			reference: "ST-01",
			categorie: "STOCKS",
			capacity: 5000,
			hapas: [{ nom: "H1" }, { nom: "H2", capacity: 800 }],
		});
	});

	it("catégorie sans hapa : aucun hapa envoyé", () => {
		expect(corpsBassin({ reference: "GR-01", categorie: "GROSSISSEMENT", capacity: "100", hapas: [{ nom: "H1", capacity: "" }] }).hapas).toEqual([]);
	});
});
