import { describe, expect, it } from "vitest";
import {
	OPTIONS_AMMONIAC,
	OPTIONS_NITRATE,
	OPTIONS_NITRITE,
	OPTIONS_PH,
	depuisDateTimeLocale,
	historiqueMesures,
	optionsAvecValeur,
	versDateTimeLocale,
} from "./environnement.logic";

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

describe("historiqueMesures", () => {
	const m = (id: number, date: string) => ({ id, date_heure_prelevement: date });

	it("du plus récent au plus ancien", () => {
		const mesures = [m(1, "2026-11-10T08:00:00+03:00"), m(2, "2026-11-18T08:00:00+03:00"), m(3, "2026-11-12T08:00:00+03:00")];
		expect(historiqueMesures(mesures, "").map((x) => x.id)).toEqual([2, 3, 1]);
	});

	it("filtre sur le jour du prélèvement à l'heure de la ferme (01:30 à la ferme = veille en UTC)", () => {
		const mesures = [m(1, "2026-11-17T22:30:00Z"), m(2, "2026-11-17T08:00:00+03:00")];
		expect(historiqueMesures(mesures, "2026-11-18").map((x) => x.id)).toEqual([1]);
	});
});

describe("valeurs à cocher : nuancier du kit (Freshwater Master Test Kit)", () => {
	it("pH : échelle normale (6,0 à 7,6) et haute (7,4 à 8,8) réunies, triées", () => {
		expect(OPTIONS_PH).toEqual([6.0, 6.4, 6.6, 6.8, 7.0, 7.2, 7.4, 7.6, 7.8, 8.0, 8.2, 8.4, 8.8]);
	});

	it("ammoniac (NH3/NH4+), en mg/L (= ppm)", () => {
		expect(OPTIONS_AMMONIAC).toEqual([0, 0.25, 0.5, 1, 2, 4, 8]);
	});

	it("nitrite (NO2-)", () => {
		expect(OPTIONS_NITRITE).toEqual([0, 0.25, 0.5, 1, 2, 5]);
	});

	it("nitrate (NO3-)", () => {
		expect(OPTIONS_NITRATE).toEqual([0, 5, 10, 20, 40, 80, 160]);
	});

	it("au plus 2 décimales, comme les champs du backend", () => {
		for (const valeur of [...OPTIONS_PH, ...OPTIONS_AMMONIAC, ...OPTIONS_NITRITE, ...OPTIONS_NITRATE]) {
			expect(Math.round(valeur * 100) / 100).toBe(valeur);
		}
	});

	it("une ancienne mesure hors nuancier reste sélectionnable en modification", () => {
		expect(optionsAvecValeur(OPTIONS_NITRITE, 10)).toEqual([0, 0.25, 0.5, 1, 2, 5, 10]);
	});
});
