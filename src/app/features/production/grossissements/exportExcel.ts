import type { SuiviLot } from "@/app/features/production/grossissements/types/grossissement.types";
import { nomFichierExport, tableauExportCycle, type ColonneExport, type TableauExport } from "./export.logic";

/**
 * Classeur Excel du cycle d'un lot (feuille « Cycle ») : identité en haut, ligne vide,
 * en-têtes en gras, puis une ligne par pesée. exceljs est chargé au moment de l'export
 * seulement, pour ne pas alourdir la page.
 */

const FORMATS: Record<ColonneExport["format"], string> = { date: "dd/mm/yyyy", entier: "0", decimal: "0.00" };

/** `AAAA-MM-JJ` → date Excel (minuit UTC, pour que le jour ne glisse pas avec le fuseau). */
function enDate(valeur: string): Date {
	const [annee, mois, jour] = valeur.split("-").map(Number);
	return new Date(Date.UTC(annee, mois - 1, jour));
}

async function chargerExcelJS() {
	const librairie = await import("exceljs");
	return (librairie as unknown as { default?: typeof librairie }).default ?? librairie;
}

export async function classeurCycle(tableau: TableauExport): Promise<ArrayBuffer> {
	const ExcelJS = await chargerExcelJS();
	const classeur = new ExcelJS.Workbook();
	const feuille = classeur.addWorksheet("Cycle");

	for (const [libelle, valeur] of tableau.identite) {
		const ligne = feuille.addRow([libelle, valeur]);
		ligne.getCell(1).font = { bold: true };
	}
	feuille.addRow([]);

	const entetes = feuille.addRow(tableau.colonnes.map((c) => c.libelle));
	entetes.font = { bold: true };

	for (const valeurs of tableau.lignes) {
		const ligne = feuille.addRow(
			valeurs.map((valeur, i) => (tableau.colonnes[i].format === "date" && typeof valeur === "string" ? enDate(valeur) : valeur)),
		);
		tableau.colonnes.forEach((colonne, i) => {
			ligne.getCell(i + 1).numFmt = FORMATS[colonne.format];
		});
	}

	tableau.colonnes.forEach((_, i) => {
		feuille.getColumn(i + 1).width = 16;
	});

	return (await classeur.xlsx.writeBuffer()) as ArrayBuffer;
}

/** Navigateur seulement : génère le fichier et déclenche son téléchargement. */
export async function telechargerCycle(suivi: SuiviLot, dateExport: string): Promise<void> {
	const contenu = await classeurCycle(tableauExportCycle(suivi, dateExport));
	const blob = new Blob([contenu], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
	const url = URL.createObjectURL(blob);
	const lien = document.createElement("a");
	lien.href = url;
	lien.download = nomFichierExport(suivi.lot.code, dateExport);
	document.body.appendChild(lien);
	lien.click();
	lien.remove();
	URL.revokeObjectURL(url);
}
