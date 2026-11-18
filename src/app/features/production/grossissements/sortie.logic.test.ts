import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/apiErrors";
import { echantillonNonConforme, nettoyerPayload, stocksSortables } from "./sortie.logic";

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
	it("garde les stocks à finalité grossissement dont le lot est encore en stock", () => {
		const stocks = [stock(1, 10, "GROSSISSEMENT"), stock(2, 11, "VENTE"), stock(3, 12, "GROSSISSEMENT"), stock(4, 13, null)];
		const lots = [
			{ id: 10, stade: "EN_STOCK" },
			{ id: 11, stade: "EN_STOCK" },
			{ id: 12, stade: "EN_GROSSISSEMENT" },
			{ id: 13, stade: "EN_STOCK" },
		];
		expect(stocksSortables(stocks, lots).map((s) => s.id)).toEqual([1]);
	});
});
