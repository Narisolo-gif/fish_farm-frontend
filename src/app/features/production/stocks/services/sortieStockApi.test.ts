import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/apiClient";
import { mockApi } from "@/test/apiMock";
import * as sortieStockApi from "./sortieStockApi";

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("sortieStockApi", () => {
	it("lit les sorties d'un lot avec ?lot=", async () => {
		const { appels } = mockApi(() => ({ body: { results: [{ id: 1 }] } }));
		expect(await sortieStockApi.getSortiesDuLot(9)).toEqual([{ id: 1 }]);
		expect(appels[0].url).toMatch(/\/api\/v1\/effectifs\/sorties-stock\/\?lot=9$/);
	});

	it("filtre les sorties d'un lot par type avec ?type_sortie=", async () => {
		const { appels } = mockApi(() => ({ body: [] }));
		await sortieStockApi.getSortiesDuLot(9, "VENTE");
		expect(appels[0].url).toMatch(/\/api\/v1\/effectifs\/sorties-stock\/\?lot=9&type_sortie=VENTE$/);
	});

	it("annule une sortie avec le corps {motif}", async () => {
		const { appels } = mockApi(() => ({ body: { id: 1, statut: "ANNULEE" } }));
		await sortieStockApi.annulerSortie(1, "Erreur de bassin");
		expect(appels[0].method).toBe("POST");
		expect(appels[0].url).toMatch(/\/api\/v1\/effectifs\/sorties-stock\/1\/annuler\/$/);
		expect(appels[0].body).toEqual({ motif: "Erreur de bassin" });
	});

	it("lit l'aperçu de vente d'un lot avec ?id_lot=", async () => {
		const apercu = { id_lot: 1, lignes: [{ id_hapa: 2, nom_hapa: "STOCK-V", effectif: 40 }] };
		const { appels } = mockApi(() => ({ body: apercu }));
		expect(await sortieStockApi.apercuVente(1)).toEqual(apercu);
		expect(appels[0].method).toBe("GET");
		expect(appels[0].url).toMatch(/\/api\/v1\/effectifs\/sorties-stock\/apercu-vente\/\?id_lot=1$/);
	});

	it("passe la date à l'aperçu de vente quand elle est donnée", async () => {
		const { appels } = mockApi(() => ({ body: { id_lot: 1, lignes: [] } }));
		await sortieStockApi.apercuVente(1, "2026-11-29");
		expect(appels[0].url).toMatch(/\/apercu-vente\/\?id_lot=1&date=2026-11-29$/);
	});

	it("enregistre une vente avec exactement le corps du formulaire", async () => {
		const corps = {
			id_lot: 1,
			date_sortie: "2026-11-28T12:00:00+03:00",
			lignes: [{ id_hapa: 2, quantite: 10 }],
			observation: "Vente au marché",
		};
		const { appels } = mockApi(() => ({ status: 201, body: { id: 1, type_sortie: "VENTE", id_bassin_destination: null } }));
		const sortie = await sortieStockApi.enregistrerVente(corps);
		expect(sortie.type_sortie).toBe("VENTE");
		expect(appels[0].method).toBe("POST");
		expect(appels[0].url).toMatch(/\/api\/v1\/effectifs\/sorties-stock\/vente\/$/);
		expect(appels[0].body).toEqual(corps);
	});

	it("un dépassement de vente remonte sous la clé lignes", async () => {
		const message = "Le hapa STOCK-V ne contient que 30 poissons du lot LOT-API-VENTE : impossible d'en vendre 1000.";
		mockApi(() => ({ status: 400, body: { lignes: message } }));
		const erreur = await sortieStockApi
			.enregistrerVente({ id_lot: 1, lignes: [{ id_hapa: 2, quantite: 1000 }] })
			.catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect((erreur as ApiError).fieldErrors.lignes).toEqual([message]);
	});

	it("n'expose que la lecture, l'annulation et la vente", () => {
		expect(Object.keys(sortieStockApi).sort()).toEqual([
			"annulerSortie",
			"apercuVente",
			"enregistrerVente",
			"getSortiesDuLot",
		]);
	});
});
