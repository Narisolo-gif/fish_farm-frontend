import type { MouvementEffectif as SharedMouvementEffectif } from "@/app/features/production/shared/mortalite-ui/types/mortalite.types";
import { can } from "@/lib/permissions";

export type LotStade ="CREEE" | "EN_TRAITEMENT" | "EN_STOCK" | "EN_GROSSISSEMENT" | "CLOTUREE";
export type LotParcours = "TRAITEMENT_REQUIS" | "SANS_TRAITEMENT";
export type LotEspece = "CARPE" | "TILAPIA";

export type LotEclosionContribution = {
	id_eclosion: number;
	reference_eclosion: string;
	quantite_alevins: number;
};

export type LotRecord = {
	id: number;
	reference: string;
	id_eclosion: number | null;
	reference_eclosion: string | null;
	eclosions?: LotEclosionContribution[];
	date_creation: string;
	espece: LotEspece | string;
	id_utilisateur_createur: number;
	quantite_initiale: number;
	parcours_production: LotParcours;
	stade: LotStade;
	observations: string;
	created_at: string;
	updated_at: string;
};

export function getLotEclosionContributions(
	lot: Pick<LotRecord, "eclosions" | "id_eclosion" | "reference_eclosion" | "quantite_initiale">,
): LotEclosionContribution[] {
	if (lot.eclosions?.length) return lot.eclosions;
	if (lot.id_eclosion === null || !lot.reference_eclosion) return [];
	return [{
		id_eclosion: lot.id_eclosion,
		reference_eclosion: lot.reference_eclosion,
		quantite_alevins: lot.quantite_initiale,
	}];
}

type MouvementEffectif = Pick<
	SharedMouvementEffectif,
	"id" | "type_mouvement" | "sens" | "quantite" | "lot_origine" | "annule_mouvement"
>;

export type LotEffectif = {
	/** Effectif vivant actuel selon le registre des mouvements (quantité initiale tant que le lot n'est pas placé). */
	vivant: number;
	mortalite: number;
	perte: number;
	/** false tant qu'aucun mouvement n'est rattaché au lot (stade « Créé »). */
	aDesMouvements: boolean;
};

/**
 * Le registre `effectifs` ne stocke pas d'effectif : il se calcule par Σ(sens × quantité).
 * Les mouvements annulés et leurs annulations sont exclus des totaux de mortalité et de perte.
 */
export function computeLotEffectif(lot: Pick<LotRecord, "id" | "quantite_initiale">, mouvements: MouvementEffectif[]): LotEffectif {
	const duLot = mouvements.filter((mouvement) => mouvement.lot_origine === lot.id);
	if (duLot.length === 0) {
		return { vivant: lot.quantite_initiale, mortalite: 0, perte: 0, aDesMouvements: false };
	}

	const annules = new Set(
		duLot.flatMap((mouvement) => (mouvement.annule_mouvement === null ? [] : [mouvement.annule_mouvement])),
	);
	const totalPour = (type: string) =>
		duLot
			.filter((mouvement) => mouvement.type_mouvement === type && !annules.has(mouvement.id))
			.reduce((total, mouvement) => total + mouvement.quantite, 0);

	return {
		vivant: duLot.reduce((total, mouvement) => total + mouvement.sens * mouvement.quantite, 0),
		mortalite: totalPour("MORTALITE"),
		perte: totalPour("PERTE"),
		aDesMouvements: true,
	};
}

export type LotCreatePayload = {
	reference: string;
	eclosions: Array<Pick<LotEclosionContribution, "id_eclosion" | "quantite_alevins">>;
	date_creation: string;
	parcours_production: LotParcours;
	observations: string;
};

export type LotUpdatePayload = Pick<LotCreatePayload, "reference" | "date_creation" | "observations">;

export const LOT_STADE_LABELS: Record<LotStade, string> = {
	CREEE: "Créé",
	EN_TRAITEMENT: "En traitement",
	EN_STOCK: "En stock",
	EN_GROSSISSEMENT: "En grossissement",
	CLOTUREE: "Clôturé",
};

export const LOT_STADE_BADGES: Record<LotStade, string> = {
	CREEE: "badge-green",
	EN_TRAITEMENT: "badge-amber",
	EN_STOCK: "badge-blue",
	EN_GROSSISSEMENT: "badge-blue",
	CLOTUREE: "",
};

export const LOT_PARCOURS_LABELS: Record<LotParcours, string> = {
	TRAITEMENT_REQUIS: "Traitement requis",
	SANS_TRAITEMENT: "Sans traitement",
};

export const LOT_ESPECE_LABELS: Record<string, string> = {
	CARPE: "Carpe",
	TILAPIA: "Tilapia",
};

export function getStadeLabel(stade: string) {
	return LOT_STADE_LABELS[stade as LotStade] ?? stade;
}

export function getStadeBadgeClass(stade: string) {
	return `badge ${LOT_STADE_BADGES[stade as LotStade] ?? ""}`.trim();
}

/** Règle du backend : un lot clôturé n'est plus modifiable. */
export function canEditLot(lot: Pick<LotRecord, "stade">) {
	return lot.stade !== "CLOTUREE";
}

/**
 * Traitement, mise en stock, mouvements d'effectifs et grossissement protègent le lot
 * (on_delete=PROTECT) : seul un lot encore au stade « Créé » peut être supprimé.
 */
export function canDeleteLot(lot: Pick<LotRecord, "stade">) {
	return lot.stade === "CREEE";
}

/** Étapes du cycle de vie selon le parcours (pas de traitement pour SANS_TRAITEMENT). */
/**
 * Actions de gestion d'un lot pour un rôle : le droit API (matrice) et la règle de stade
 * du backend doivent être réunis. Pas de clôture directe : la route est bloquée (404).
 */
export function actionsLot(
	role: string | null | undefined,
	lot: Pick<LotRecord, "stade">,
): { modifier: boolean; supprimer: boolean } {
	return {
		modifier: can(role, "lots", "partial_update") && canEditLot(lot),
		supprimer: can(role, "lots", "destroy") && canDeleteLot(lot),
	};
}

export function getLotSteps(parcours: string): LotStade[] {
	return parcours === "SANS_TRAITEMENT"
		? ["CREEE", "EN_STOCK", "EN_GROSSISSEMENT", "CLOTUREE"]
		: ["CREEE", "EN_TRAITEMENT", "EN_STOCK", "EN_GROSSISSEMENT", "CLOTUREE"];
}
