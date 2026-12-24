import type { DureeTraitement, EtatDuree } from "@/app/features/production/traitement/types/traitement.types";

function jours(nombre: number) {
	return `${nombre} jour${Math.abs(nombre) > 1 ? "s" : ""}`;
}

/** « Jour 12 sur 25 ». */
export function libelleJour(duree: DureeTraitement) {
	return `Jour ${duree.jour_de_traitement} sur ${duree.duree_prevue_jours}`;
}

/** Traitement ouvert : « 13 jours restants » ou « En retard de 3 jours » ; rien une fois clôturé. */
export function libelleRestant(duree: DureeTraitement, statut: "EN_COURS" | "CLOTUREE") {
	if (statut !== "EN_COURS") return null;
	if (duree.jours_restants < 0) return `En retard de ${jours(-duree.jours_restants)}`;
	return `${jours(duree.jours_restants)} restant${duree.jours_restants > 1 ? "s" : ""}`;
}

/** Avancement en % (jour ÷ durée prévue), entre 0 et 100. */
export function progressionDuree(duree: DureeTraitement) {
	if (duree.duree_prevue_jours <= 0) return 100;
	const pourcentage = Math.round((duree.jour_de_traitement / duree.duree_prevue_jours) * 100);
	return Math.min(100, Math.max(0, pourcentage));
}

const BADGES: Partial<Record<EtatDuree, { libelle: string; classe: string }>> = {
	EN_RETARD: { libelle: "En retard", classe: "badge-red" },
	CLOTURE_ANTICIPEE: { libelle: "Clôturé en avance", classe: "badge-blue" },
	CLOTURE_DANS_LES_TEMPS: { libelle: "Clôturé dans les temps", classe: "badge-green" },
};

/** Badge de l'état de durée ; aucun pour un traitement en cours dans les temps (le statut suffit). */
export function badgeDuree(etat: string | null | undefined) {
	return (etat && BADGES[etat as EtatDuree]) || null;
}
