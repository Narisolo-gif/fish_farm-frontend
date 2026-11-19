import type { BassinPayload } from "@/app/features/production/shared/bassins/types/bassin.types";

/** Catégories qui reçoivent des hapas (`apps/bassins/services.py`, `creer_hapa`). */
const CATEGORIES_AVEC_HAPAS = new Set(["STOCKS", "TRAITEMENT", "REPRODUCTION"]);

export function accepteHapas(categorie: string): boolean {
	return CATEGORIES_AVEC_HAPAS.has(categorie);
}

/** Saisie du formulaire → corps de création : textes rognés, nombres convertis, hapas seulement si la catégorie en accepte. */
export function corpsBassin(saisie: {
	reference: string;
	categorie: string;
	capacity: string;
	hapas: { nom: string; capacity: string }[];
}): BassinPayload {
	return {
		reference: saisie.reference.trim(),
		categorie: saisie.categorie,
		capacity: Number(saisie.capacity),
		hapas: accepteHapas(saisie.categorie)
			? saisie.hapas.map((hapa) => ({
					nom: hapa.nom.trim(),
					...(hapa.capacity.trim() ? { capacity: Number(hapa.capacity) } : {}),
				}))
			: [],
	};
}
