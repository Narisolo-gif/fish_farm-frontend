import { describe, expect, it } from "vitest";
import { badgeDuree, libelleJour, libelleRestant, progressionDuree } from "./duree.logic";
import type { DureeTraitement } from "./types/traitement.types";

function duree(partiel: Partial<DureeTraitement>): DureeTraitement {
	return {
		duree_prevue_jours: 25,
		date_fin_prevue: "2026-11-26",
		jour_de_traitement: 12,
		jours_restants: 13,
		etat_duree: "EN_COURS",
		...partiel,
	};
}

describe("libelleJour", () => {
	it("« Jour N sur 25 »", () => {
		expect(libelleJour(duree({}))).toBe("Jour 12 sur 25");
		expect(libelleJour(duree({ jour_de_traitement: 0 }))).toBe("Jour 0 sur 25");
	});
});

describe("libelleRestant", () => {
	it("traitement ouvert : jours restants, au singulier comme au pluriel", () => {
		expect(libelleRestant(duree({}), "EN_COURS")).toBe("13 jours restants");
		expect(libelleRestant(duree({ jours_restants: 1 }), "EN_COURS")).toBe("1 jour restant");
		expect(libelleRestant(duree({ jours_restants: 0 }), "EN_COURS")).toBe("0 jour restant");
	});

	it("traitement ouvert en retard : « En retard de N jours »", () => {
		expect(libelleRestant(duree({ jours_restants: -3, etat_duree: "EN_RETARD" }), "EN_COURS")).toBe(
			"En retard de 3 jours",
		);
		expect(libelleRestant(duree({ jours_restants: -1, etat_duree: "EN_RETARD" }), "EN_COURS")).toBe(
			"En retard de 1 jour",
		);
	});

	it("traitement clôturé : rien", () => {
		expect(libelleRestant(duree({ etat_duree: "CLOTURE_ANTICIPEE" }), "CLOTUREE")).toBeNull();
	});
});

describe("progressionDuree", () => {
	it("jour ÷ durée prévue, en pourcentage", () => {
		expect(progressionDuree(duree({}))).toBe(48);
		expect(progressionDuree(duree({ jour_de_traitement: 25 }))).toBe(100);
	});

	it("plafonnée à 100 %, jamais négative", () => {
		expect(progressionDuree(duree({ jour_de_traitement: 31 }))).toBe(100);
		expect(progressionDuree(duree({ jour_de_traitement: -1 }))).toBe(0);
		expect(progressionDuree(duree({ duree_prevue_jours: 0 }))).toBe(100);
	});
});

describe("badgeDuree", () => {
	it("un badge par état, sauf en cours (le statut suffit)", () => {
		expect(badgeDuree("EN_RETARD")).toEqual({ libelle: "En retard", classe: "badge-red" });
		expect(badgeDuree("CLOTURE_ANTICIPEE")).toEqual({ libelle: "Clôturé en avance", classe: "badge-blue" });
		expect(badgeDuree("CLOTURE_DANS_LES_TEMPS")).toEqual({ libelle: "Clôturé dans les temps", classe: "badge-green" });
		expect(badgeDuree("EN_COURS")).toBeNull();
	});

	it("valeur absente ou inconnue (ancien backend) : pas de badge", () => {
		expect(badgeDuree(undefined)).toBeNull();
		expect(badgeDuree("AUTRE")).toBeNull();
	});
});
