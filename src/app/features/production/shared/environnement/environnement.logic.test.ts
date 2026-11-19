import { describe, expect, it } from "vitest";
import { depuisDateTimeLocale, optionsAvecValeur, versDateTimeLocale } from "./environnement.logic";

describe("dates-heures du prélèvement (fuseau de la ferme, +03:00)", () => {
	it("versDateTimeLocale : date-heure du backend → valeur du champ datetime-local, à l'heure de la ferme", () => {
		expect(versDateTimeLocale("2026-11-18T05:30:00Z")).toBe("2026-11-18T08:30");
		expect(versDateTimeLocale("2026-11-18T08:30:00+03:00")).toBe("2026-11-18T08:30");
	});

	it("depuisDateTimeLocale : valeur du champ → date-heure avec le décalage de la ferme", () => {
		expect(depuisDateTimeLocale("2026-11-18T08:30")).toBe("2026-11-18T08:30:00+03:00");
	});
});

describe("optionsAvecValeur", () => {
	it("ajoute la valeur enregistrée si elle n'est pas dans la liste, triée", () => {
		expect(optionsAvecValeur([6.2, 7.2, 8.1], 7)).toEqual([6.2, 7, 7.2, 8.1]);
		expect(optionsAvecValeur([6.2, 7.2], 7.2)).toEqual([6.2, 7.2]);
		expect(optionsAvecValeur([6.2, 7.2], null)).toEqual([6.2, 7.2]);
	});
});
