import { describe, expect, it } from "vitest";
import { actionsLot } from "./lot.types";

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
});
