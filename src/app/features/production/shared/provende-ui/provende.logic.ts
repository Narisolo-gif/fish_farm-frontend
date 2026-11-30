import {
	toKg,
	type ConsommationProvende,
	type CumulCible,
	type LignePeriode,
	type StatutConsommation,
	type TypeProvendeCode,
} from "@/app/features/production/shared/provende-ui/types/provende.types";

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

/** Écart maximal entre les lignes d'un même envoi (créées dans une seule transaction). */
const ECART_ENVOI_MS = 10_000;

export type GroupeSaisies = {
	cle: string;
	ids: number[];
	date_debut: string;
	date_fin: string;
	nombre_jours: number;
	/** « du 21/11 au 27/11 (7 j) ». */
	periode: string;
	id_provende: number;
	reference_provende: string;
	type_provende: string;
	statut: StatutConsommation;
	observation: string;
	motif_annulation: string;
	created_at: string;
	totalG: number;
	lignes: { id: number; id_hapa: number | null; nom_hapa: string | null; quantite_g: number }[];
};

/**
 * Champs de période d'une saisie, complétés comme le backend (`jours_periode`) quand ils manquent :
 * saisie antérieure au retour 4, ou backend qui ne les renvoie pas encore. Elle couvre alors
 * un seul jour, celui de `date_distribution` à l'heure de la ferme.
 */
export function normaliserSaisie(saisie: ConsommationProvende): ConsommationProvende {
	const dateFin = saisie.date_fin ?? jourLocal(new Date(saisie.date_distribution));
	const dateDebut = saisie.date_debut ?? dateFin;
	return {
		...saisie,
		date_debut: dateDebut,
		date_fin: dateFin,
		nombre_jours: saisie.nombre_jours ?? nombreJours(dateDebut, dateFin) ?? 1,
		quantite_g: saisie.quantite_g ?? Math.round(toKg(saisie.quantite_kg) * 1000),
	};
}

/**
 * Une saisie par période crée une ligne par hapa : on les regroupe comme à l'écran de saisie.
 * Même période, provende, statut, auteur et observation, créées à quelques secondes d'écart,
 * sans hapa en double. Les plus récentes d'abord.
 */
export function groupesSaisies(consommations: ConsommationProvende[]): GroupeSaisies[] {
	const triees = consommations.map(normaliserSaisie).sort(
		(a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id,
	);
	const groupes: (GroupeSaisies & { cleEnvoi: string; dernier: number })[] = [];
	for (const saisie of triees) {
		const cleEnvoi = [
			saisie.date_debut,
			saisie.date_fin,
			saisie.id_provende,
			saisie.statut,
			saisie.id_user,
			saisie.observation,
		].join("|");
		const creation = Date.parse(saisie.created_at);
		const groupe = groupes.find(
			(candidat) =>
				candidat.cleEnvoi === cleEnvoi &&
				Math.abs(creation - candidat.dernier) <= ECART_ENVOI_MS &&
				!candidat.lignes.some((ligne) => ligne.id_hapa === saisie.id_hapa),
		);
		const ligne = { id: saisie.id, id_hapa: saisie.id_hapa, nom_hapa: saisie.nom_hapa, quantite_g: saisie.quantite_g };
		if (groupe) {
			groupe.ids.push(saisie.id);
			groupe.lignes.push(ligne);
			groupe.totalG += saisie.quantite_g;
			groupe.dernier = creation;
			if (!groupe.motif_annulation) groupe.motif_annulation = saisie.motif_annulation;
			continue;
		}
		groupes.push({
			cle: String(saisie.id),
			cleEnvoi,
			dernier: creation,
			ids: [saisie.id],
			date_debut: saisie.date_debut,
			date_fin: saisie.date_fin,
			nombre_jours: saisie.nombre_jours,
			periode: formatPeriode(saisie.date_debut, saisie.date_fin, saisie.nombre_jours),
			id_provende: saisie.id_provende,
			reference_provende: saisie.reference_provende,
			type_provende: saisie.type_provende,
			statut: saisie.statut,
			observation: saisie.observation,
			motif_annulation: saisie.motif_annulation,
			created_at: saisie.created_at,
			totalG: saisie.quantite_g,
			lignes: [ligne],
		});
	}
	return groupes
		.sort((a, b) => b.dernier - a.dernier || a.ids[0] - b.ids[0])
		.map((groupe) => {
			const { cleEnvoi, dernier, ...reste } = groupe;
			void cleEnvoi;
			void dernier;
			return reste;
		});
}

const LIBELLES_STADE: Record<string, string> = {
	EN_TRAITEMENT: "du traitement",
	EN_STOCK: "de la mise en stock",
	EN_GROSSISSEMENT: "du grossissement",
};

/** « Total donné depuis le début du traitement » : complément du libellé selon le stade du lot. */
export function libelleStade(stade: string | null | undefined) {
	return (stade && LIBELLES_STADE[stade]) || "du stade";
}

/** Total du cumul, limité aux hapas de l'opération si `hapaIds` est fourni. */
export function resumeCumul(cibles: CumulCible[], hapaIds: ReadonlySet<number> | null) {
	const retenues = hapaIds ? cibles.filter((cible) => cible.id_hapa !== null && hapaIds.has(cible.id_hapa)) : cibles;
	const ouvertures = retenues.flatMap((cible) => (cible.date_ouverture_stade ? [cible.date_ouverture_stade] : []));
	const dernieres = retenues.flatMap((cible) => (cible.derniere_saisie ? [cible.derniere_saisie] : []));
	return {
		cibles: retenues,
		totalKg: retenues.reduce((total, cible) => total + toKg(cible.total_kg), 0),
		ouverture: ouvertures.length > 0 ? ouvertures.sort()[0] : null,
		derniere: dernieres.length > 0 ? dernieres.sort().at(-1)! : null,
		stade: libelleStade(retenues.find((cible) => cible.lot)?.lot?.stade),
	};
}
