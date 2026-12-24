export type CategorieBassin = "REPRODUCTION" | "ECLOSERIE" | "TRAITEMENT" | "STOCKS" | "GROSSISSEMENT";

export const CATEGORIES_BASSIN: { value: CategorieBassin; label: string }[] = [
	{ value: "REPRODUCTION", label: "Reproduction" },
	{ value: "ECLOSERIE", label: "Écloserie" },
	{ value: "TRAITEMENT", label: "Traitement" },
	{ value: "STOCKS", label: "Stocks" },
	{ value: "GROSSISSEMENT", label: "Grossissement" },
];

export function categorieLabel(categorie: string) {
	return CATEGORIES_BASSIN.find((item) => item.value === categorie)?.label ?? categorie;
}

export type HapaRecord = {
	id: number;
	reference?: string | null;
	nom: string;
	capacity?: number | null;
	actif: boolean;
	statut: string;
};

export type BassinRecord = {
	id: number;
	reference: string;
	categorie: CategorieBassin | string;
	capacity: number;
	statut: "ACTIF" | "INACTIF" | string;
	hapas: HapaRecord[];
};

/** Corps de `POST bassins/` : hapas imbriqués (nom, capacité facultative). */
export type BassinPayload = {
	reference: string;
	categorie: string;
	capacity: number;
	hapas: { nom: string; capacity?: number }[];
};
