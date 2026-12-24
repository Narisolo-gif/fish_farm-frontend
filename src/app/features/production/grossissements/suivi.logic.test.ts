import { describe, expect, it } from "vitest";
import suivi from "@/test/fixtures/suivi_lot.exemple.json";
import suiviVide from "@/test/fixtures/suivi_lot_vide.exemple.json";
import type { SuiviLot } from "./types/grossissement.types";
import { cartesSuivi, echelleX, etiquettesAbscisse, pointsCourbe, presentationAlerte, resumePoint, segments } from "./suivi.logic";

const plein = suivi as unknown as SuiviLot;
const vide = suiviVide as unknown as SuiviLot;

describe("cartesSuivi", () => {
	it("lit dernieres_valeurs sans calcul : poids, GMQ cumulé, biomasse, ICA cumulé", () => {
		const cartes = cartesSuivi(plein);
		expect(cartes.map((c) => [c.cle, c.valeur, c.secondaire])).toEqual([
			["poids_moyen", 80, 60],
			["gmq", 1, 1.17],
			["biomasse", 76, 950],
			["ica", 2.5, 2.82],
		]);
	});

	it("sans pesée : quatre cartes à null (affichées « — »)", () => {
		expect(cartesSuivi(vide).every((c) => c.valeur === null && c.secondaire === null)).toBe(true);
	});
});

describe("pointsCourbe", () => {
	it("poids moyen : point initial J0 puis une entrée par pesée", () => {
		const points = pointsCourbe(plein, "poids_moyen", { avecInitial: true });
		expect(points).toHaveLength(plein.series.length + 1);
		expect(points[0]).toEqual({ jour: 0, date: "2026-01-01", valeur: 20 });
		expect(points.at(-1)?.valeur).toBe(80);
	});

	it("GMQ : une entrée par pesée, sans J0", () => {
		expect(pointsCourbe(plein, "gmq_periode", { avecInitial: false })).toHaveLength(plein.series.length);
	});

	it("lot sans pesée : seul le point initial", () => {
		expect(pointsCourbe(vide, "poids_moyen", { avecInitial: true })).toEqual([{ jour: 0, date: "2026-01-01", valeur: 40 }]);
		expect(pointsCourbe(vide, "ic_cumule", { avecInitial: false })).toEqual([]);
	});
});

describe("segments", () => {
	it("une valeur null coupe la courbe (pas de segment à travers le trou)", () => {
		const points = [
			{ jour: 0, date: "a", valeur: 1 },
			{ jour: 30, date: "b", valeur: null },
			{ jour: 60, date: "c", valeur: 3 },
			{ jour: 75, date: "d", valeur: 4 },
		];
		expect(segments(points).map((s) => s.map((p) => p.jour))).toEqual([[0], [60, 75]]);
	});
});

describe("echelleX", () => {
	it("abscisse proportionnelle au jour de cycle, entre les marges", () => {
		const x = echelleX([0, 30, 60], { largeur: 320, marge: 20 });
		expect(x(0)).toBe(20);
		expect(x(60)).toBe(300);
		expect(x(30)).toBe(160);
	});

	it("un seul jour : point au début", () => {
		expect(echelleX([0], { largeur: 320, marge: 20 })(0)).toBe(20);
	});
});

describe("etiquettesAbscisse", () => {
	it("une étiquette par point : P0 (mise en place, J0) puis P1, P2… pour chaque pesée, avec le jour de cycle", () => {
		const points = pointsCourbe(plein, "poids_moyen", { avecInitial: true });
		expect(etiquettesAbscisse(points, { avecInitial: true })).toEqual([
			{ jour: 0, etape: "P0", detail: "J0" },
			{ jour: 30, etape: "P1", detail: "J30" },
			{ jour: 60, etape: "P2", detail: "J60" },
		]);
	});

	it("sans point initial (GMQ, ICA), la numérotation commence à P1", () => {
		const points = pointsCourbe(plein, "gmq_periode", { avecInitial: false });
		expect(etiquettesAbscisse(points, { avecInitial: false }).map((e) => e.etape)).toEqual(["P1", "P2"]);
	});
});

describe("resumePoint", () => {
	it("résumé affiché au clic : série, étape, date, jour de cycle, valeur avec unité, nature", () => {
		expect(
			resumePoint({ jour: 30, date: "2026-01-31", valeur: 45 }, { serie: "Poids moyen", etape: "P1", unite: "g", nature: "mesuré sur échantillon" }),
		).toEqual({
			titre: "Poids moyen",
			lignes: [
				["Étape", "P1"],
				["Date", "31 janvier 2026"],
				["Jour de cycle", "J30"],
				["Valeur", "45,00 g"],
				["Nature", "mesuré sur échantillon"],
			],
		});
	});

	it("valeur sans unité (ICA)", () => {
		const resume = resumePoint({ jour: 60, date: "2026-03-02", valeur: 2.5 }, { serie: "ICA cumulé", etape: "P2", unite: "", nature: "calculé" });
		expect(resume.lignes[3]).toEqual(["Valeur", "2,50"]);
	});
});

describe("presentationAlerte", () => {
	it("critique : rouge, ⛔, libellé « Critique », annoncé comme alerte", () => {
		expect(presentationAlerte("critique")).toEqual({ classe: "form-error alerte-critique", icone: "⛔", libelle: "Critique", role: "alert" });
	});

	it("attention : orange, ⚠, libellé « Attention »", () => {
		expect(presentationAlerte("attention")).toEqual({ classe: "form-warning", icone: "⚠", libelle: "Attention", role: "status" });
	});

	it("info : neutre, ℹ, libellé « Information »", () => {
		expect(presentationAlerte("info")).toEqual({ classe: "form-info", icone: "ℹ", libelle: "Information", role: "status" });
	});

	it("niveau inconnu : affiché comme « attention », jamais comme un succès", () => {
		for (const niveau of ["urgence", "", "CRITIQUE"]) {
			const p = presentationAlerte(niveau);
			expect(p).toEqual(presentationAlerte("attention"));
			expect(p.classe).not.toContain("form-success");
		}
	});

	it("aucun niveau n'utilise le style de succès (vert)", () => {
		for (const niveau of ["critique", "attention", "info"]) {
			expect(presentationAlerte(niveau).classe).not.toContain("form-success");
		}
	});
});
