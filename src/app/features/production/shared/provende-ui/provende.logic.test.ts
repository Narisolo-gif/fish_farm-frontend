import { describe, expect, it } from "vitest";
import {
	PERIODE_MAX_JOURS,
	erreurPeriode,
	formatGrammes,
	formatPeriode,
	jourLocal,
	lignesPeriode,
	nombreJours,
	provendeAutorisee,
} from "./provende.logic";
import { formatKg } from "./types/provende.types";

/** fr-FR sépare les milliers par une espace fine insécable. */
const espaces = (texte: string) => texte.replace(/[  ]/g, " ");

describe("jourLocal", () => {
	it("donne le jour à Antananarivo (UTC+3), pas le jour UTC", () => {
		expect(jourLocal(new Date("2026-11-28T22:30:00Z"))).toBe("2026-11-29");
		expect(jourLocal(new Date("2026-11-28T20:30:00Z"))).toBe("2026-11-28");
	});
});

describe("nombreJours", () => {
	it("compte les deux bornes", () => {
		expect(nombreJours("2026-11-21", "2026-11-27")).toBe(7);
		expect(nombreJours("2026-11-27", "2026-11-27")).toBe(1);
		expect(nombreJours("2026-10-31", "2026-11-01")).toBe(2);
	});

	it("null si une date manque ou si la fin précède le début", () => {
		expect(nombreJours("", "2026-11-27")).toBeNull();
		expect(nombreJours("2026-11-28", "2026-11-27")).toBeNull();
	});
});

describe("erreurPeriode", () => {
	const aujourdhui = "2026-11-29";

	it("aucune erreur pour une période valide, y compris jusqu'à aujourd'hui", () => {
		expect(erreurPeriode("2026-11-21", "2026-11-27", aujourdhui)).toBeNull();
		expect(erreurPeriode("2026-11-29", "2026-11-29", aujourdhui)).toBeNull();
	});

	it("refuse une fin dans le futur", () => {
		expect(erreurPeriode("2026-11-28", "2026-11-30", aujourdhui)).toBe(
			"La date de fin ne peut pas être après aujourd'hui.",
		);
	});

	it("refuse une fin avant le début", () => {
		expect(erreurPeriode("2026-11-27", "2026-11-21", aujourdhui)).toBe(
			"La date de fin ne peut pas précéder la date de début.",
		);
	});

	it(`refuse plus de ${PERIODE_MAX_JOURS} jours`, () => {
		expect(erreurPeriode("2026-10-30", "2026-11-29", aujourdhui)).toBeNull();
		expect(erreurPeriode("2026-10-29", "2026-11-29", aujourdhui)).toBe(
			"Une période ne peut pas dépasser 31 jours (ici 32).",
		);
	});

	it("rien à dire tant qu'une date manque", () => {
		expect(erreurPeriode("", "", aujourdhui)).toBeNull();
	});
});

describe("provendeAutorisee", () => {
	it("bassin de traitement : seulement le type Traitement", () => {
		expect(provendeAutorisee("TRAITEMENT", "TRAITEMENT")).toBe(true);
		expect(provendeAutorisee("CROISSANCE", "TRAITEMENT")).toBe(false);
	});

	it("ailleurs : tous les types sauf Traitement", () => {
		for (const categorie of ["STOCKS", "GROSSISSEMENT"]) {
			expect(provendeAutorisee("TRAITEMENT", categorie)).toBe(false);
			expect(provendeAutorisee("DEMARRAGE", categorie)).toBe(true);
			expect(provendeAutorisee("GENITEURS", categorie)).toBe(true);
		}
	});

	it("type inconnu : refusé", () => {
		expect(provendeAutorisee(undefined, "STOCKS")).toBe(false);
	});
});

describe("lignesPeriode", () => {
	const hapas = [{ id_hapa: 1 }, { id_hapa: 2 }, { id_hapa: 3 }, { id_hapa: 4 }];

	it("maquette : 700 + 700 + 650, H4 vide → 2 050 g pour 3 hapas, seules les lignes saisies partent", () => {
		const resultat = lignesPeriode(hapas, { "1": "700", "2": "700", "3": "650", "4": "" });
		expect(resultat.lignes).toEqual([
			{ id_hapa: 1, quantite_g: 700 },
			{ id_hapa: 2, quantite_g: 700 },
			{ id_hapa: 3, quantite_g: 650 },
		]);
		expect(resultat.totalG).toBe(2050);
		expect(resultat.nombreCibles).toBe(3);
		expect(resultat.erreurs).toEqual({});
		expect(resultat.valide).toBe(true);
	});

	it("0 compte comme vide : la ligne n'est pas envoyée", () => {
		const resultat = lignesPeriode(hapas, { "1": "0", "2": "300" });
		expect(resultat.lignes).toEqual([{ id_hapa: 2, quantite_g: 300 }]);
		expect(resultat.nombreCibles).toBe(1);
	});

	it("bassin sans hapa : une seule ligne, sans id_hapa", () => {
		const resultat = lignesPeriode([{ id_hapa: null }], { bassin: "42000" });
		expect(resultat.lignes).toEqual([{ quantite_g: 42000 }]);
		expect(resultat.totalG).toBe(42000);
	});

	it("rien de saisi : invalide, sans erreur de ligne", () => {
		const resultat = lignesPeriode(hapas, {});
		expect(resultat.lignes).toEqual([]);
		expect(resultat.valide).toBe(false);
		expect(resultat.erreurs).toEqual({});
	});

	it("grammes entiers positifs seulement : erreur locale sur la ligne", () => {
		const resultat = lignesPeriode(hapas, { "1": "12.5", "2": "-3", "3": "abc", "4": "100" });
		expect(resultat.erreurs).toEqual({
			"1": "Nombre entier de grammes.",
			"2": "Nombre entier de grammes.",
			"3": "Nombre entier de grammes.",
		});
		expect(resultat.lignes).toEqual([{ id_hapa: 4, quantite_g: 100 }]);
		expect(resultat.valide).toBe(false);
	});

	it("au-delà du plafond du backend : erreur locale", () => {
		const resultat = lignesPeriode([{ id_hapa: null }], { bassin: "10000000000" });
		expect(resultat.erreurs.bassin).toBe("Au plus 9 999 999 999 g.");
		expect(resultat.valide).toBe(false);
	});
});

describe("formats", () => {
	it("formatGrammes : milliers séparés", () => {
		expect(espaces(formatGrammes(2050))).toBe("2 050 g");
	});

	it("formatPeriode : « du 21/11 au 27/11 (7 j) »", () => {
		expect(formatPeriode("2026-11-21", "2026-11-27", 7)).toBe("du 21/11 au 27/11 (7 j)");
		expect(formatPeriode("2026-11-27", "2026-11-27", 1)).toBe("le 27/11 (1 j)");
	});

	it("formatKg garde 3 décimales (total_kg au gramme près)", () => {
		expect(formatKg("2.050")).toBe("2,05 kg");
		expect(formatKg("0.125")).toBe("0,125 kg");
		expect(formatKg(null)).toBe("0 kg");
	});
});
