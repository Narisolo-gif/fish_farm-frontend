import { describe, expect, it } from "vitest";
import {
	dateMinimale,
	finaliteCalculee,
	justificationRequise,
	referenceEffectif,
	resumeDestinations,
} from "./stock.logic";

describe("referenceEffectif", () => {
	it("lot sans traitement : quantité initiale du lot", () => {
		expect(referenceEffectif({ parcours_production: "SANS_TRAITEMENT", quantite_initiale: 1000 }, null)).toBe(1000);
	});

	it("traitement clôturé : effectif final du traitement", () => {
		expect(
			referenceEffectif({ parcours_production: "TRAITEMENT_REQUIS", quantite_initiale: 1000 }, { effectif_final: 970 }),
		).toBe(970);
	});

	it("lot à traiter sans traitement clôturé : pas de référence", () => {
		expect(referenceEffectif({ parcours_production: "TRAITEMENT_REQUIS", quantite_initiale: 1000 }, null)).toBeNull();
		expect(
			referenceEffectif({ parcours_production: "TRAITEMENT_REQUIS", quantite_initiale: 1000 }, { effectif_final: null }),
		).toBeNull();
	});
});

describe("justificationRequise", () => {
	it("aucun écart : pas de justification", () => {
		expect(justificationRequise(100, 100)).toBe(false);
	});

	it("écart : justification obligatoire", () => {
		expect(justificationRequise(95, 100)).toBe(true);
	});

	it("sans référence : rien à justifier", () => {
		expect(justificationRequise(95, null)).toBe(false);
	});
});

describe("dateMinimale", () => {
	it("date de clôture du traitement, au jour près", () => {
		expect(dateMinimale({ date_cloture: "2026-11-15" })).toBe("2026-11-15");
		expect(dateMinimale({ date_cloture: "2026-11-15T10:00:00+03:00" })).toBe("2026-11-15");
	});

	it("sans traitement clôturé : pas de date minimale", () => {
		expect(dateMinimale(null)).toBeNull();
		expect(dateMinimale({ date_cloture: null })).toBeNull();
	});
});

describe("finaliteCalculee", () => {
	it("tous les hapas au grossissement : GROSSISSEMENT", () => {
		expect(finaliteCalculee(["GROSSISSEMENT", "GROSSISSEMENT"])).toBe("GROSSISSEMENT");
	});

	it("tous les hapas à la vente : VENTE", () => {
		expect(finaliteCalculee(["VENTE"])).toBe("VENTE");
	});

	it("les deux destinations : MIXTE", () => {
		expect(finaliteCalculee(["GROSSISSEMENT", "VENTE"])).toBe("MIXTE");
	});

	it("aucun hapa : pas de finalité", () => {
		expect(finaliteCalculee([])).toBeNull();
	});
});

describe("resumeDestinations", () => {
	it("total, parts grossissement et vente, finalité calculée", () => {
		expect(
			resumeDestinations([
				{ effectif_entrant: 1100, destination: "GROSSISSEMENT" },
				{ effectif_entrant: 1050, destination: "GROSSISSEMENT" },
				{ effectif_entrant: 1000, destination: "VENTE" },
				{ effectif_entrant: 950, destination: "VENTE" },
			]),
		).toEqual({ total: 4100, grossissement: 2150, vente: 1950, finalite: "MIXTE" });
	});

	it("sans ligne : tout à zéro, pas de finalité", () => {
		expect(resumeDestinations([])).toEqual({ total: 0, grossissement: 0, vente: 0, finalite: null });
	});
});
