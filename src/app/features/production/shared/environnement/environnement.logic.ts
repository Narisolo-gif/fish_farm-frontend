/** Fuseau de la ferme : Indian/Antananarivo, UTC+03:00 toute l'année (pas d'heure d'été). */
const FUSEAU = "Indian/Antananarivo";
const DECALAGE = "+03:00";

/** Date-heure du backend → valeur d'un champ `datetime-local`, lue à l'heure de la ferme. */
export function versDateTimeLocale(iso: string): string {
	const parties = Object.fromEntries(
		new Intl.DateTimeFormat("en-CA", {
			timeZone: FUSEAU,
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
			hourCycle: "h23",
		})
			.formatToParts(new Date(iso))
			.map((partie) => [partie.type, partie.value]),
	);
	return `${parties.year}-${parties.month}-${parties.day}T${parties.hour}:${parties.minute}`;
}

/** Valeur d'un champ `datetime-local` (heure de la ferme) → date-heure avec décalage (guide : `+03:00`). */
export function depuisDateTimeLocale(valeur: string): string {
	return `${valeur.slice(0, 16)}:00${DECALAGE}`;
}

/*
 * Valeurs à cocher : nuancier du kit de test utilisé à la ferme (Freshwater Master Test Kit).
 * Les ppm du kit valent des mg/L. Le pH réunit l'échelle normale (6,0 à 7,6) et l'échelle haute (7,4 à 8,8).
 */
export const OPTIONS_PH = [6.0, 6.4, 6.6, 6.8, 7.0, 7.2, 7.4, 7.6, 7.8, 8.0, 8.2, 8.4, 8.8];
export const OPTIONS_AMMONIAC = [0, 0.25, 0.5, 1, 2, 4, 8];
export const OPTIONS_NITRITE = [0, 0.25, 0.5, 1, 2, 5];
export const OPTIONS_NITRATE = [0, 5, 10, 20, 40, 80, 160];

/** Choix proposés en modification : la valeur enregistrée reste sélectionnable même hors de la liste. */
export function optionsAvecValeur(options: number[], valeur: number | null): number[] {
	if (valeur === null || options.includes(valeur)) return options;
	return [...options, valeur].sort((a, b) => a - b);
}

/** Jour `AAAA-MM-JJ` d'une date-heure, à l'heure de la ferme. */
export function jourFerme(iso: string): string {
	return versDateTimeLocale(iso).slice(0, 10);
}

/** Historique : du plus récent au plus ancien, limité au jour choisi (heure de la ferme) s'il y en a un. */
export function historiqueMesures<M extends { id: number; date_heure_prelevement: string }>(mesures: M[], jour: string): M[] {
	return mesures
		.filter((mesure) => !jour || jourFerme(mesure.date_heure_prelevement) === jour)
		.sort(
			(a, b) =>
				new Date(b.date_heure_prelevement).getTime() - new Date(a.date_heure_prelevement).getTime() || b.id - a.id,
		);
}
