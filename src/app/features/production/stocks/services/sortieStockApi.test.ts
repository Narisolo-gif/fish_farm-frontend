import { afterEach, describe, expect, it, vi } from "vitest";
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

	it("annule une sortie avec le corps {motif}", async () => {
		const { appels } = mockApi(() => ({ body: { id: 1, statut: "ANNULEE" } }));
		await sortieStockApi.annulerSortie(1, "Erreur de bassin");
		expect(appels[0].method).toBe("POST");
		expect(appels[0].url).toMatch(/\/api\/v1\/effectifs\/sorties-stock\/1\/annuler\/$/);
		expect(appels[0].body).toEqual({ motif: "Erreur de bassin" });
	});

	it("n'expose plus de brouillon : ni création, ni modification, ni aperçu, ni validation", () => {
		expect(Object.keys(sortieStockApi).sort()).toEqual(["annulerSortie", "getSortiesDuLot"]);
	});
});
