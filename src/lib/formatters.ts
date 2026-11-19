type Decimal = string | number | null | undefined;

/** Lit un décimal de l'API (souvent une chaîne, ex. "20.00") ; `null` si absent ou illisible. */
export function parseDecimal(value: Decimal): number | null {
	if (value === null || value === undefined || value === "") {
		return null;
	}
	const nombre = typeof value === "number" ? value : Number(value);
	return Number.isFinite(nombre) ? nombre : null;
}

/** Affiche un décimal au format français ; « — » si absent. */
export function formatDecimal(value: Decimal, digits = 2): string {
	const nombre = parseDecimal(value);
	if (nombre === null) {
		return "—";
	}
	return nombre.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Date du jour `AAAA-MM-JJ` dans le fuseau de la ferme (Indian/Antananarivo). */
export function todayIso(now: Date = new Date()): string {
	return new Intl.DateTimeFormat("en-CA", {
		timeZone: "Indian/Antananarivo",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format(now);
}

/** Liste d'une réponse d'API, paginée ou non. */
export function listResults<T>(data: T[] | { results: T[] }): T[] {
	return Array.isArray(data) ? data : data.results;
}

/** Fuseau de l'exploitation : les dates-heures du backend sont affichées à l'heure de Madagascar. */
const FUSEAU = "Indian/Antananarivo";

function partie(parties: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes) {
	return parties.find((element) => element.type === type)?.value ?? "";
}

/** « 19 novembre 2026 », « 1er décembre 2026 » (+ « 08:07 » si demandé), dans le fuseau donné. */
function enLettres(date: Date, fuseau: string, avecHeure: boolean) {
	const parties = new Intl.DateTimeFormat("fr-FR", {
		timeZone: fuseau,
		year: "numeric",
		month: "long",
		day: "numeric",
		...(avecHeure ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } : {}),
	} as Intl.DateTimeFormatOptions).formatToParts(date);
	const jour = partie(parties, "day");
	const texte = `${jour === "1" ? "1er" : jour} ${partie(parties, "month")} ${partie(parties, "year")}`;
	return avecHeure ? `${texte} à ${partie(parties, "hour")}:${partie(parties, "minute")}` : texte;
}

function lireDateHeure(value: string): Date | null {
	if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return null;
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Date longue, norme de l'application : « 19 novembre 2026 ».
 * Une date seule n'est pas convertie ; une date-heure l'est à l'heure de Madagascar.
 */
export function formatDate(value: string | null | undefined): string {
	if (!value) return "—";
	const dateSeule = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
	if (dateSeule) {
		const date = new Date(Date.UTC(Number(dateSeule[1]), Number(dateSeule[2]) - 1, Number(dateSeule[3])));
		return enLettres(date, "UTC", false);
	}
	const date = lireDateHeure(value);
	return date ? enLettres(date, FUSEAU, false) : value;
}

/** « 19 novembre 2026 à 08:07 », à l'heure de Madagascar. */
export function formatDateHeure(value: string | null | undefined): string {
	if (!value) return "—";
	const date = lireDateHeure(value);
	return date ? enLettres(date, FUSEAU, true) : value;
}
