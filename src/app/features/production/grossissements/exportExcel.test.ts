import ExcelJS from "exceljs";
import { beforeAll, describe, expect, it } from "vitest";
import suivi from "@/test/fixtures/suivi_lot.exemple.json";
import type { SuiviLot } from "./types/grossissement.types";
import { tableauExportCycle } from "./export.logic";
import { classeurCycle } from "./exportExcel";

const plein = suivi as unknown as SuiviLot;

describe("classeurCycle", () => {
	let feuille: ExcelJS.Worksheet;

	beforeAll(async () => {
		const contenu = await classeurCycle(tableauExportCycle(plein, "2026-11-30"));
		const relu = new ExcelJS.Workbook();
		await relu.xlsx.load(contenu);
		const trouvee = relu.getWorksheet("Cycle");
		if (!trouvee) throw new Error("feuille « Cycle » absente");
		feuille = trouvee;
	});

	it("écrit l'identité du lot en haut", () => {
		expect(feuille.getCell("A1").value).toBe("Code");
		expect(feuille.getCell("B1").value).toBe("GR-2026-0001");
	});

	it("met les en-têtes en ligne 9, en gras", () => {
		expect(feuille.getCell("A9").value).toBe("Date");
		expect(feuille.getCell("J9").value).toBe("ICA cumulé");
		expect(feuille.getCell("A9").font?.bold).toBe(true);
	});

	it("écrit une vraie date Excel au format jj/mm/aaaa", () => {
		const cellule = feuille.getCell("A10");
		expect(cellule.value).toBeInstanceOf(Date);
		expect((cellule.value as Date).toISOString().slice(0, 10)).toBe("2026-01-01");
		expect(cellule.numFmt).toBe("dd/mm/yyyy");
	});

	it("laisse vide une valeur non calculée et écrit les nombres comme nombres", () => {
		expect(feuille.getCell("E10").value).toBeNull();
		expect(feuille.getCell("E11").value).toBe(0.83);
		expect(feuille.getCell("E11").numFmt).toBe("0.00");
		expect(feuille.getCell("C10").numFmt).toBe("0");
	});

	it("contient J0 puis les deux pesées (lignes 10 à 12)", () => {
		expect(feuille.getCell("B10").value).toBe(0);
		expect(feuille.getCell("B12").value).toBe(60);
		expect(feuille.getCell("A13").value).toBeNull();
	});
});
