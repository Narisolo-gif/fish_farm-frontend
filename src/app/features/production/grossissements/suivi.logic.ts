import { formatDate, formatDecimal } from "@/lib/formatters";
import type { NiveauAlerte, PointSuivi, SuiviLot } from "@/app/features/production/grossissements/types/grossissement.types";

/**
 * Mise en forme du suivi de cycle (CONTEXTE_PHASE4_PAGE_SUIVI.md § 5) : on lit le contrat,
 * on ne recalcule aucun indicateur. `null` reste `null` (affiché « — », trou dans les courbes).
 */

export type CarteSuivi = {
	cle: "poids_moyen" | "gmq" | "biomasse" | "ica";
	libelle: string;
	valeur: number | null;
	unite: string;
	/** Information secondaire : jour de cycle, GMQ ou ICA de la période, effectif à la pesée. */
	secondaire: number | null;
	libelleSecondaire: string;
	nature: string;
};

export function cartesSuivi(suivi: SuiviLot): CarteSuivi[] {
	const d = suivi.dernieres_valeurs;
	return [
		{ cle: "poids_moyen", libelle: "Poids moyen", valeur: d?.poids_moyen ?? null, unite: "g", secondaire: d?.jour_de_cycle ?? null, libelleSecondaire: "jour de cycle", nature: "mesuré sur échantillon" },
		{ cle: "gmq", libelle: "GMQ cumulé", valeur: d?.gmq_cumule ?? null, unite: "g/j", secondaire: d?.gmq_periode ?? null, libelleSecondaire: "sur la période", nature: "calculé" },
		{ cle: "biomasse", libelle: "Biomasse", valeur: d?.biomasse_kg ?? null, unite: "kg", secondaire: d?.effectif_vivant ?? null, libelleSecondaire: "poissons à la pesée", nature: "estimée" },
		{ cle: "ica", libelle: "ICA cumulé", valeur: d?.ic_cumule ?? null, unite: "", secondaire: d?.ic_periode ?? null, libelleSecondaire: "sur la période", nature: "calculé" },
	];
}

export type PointCourbe = { jour: number; date: string; valeur: number | null };
type CleSerie = Exclude<keyof PointSuivi, "pesee_id" | "date" | "jour_de_cycle">;

/** Points d'une courbe, en jours de cycle ; le point initial (J0) seulement pour le poids et la biomasse. */
export function pointsCourbe(suivi: SuiviLot, cle: CleSerie, { avecInitial }: { avecInitial: boolean }): PointCourbe[] {
	const initial: PointCourbe[] = [];
	if (avecInitial && (cle === "poids_moyen" || cle === "biomasse_kg")) {
		initial.push({ jour: suivi.point_initial.jour_de_cycle, date: suivi.point_initial.date, valeur: suivi.point_initial[cle] });
	}
	return [...initial, ...suivi.series.map((point) => ({ jour: point.jour_de_cycle, date: point.date, valeur: point[cle] }))];
}

/** Morceaux de courbe sans trou : une valeur `null` interrompt le tracé. */
export function segments(points: PointCourbe[]): PointCourbe[][] {
	const morceaux: PointCourbe[][] = [];
	let courant: PointCourbe[] = [];
	for (const point of points) {
		if (point.valeur === null) {
			if (courant.length) morceaux.push(courant);
			courant = [];
		} else {
			courant.push(point);
		}
	}
	if (courant.length) morceaux.push(courant);
	return morceaux;
}

/** Abscisse proportionnelle au jour de cycle (intervalles de pesée irréguliers). */
export function echelleX(jours: number[], { largeur, marge }: { largeur: number; marge: number }): (jour: number) => number {
	const min = Math.min(...jours, 0);
	const max = Math.max(...jours, min);
	const etendue = max - min;
	return (jour) => (etendue === 0 ? marge : marge + ((jour - min) / etendue) * (largeur - 2 * marge));
}

export type EtiquetteAbscisse = { jour: number; etape: string; detail: string };

/** Étiquettes de l'axe : P0 = mise en place (J0), puis P1, P2… dans l'ordre des pesées, avec le jour de cycle. */
export function etiquettesAbscisse(points: PointCourbe[], { avecInitial }: { avecInitial: boolean }): EtiquetteAbscisse[] {
	return points.map((point, index) => ({
		jour: point.jour,
		etape: `P${avecInitial ? index : index + 1}`,
		detail: `J${point.jour}`,
	}));
}

/** Résumé d'un point, affiché dans la fenêtre ouverte au clic (mêmes informations que l'infobulle). */
export function resumePoint(
	point: PointCourbe,
	{ serie, etape, unite, nature }: { serie: string; etape: string; unite: string; nature: string },
): { titre: string; lignes: [string, string][] } {
	const valeur = point.valeur === null ? "—" : `${formatDecimal(point.valeur)}${unite ? ` ${unite}` : ""}`;
	return {
		titre: serie,
		lignes: [
			["Étape", etape],
			["Date", formatDate(point.date)],
			["Jour de cycle", `J${point.jour}`],
			["Valeur", valeur],
			["Nature", nature],
		],
	};
}

export type PresentationAlerte = { classe: string; icone: string; libelle: string; role: "alert" | "status" };

/** Une seule table de correspondance niveau → affichage. Aucun niveau n'est affiché en vert (succès). */
const PRESENTATIONS_ALERTE: Record<NiveauAlerte, PresentationAlerte> = {
	critique: { classe: "form-error alerte-critique", icone: "⛔", libelle: "Critique", role: "alert" },
	attention: { classe: "form-warning", icone: "⚠", libelle: "Attention", role: "status" },
	info: { classe: "form-info", icone: "ℹ", libelle: "Information", role: "status" },
};

/**
 * Style, icône et libellé d'une alerte selon son niveau. Un niveau inconnu (futur code backend)
 * est traité comme « attention » : prudence par défaut, jamais rassurant à tort.
 */
export function presentationAlerte(niveau: string): PresentationAlerte {
	return Object.prototype.hasOwnProperty.call(PRESENTATIONS_ALERTE, niveau)
		? PRESENTATIONS_ALERTE[niveau as NiveauAlerte]
		: PRESENTATIONS_ALERTE.attention;
}
