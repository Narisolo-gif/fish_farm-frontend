import type { LignePeriode, TypeProvendeCode } from "@/app/features/production/shared/provende-ui/types/provende.types";

/** Règle backend `MAX_JOURS_PERIODE`. */
export const PERIODE_MAX_JOURS = 31;
/** Plafond backend de `quantite_g` (colonne de 10 chiffres dont 3 décimales, en kg). */
export const QUANTITE_MAX_G = 9_999_999_999;
/** Clé de saisie d'un bassin sans hapa. */
export const CLE_BASSIN = "bassin";

/** Jour (YYYY-MM-DD) au sens du backend (TIME_ZONE = Indian/Antananarivo). */
export function jourLocal(date: Date = new Date()) {
	return new Intl.DateTimeFormat("en-CA", {
		timeZone: "Indian/Antananarivo",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format(date);
}

function enJours(jour: string) {
	return Date.parse(`${jour}T00:00:00Z`) / 86_400_000;
}

/** Nombre de jours de la période, bornes comprises ; null si elle est incomplète ou inversée. */
export function nombreJours(debut: string, fin: string) {
	if (!debut || !fin) return null;
	const jours = enJours(fin) - enJours(debut) + 1;
	return Number.isFinite(jours) && jours >= 1 ? jours : null;
}

/** Contrôles du backend sur `date_fin`, faits avant l'envoi. */
export function erreurPeriode(debut: string, fin: string, aujourdhui: string) {
	if (!debut || !fin) return null;
	if (fin > aujourdhui) return "La date de fin ne peut pas être après aujourd'hui.";
	const jours = nombreJours(debut, fin);
	if (jours === null) return "La date de fin ne peut pas précéder la date de début.";
	if (jours > PERIODE_MAX_JOURS) {
		return `Une période ne peut pas dépasser ${PERIODE_MAX_JOURS} jours (ici ${jours}).`;
	}
	return null;
}

/** Bassin de traitement : provende Traitement seule ; ailleurs : tous les types sauf Traitement. */
export function provendeAutorisee(code: TypeProvendeCode | undefined, categorieBassin: string | null | undefined) {
	if (code === undefined) return false;
	return categorieBassin === "TRAITEMENT" ? code === "TRAITEMENT" : code !== "TRAITEMENT";
}

/** Clé de saisie d'une cible : l'id du hapa, ou `bassin`. */
export function cleCible(idHapa: number | null) {
	return idHapa === null ? CLE_BASSIN : String(idHapa);
}

/**
 * Lignes à envoyer : une ligne vide ou à 0 n'est pas envoyée (« rien reçu »).
 * `valide` : au moins une quantité, et aucune erreur locale.
 */
export function lignesPeriode(cibles: { id_hapa: number | null }[], saisies: Record<string, string>) {
	const lignes: LignePeriode[] = [];
	const erreurs: Record<string, string> = {};
	for (const cible of cibles) {
		const cle = cleCible(cible.id_hapa);
		const texte = (saisies[cle] ?? "").trim();
		if (texte === "") continue;
		if (!/^\d+$/.test(texte)) {
			erreurs[cle] = "Nombre entier de grammes.";
			continue;
		}
		const grammes = Number(texte);
		if (grammes > QUANTITE_MAX_G) {
			erreurs[cle] = `Au plus ${QUANTITE_MAX_G.toLocaleString("fr-FR").replace(/[  ]/g, " ")} g.`;
			continue;
		}
		if (grammes === 0) continue;
		lignes.push(cible.id_hapa === null ? { quantite_g: grammes } : { id_hapa: cible.id_hapa, quantite_g: grammes });
	}
	const totalG = lignes.reduce((total, ligne) => total + ligne.quantite_g, 0);
	return {
		lignes,
		totalG,
		nombreCibles: lignes.length,
		erreurs,
		valide: lignes.length > 0 && Object.keys(erreurs).length === 0,
	};
}

export function formatGrammes(grammes: number) {
	return `${grammes.toLocaleString("fr-FR")} g`;
}

function jourMois(jour: string) {
	const [, mois, date] = jour.split("-");
	return `${date}/${mois}`;
}

/** « du 21/11 au 27/11 (7 j) », ou « le 27/11 (1 j) ». */
export function formatPeriode(debut: string, fin: string, jours: number) {
	const periode = debut === fin ? `le ${jourMois(fin)}` : `du ${jourMois(debut)} au ${jourMois(fin)}`;
	return `${periode} (${jours} j)`;
}
