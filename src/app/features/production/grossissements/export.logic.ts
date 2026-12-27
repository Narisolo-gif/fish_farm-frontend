import type { SuiviLot } from "@/app/features/production/grossissements/types/grossissement.types";

/**
 * Export Excel du cycle d'un lot de grossissement (bonus demandé par l'exploitant).
 * Recopie le contrat `lots-grossissement/{id}/suivi/` sans rien recalculer : Django reste
 * la source de vérité. Une valeur non calculée (`null`) reste `null` (cellule vide).
 */

export type CelluleExport = string | number | null;
export type ColonneExport = { libelle: string; format: "date" | "entier" | "decimal" };
export type TableauExport = { identite: [string, CelluleExport][]; colonnes: ColonneExport[]; lignes: CelluleExport[][] };

const COLONNES: ColonneExport[] = [
	{ libelle: "Date", format: "date" },
	{ libelle: "Jour", format: "entier" },
	{ libelle: "Effectif vivant", format: "entier" },
	{ libelle: "Poids moyen (g)", format: "decimal" },
	{ libelle: "GMQ période (g/j)", format: "decimal" },
	{ libelle: "GMQ cumulé (g/j)", format: "decimal" },
	{ libelle: "Provende période (kg)", format: "decimal" },
	{ libelle: "Biomasse (kg)", format: "decimal" },
	{ libelle: "ICA période", format: "decimal" },
	{ libelle: "ICA cumulé", format: "decimal" },
];

/** Identité du lot, puis une ligne par pesée : J0 (point initial) d'abord, puis `series` dans l'ordre du backend. */
export function tableauExportCycle(suivi: SuiviLot, dateExport: string): TableauExport {
	const { lot, point_initial: initial } = suivi;
	const identite: [string, CelluleExport][] = [
		["Code", lot.code],
		["Espèce", lot.espece],
		["Bassin", lot.reference_bassin],
		["Mise en place", lot.date_entree],
		["Effectif initial", lot.effectif_initial],
		["Statut", lot.statut],
		["Exporté le", dateExport],
	];
	// J0 : pas de période écoulée, donc ni GMQ, ni provende, ni ICA.
	const j0: CelluleExport[] = [
		initial.date, initial.jour_de_cycle, lot.effectif_initial, initial.poids_moyen,
		null, null, null, initial.biomasse_kg, null, null,
	];
	const pesees: CelluleExport[][] = suivi.series.map((p) => [
		p.date, p.jour_de_cycle, p.effectif_vivant, p.poids_moyen, p.gmq_periode, p.gmq_cumule,
		p.provende_periode_kg, p.biomasse_kg, p.ic_periode, p.ic_cumule,
	]);
	return { identite, colonnes: COLONNES, lignes: [j0, ...pesees] };
}

/** `cycle_<code>_<date>.xlsx`, sans caractère interdit dans un nom de fichier. */
export function nomFichierExport(code: string, dateExport: string): string {
	return `cycle_${code.replace(/[\\/:*?"<>|]/g, "-")}_${dateExport}.xlsx`;
}
