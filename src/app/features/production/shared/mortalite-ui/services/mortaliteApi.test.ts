import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/apiMock";
import { filtresEvenements, getEvenements } from "./mortaliteApi";

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("mortaliteApi", () => {
	it("lit les mortalités et pertes d'un lot avec ?lot=", async () => {
		const { appels } = mockApi(() => ({ body: { results: [{ id: 1, id_lot: 9 }] } }));
		expect(await getEvenements({ lot: 9 })).toEqual([{ id: 1, id_lot: 9 }]);
		expect(appels[0].url).toMatch(/\/api\/v1\/effectifs\/evenements-mortalite-perte\/\?lot=9$/);
	});

	it("journal d'un lot : filtre par lot seul, sans bassin ni date", () => {
		expect(filtresEvenements({ bassinId: 2, lotId: 9, dateMin: "2026-11-01" })).toEqual({ lot: 9 });
	});

	it("journal d'un bassin : filtre par bassin et date de début", () => {
		expect(filtresEvenements({ bassinId: 2, lotId: null, dateMin: "2026-11-01" })).toEqual({
			bassin: 2,
			date_min: "2026-11-01",
		});
		expect(filtresEvenements({ bassinId: 2, lotId: null, dateMin: null })).toEqual({ bassin: 2 });
	});
});
