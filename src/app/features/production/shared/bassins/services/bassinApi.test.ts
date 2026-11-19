import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/apiMock";
import { ApiError } from "@/lib/apiErrors";
import { creerBassin, creerHapa, getBassin, getBassins, modifierBassin, modifierHapa } from "./bassinApi";

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("bassinApi", () => {
	it("getBassins : GET /api/v1/bassins/ ; getBassin : …/{id}/", async () => {
		const { appels } = mockApi(() => ({ body: { results: [] } }));
		await getBassins();
		await getBassin(4);
		expect(appels[0].url).toMatch(/\/api\/v1\/bassins\/$/);
		expect(appels[1].url).toMatch(/\/api\/v1\/bassins\/4\/$/);
	});

	it("creerBassin : POST avec les hapas imbriqués", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 9 } }));
		const corps = { reference: "ST-01", categorie: "STOCKS", capacity: 5000, hapas: [{ nom: "H1" }] };
		await creerBassin(corps);
		expect(appels[0].url).toMatch(/\/api\/v1\/bassins\/$/);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual(corps);
	});

	it("un 400 (référence déjà utilisée) remonte en fieldErrors", async () => {
		mockApi(() => ({ status: 400, body: { reference: ["bassin avec ce reference existe déjà."] } }));
		const erreur = await creerBassin({ reference: "ST-01", categorie: "STOCKS", capacity: 1, hapas: [] }).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect((erreur as ApiError).fieldErrors.reference).toEqual(["bassin avec ce reference existe déjà."]);
	});

	it("modifierBassin : PATCH …/{id}/", async () => {
		const { appels } = mockApi(() => ({ body: { id: 4 } }));
		await modifierBassin(4, { statut: "INACTIF" });
		expect(appels[0].url).toMatch(/\/api\/v1\/bassins\/4\/$/);
		expect(appels[0].method).toBe("PATCH");
		expect(appels[0].body).toEqual({ statut: "INACTIF" });
	});

	it("creerHapa : POST /api/v1/bassins/hapas/ ; modifierHapa : PATCH …/hapas/{id}/", async () => {
		const { appels } = mockApi(() => ({ body: { id: 2 } }));
		await creerHapa({ bassin: 4, nom: "H3" });
		await modifierHapa(2, { actif: false });
		expect(appels[0].url).toMatch(/\/api\/v1\/bassins\/hapas\/$/);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual({ bassin: 4, nom: "H3" });
		expect(appels[1].url).toMatch(/\/api\/v1\/bassins\/hapas\/2\/$/);
		expect(appels[1].method).toBe("PATCH");
		expect(appels[1].body).toEqual({ actif: false });
	});
});
