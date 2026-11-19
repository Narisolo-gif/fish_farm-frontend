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

/** Choix proposés en modification : la valeur enregistrée reste sélectionnable même hors de la liste. */
export function optionsAvecValeur(options: number[], valeur: number | null): number[] {
	if (valeur === null || options.includes(valeur)) return options;
	return [...options, valeur].sort((a, b) => a - b);
}
