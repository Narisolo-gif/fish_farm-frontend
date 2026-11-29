import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/apiClient";
import { mockApi } from "@/test/apiMock";
import { apercuClotureStock, cloturerStock, createStock } from "./stockApi";

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("stockApi", () => {
	it("met en stock avec la destination de chaque hapa, sans finalité", async () => {
		const corps = {
			id_lot: 9,
			id_bassin: 4,
			date_mise_en_stock: "2026-11-18",
			justification_ecart: "",
			observation: "",
			hapas: [
				{ id_hapa: 21, effectif_entrant: 600, destination: "GROSSISSEMENT" as const },
				{ id_hapa: 22, effectif_entrant: 370, destination: "VENTE" as const },
			],
		};
		const { appels } = mockApi(() => ({ status: 201, body: { id: 3, finalite: "MIXTE" } }));
		await createStock(corps);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].url).toMatch(/\/api\/v1\/stocks\/$/);
		expect(appels[0].body).toEqual(corps);
		expect(appels[0].body).not.toHaveProperty("finalite");
	});

	it("un refus sur la date remonte sous la clé date_mise_en_stock", async () => {
		mockApi(() => ({
			status: 400,
			body: { date_mise_en_stock: ["La mise en stock ne peut pas précéder la clôture du traitement (2026-11-15)."] },
		}));
		const erreur = await createStock({
			id_lot: 9,
			id_bassin: 4,
			date_mise_en_stock: "2026-11-10",
			justification_ecart: "",
			observation: "",
			hapas: [{ id_hapa: 21, effectif_entrant: 970, destination: "GROSSISSEMENT" }],
		}).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect((erreur as ApiError).fieldErrors.date_mise_en_stock).toEqual([
			"La mise en stock ne peut pas précéder la clôture du traitement (2026-11-15).",
		]);
	});

	it("lit l'aperçu de clôture d'un lot 100 % vente", async () => {
		const apercu = {
			cloturable: false,
			raison_refus: "Il reste 40 poissons dans les hapas vente.",
			effectif_restant: 40,
			lignes: [{ id_hapa: 2, nom_hapa: "STOCK-V", effectif: 40 }],
			stade: "EN_STOCK",
		};
		const { appels } = mockApi(() => ({ body: apercu }));
		expect(await apercuClotureStock(3)).toEqual(apercu);
		expect(appels[0].method).toBe("GET");
		expect(appels[0].url).toMatch(/\/api\/v1\/stocks\/3\/apercu-cloture\/$/);
	});

	it("clôture le lot avec un corps vide", async () => {
		const reponse = { id_lot: 1, reference_lot: "LOT-API-VENTE", stade: "CLOTUREE" };
		const { appels } = mockApi(() => ({ body: reponse }));
		expect(await cloturerStock(3)).toEqual(reponse);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].url).toMatch(/\/api\/v1\/stocks\/3\/cloturer\/$/);
		expect(appels[0].body).toBeNull();
	});

	it("un refus de clôture remonte sous la clé id_lot", async () => {
		mockApi(() => ({ status: 400, body: { id_lot: ["Les hapas vente ne sont pas vides."] } }));
		const erreur = await cloturerStock(3).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect((erreur as ApiError).fieldErrors.id_lot).toEqual(["Les hapas vente ne sont pas vides."]);
	});
});
