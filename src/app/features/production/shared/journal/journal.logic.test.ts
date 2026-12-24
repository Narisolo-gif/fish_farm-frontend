import { describe, expect, it } from "vitest";
import { actionsJournal } from "./journal.logic";

describe("actionsJournal", () => {
	it("Directeur (saisie et annulation) : saisir, corriger, annuler", () => {
		expect(actionsJournal({ peutSaisir: true, peutAnnuler: true, readOnly: false })).toEqual({
			saisir: true,
			corriger: true,
			annuler: true,
		});
	});

	it("Employé (saisie seule) : saisir, ni corriger ni annuler (corriger = annuler puis ressaisir)", () => {
		expect(actionsJournal({ peutSaisir: true, peutAnnuler: false, readOnly: false })).toEqual({
			saisir: true,
			corriger: false,
			annuler: false,
		});
	});

	it("Gestionnaire (lecture) : aucune action", () => {
		expect(actionsJournal({ peutSaisir: false, peutAnnuler: false, readOnly: false })).toEqual({
			saisir: false,
			corriger: false,
			annuler: false,
		});
	});

	it("journal en lecture seule (opération clôturée) : aucune action, quels que soient les droits", () => {
		expect(actionsJournal({ peutSaisir: true, peutAnnuler: true, readOnly: true })).toEqual({
			saisir: false,
			corriger: false,
			annuler: false,
		});
	});
});
