import { describe, expect, it } from "vitest";
import suivi from "@/test/fixtures/suivi_lot.exemple.json";
import suiviVide from "@/test/fixtures/suivi_lot_vide.exemple.json";
import type { SuiviLot } from "./types/grossissement.types";
import { nomFichierExport, tableauExportCycle } from "./export.logic";

const plein = suivi as unknown as SuiviLot;
const vide = suiviVide as unknown as SuiviLot;

describe("tableauExportCycle", () => {
	it("recopie l'identité du lot et la date d'export", () => {
		expect(tableauExportCycle(plein, "2026-11-30").identite).toEqual([
			["Code", "GR-2026-0001"],
			["Espèce", "CARPE"],
			["Bassin", "GROSS-DEST"],
			["Mise en place", "2026-01-01"],
			["Effectif initial", 1000],
			["Statut", "ACTIF"],
			["Exporté le", "2026-11-30"],
		]);
	});

	it("déclare les 10 colonnes dans l'ordre, avec leur format", () => {
		const { colonnes } = tableauExportCycle(plein, "2026-11-30");
		expect(colonnes.map((c) => c.libelle)).toEqual([
			"Date", "Jour", "Effectif vivant", "Poids moyen (g)", "GMQ période (g/j)", "GMQ cumulé (g/j)",
			"Provende période (kg)", "Biomasse (kg)", "ICA période", "ICA cumulé",
		]);
		expect(colonnes.map((c) => c.format)).toEqual([
			"date", "entier", "entier", "decimal", "decimal", "decimal", "decimal", "decimal", "decimal", "decimal",
		]);
	});

	it("commence par J0 (point initial, effectif initial) puis une ligne par pesée, sans calcul", () => {
		const { lignes } = tableauExportCycle(plein, "2026-11-30");
		expect(lignes).toHaveLength(3);
		expect(lignes[0]).toEqual(["2026-01-01", 0, 1000, 20, null, null, null, 20, null, null]);
		expect(lignes[1]).toEqual(["2026-01-31", 30, 980, 45, 0.83, 0.83, 50, 44.1, 2.07, 2.07]);
		expect(lignes[2][0]).toBe("2026-03-02");
	});

	it("lot sans pesée de suivi : seulement la ligne J0", () => {
		const { lignes } = tableauExportCycle(vide, "2026-11-30");
		expect(lignes).toHaveLength(1);
		expect(lignes[0][3]).toBe(40);
	});

	it("garde null pour une valeur non calculée (jamais 0)", () => {
		const copie = structuredClone(plein);
		copie.series[1].ic_periode = null;
		expect(tableauExportCycle(copie, "2026-11-30").lignes[2][8]).toBeNull();
	});
});

describe("nomFichierExport", () => {
	it("compose cycle_<code>_<date>.xlsx", () => {
		expect(nomFichierExport("GR-2026-T02", "2026-11-30")).toBe("cycle_GR-2026-T02_2026-11-30.xlsx");
	});

	it("remplace les caractères interdits dans un nom de fichier", () => {
		expect(nomFichierExport("A/B:C\\D", "2026-11-30")).toBe("cycle_A-B-C-D_2026-11-30.xlsx");
	});
});
