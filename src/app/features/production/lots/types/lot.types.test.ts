import { describe, expect, it } from "vitest";
import { actionsLot, getLotEclosionContributions } from "./lot.types";

describe("actionsLot (droit API + stade du lot)", () => {
	it.each([
		["Administrateur", "CREEE", { modifier: true, supprimer: true }],
		["Directeur", "CREEE", { modifier: true, supprimer: true }],
		["Directeur", "EN_STOCK", { modifier: true, supprimer: false }],
		["Directeur", "CLOTUREE", { modifier: false, supprimer: false }],
		["Gestionnaire", "CREEE", { modifier: false, supprimer: false }],
		["Employé", "CREEE", { modifier: false, supprimer: false }],
		[null, "CREEE", { modifier: false, supprimer: false }],
	] as const)("%s sur un lot %s → %o", (role, stade, attendu) => {
		expect(actionsLot(role, { stade })).toEqual(attendu);
	});

	describe("getLotEclosionContributions", () => {
		it("retourne chaque origine et sa quantité attribuée", () => {
			expect(getLotEclosionContributions({
				id_eclosion: null,
				reference_eclosion: null,
				eclosions: [
					{ id_eclosion: 4, reference_eclosion: "ECL-4", quantite_alevins: 300 },
					{ id_eclosion: 7, reference_eclosion: "ECL-7", quantite_alevins: 250 },
				],
				quantite_initiale: 550,
			})).toEqual([
				{ id_eclosion: 4, reference_eclosion: "ECL-4", quantite_alevins: 300 },
				{ id_eclosion: 7, reference_eclosion: "ECL-7", quantite_alevins: 250 },
			]);
		});

		it("reste compatible avec un lot renvoyé par l'ancien contrat", () => {
			expect(getLotEclosionContributions({
				id_eclosion: 4,
				reference_eclosion: "ECL-4",
				quantite_initiale: 300,
			})).toEqual([
				{ id_eclosion: 4, reference_eclosion: "ECL-4", quantite_alevins: 300 },
			]);
		});
	});
});
