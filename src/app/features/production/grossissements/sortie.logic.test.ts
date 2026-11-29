import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/apiErrors";
import {
	echantillonNonConforme,
	etapeComplete,
	libelleCourt,
	nettoyerPayload,
	pourcentageEchantillon,
	stocksSortables,
} from "./sortie.logic";

describe("nettoyerPayload", () => {
	it("n'envoie pas les champs vides et convertit les entiers", () => {
		expect(
			nettoyerPayload({
				id_lot: "12",
				id_bassin_destination: "4",
				date_pesee_initiale: "2026-11-18",
				pourcentage_echantillon: "10",
				nombre_poissons_peses: " 30 ",
				poids_total_g: "",
				code: "  ",
				date_mise_en_place: "2026-11-18",
				effectif_entrant: "",
				justification_ecart: "",
				observation: "",
			}),
		).toEqual({
			id_lot: 12,
			id_bassin_destination: 4,
			date_pesee_initiale: "2026-11-18",
			pourcentage_echantillon: "10",
			nombre_poissons_peses: 30,
			date_mise_en_place: "2026-11-18",
		});
	});

	it("garde les décimaux en texte, virgule remplacée par un point", () => {
		expect(nettoyerPayload({ id_lot: "1", id_bassin_destination: "2", poids_total_g: "1250,5", pourcentage_echantillon: "12,5" })).toEqual({
			id_lot: 1,
			id_bassin_destination: 2,
			poids_total_g: "1250.5",
			pourcentage_echantillon: "12.5",
		});
	});

	it("ignore les clés que le backend refuse", () => {
		expect(nettoyerPayload({ id_lot: "1", id_bassin_destination: "2", poids_initial_g: "5" })).toEqual({
			id_lot: 1,
			id_bassin_destination: 2,
		});
	});
});

describe("echantillonNonConforme", () => {
	it("reconnaît le 400 « échantillon sous la cible » du guide", () => {
		const lignes = [{ id_lot: 1, reference_lot: "L-1", nombre_poissons_peses: 3, taille_echantillon_cible: 20 }];
		const erreur = new ApiError("x", 400, {}, "", { echantillon_non_conforme: "Échantillon trop petit.", lignes_non_conformes: lignes });
		expect(echantillonNonConforme(erreur)).toEqual({ message: "Échantillon trop petit.", lignes });
	});

	it("renvoie null pour un autre 400 ou une autre erreur", () => {
		expect(echantillonNonConforme(new ApiError("x", 400, { code: ["Déjà utilisé."] }, "", { code: ["Déjà utilisé."] }))).toBeNull();
		expect(echantillonNonConforme(new Error("réseau"))).toBeNull();
	});
});

describe("stocksSortables", () => {
	const stock = (id: number, id_lot: number, finalite: string | null) => ({ id, id_lot, finalite });
	it("garde les stocks à finalité grossissement ou mixte dont le lot est encore en stock", () => {
		const stocks = [
			stock(1, 10, "GROSSISSEMENT"),
			stock(2, 11, "VENTE"),
			stock(3, 12, "GROSSISSEMENT"),
			stock(4, 13, null),
			stock(5, 14, "MIXTE"),
		];
		const lots = [
			{ id: 10, stade: "EN_STOCK" },
			{ id: 11, stade: "EN_STOCK" },
			{ id: 12, stade: "EN_GROSSISSEMENT" },
			{ id: 13, stade: "EN_STOCK" },
			{ id: 14, stade: "EN_STOCK" },
		];
		expect(stocksSortables(stocks, lots).map((s) => s.id)).toEqual([1, 5]);
	});
});

describe("pourcentageEchantillon", () => {
	it("poissons pesés ÷ effectif sortant × 100, arrondi à 2 décimales", () => {
		expect(pourcentageEchantillon(30, 1200)).toBe(2.5);
		expect(pourcentageEchantillon(1, 3)).toBe(33.33);
	});

	it("null tant que le nombre pesé ou l'effectif manque", () => {
		expect(pourcentageEchantillon(null, 1200)).toBeNull();
		expect(pourcentageEchantillon(30, null)).toBeNull();
		expect(pourcentageEchantillon(30, 0)).toBeNull();
	});
});

describe("etapeComplete", () => {
	const base = { id_lot: 1, id_bassin_destination: 2 };

	it("étape 1 (sortie) : lot, bassin et aperçu reçu, sans erreur sur ces champs", () => {
		expect(etapeComplete(1, base, {}, true)).toBe(true);
		expect(etapeComplete(1, base, {}, false)).toBe(false);
		expect(etapeComplete(1, { id_lot: 1 } as never, {}, true)).toBe(false);
		expect(etapeComplete(1, base, { id_bassin_destination: ["Bassin plein."] }, true)).toBe(false);
	});

	it("étape 2 (pesée) : date, poissons pesés et poids total, sans erreur sur ces champs", () => {
		const pesee = { ...base, date_pesee_initiale: "2026-11-18", nombre_poissons_peses: 30, poids_total_g: "1250" };
		expect(etapeComplete(2, pesee, {}, true)).toBe(true);
		expect(etapeComplete(2, { ...pesee, poids_total_g: undefined }, {}, true)).toBe(false);
		expect(etapeComplete(2, pesee, { nombre_poissons_peses: ["Dépasse la quantité sortie."] }, true)).toBe(false);
		// Une erreur sur un champ d'une autre étape ne bloque pas celle-ci.
		expect(etapeComplete(2, pesee, { code: ["Déjà utilisé."] }, true)).toBe(true);
	});
});

describe("libelleCourt", () => {
	it("tronque avec une ellipse au-delà de la longueur maximale", () => {
		expect(libelleCourt("LOT-2026-ECLOSERIE-TILAPIA-0001", 20)).toBe("LOT-2026-ECLOSERIE-…");
		expect(libelleCourt("L-001", 20)).toBe("L-001");
	});
});
