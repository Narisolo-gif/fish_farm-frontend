import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/apiClient";
import { mockApi } from "@/test/apiMock";
import { createStock } from "./stockApi";

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("stockApi", () => {
	it("met en stock avec exactement le corps du formulaire", async () => {
		const corps = {
			id_lot: 9,
			id_bassin: 4,
			finalite: "GROSSISSEMENT" as const,
			date_mise_en_stock: "2026-11-18",
			justification_ecart: "",
			observation: "",
			hapas: [
				{ id_hapa: 21, effectif_entrant: 600 },
				{ id_hapa: 22, effectif_entrant: 370 },
			],
		};
		const { appels } = mockApi(() => ({ status: 201, body: { id: 3 } }));
		await createStock(corps);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].url).toMatch(/\/api\/v1\/stocks\/$/);
		expect(appels[0].body).toEqual(corps);
	});

	it("un refus sur la date remonte sous la clé date_mise_en_stock", async () => {
		mockApi(() => ({
			status: 400,
			body: { date_mise_en_stock: ["La mise en stock ne peut pas précéder la clôture du traitement (2026-11-15)."] },
		}));
		const erreur = await createStock({
			id_lot: 9,
			id_bassin: 4,
			finalite: "GROSSISSEMENT",
			date_mise_en_stock: "2026-11-10",
			justification_ecart: "",
			observation: "",
			hapas: [{ id_hapa: 21, effectif_entrant: 970 }],
		}).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect((erreur as ApiError).fieldErrors.date_mise_en_stock).toEqual([
			"La mise en stock ne peut pas précéder la clôture du traitement (2026-11-15).",
		]);
	});
});
