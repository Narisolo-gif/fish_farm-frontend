import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/apiMock";
import { annulerPesee, apercuPesee, corrigerPesee, creerPesee, getPesees } from "./peseeApi";

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("peseeApi", () => {
	it("getPesees : ?lot=", async () => {
		const { appels } = mockApi(() => ({ body: { results: [] } }));
		await getPesees({ lot: 4 });
		expect(appels[0].url).toMatch(/\/api\/v1\/grossissement\/pesees\/\?lot=4$/);
	});

	it("apercuPesee : POST …/pesees/apercu/ avec les champs renseignés", async () => {
		const { appels } = mockApi(() => ({ body: { effectif_vivant: 900 } }));
		await apercuPesee({ id_lot_grossissement: 4, date: "2026-11-18", nombre_poissons_peses: 30 });
		expect(appels[0].url).toMatch(/\/pesees\/apercu\/$/);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual({ id_lot_grossissement: 4, date: "2026-11-18", nombre_poissons_peses: 30 });
	});

	it("creerPesee avec confirmation envoie confirmer_echantillon_non_conforme: true", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 9 } }));
		const pesee = { id_lot_grossissement: 4, date: "2026-11-18", nombre_poissons_peses: 30, poids_total_g: "1250" };
		await creerPesee(pesee, { confirmer: true });
		expect(appels[0].url).toMatch(/\/pesees\/$/);
		expect(appels[0].body).toEqual({ ...pesee, confirmer_echantillon_non_conforme: true });
	});

	it("corrigerPesee : PATCH …/pesees/{id}/ sans date ni lot", async () => {
		const { appels } = mockApi(() => ({ body: { id: 9 } }));
		await corrigerPesee(9, { nombre_poissons_peses: 35, poids_total_g: "1400", observation: "" });
		expect(appels[0].url).toMatch(/\/pesees\/9\/$/);
		expect(appels[0].method).toBe("PATCH");
		expect(appels[0].body).toEqual({ nombre_poissons_peses: 35, poids_total_g: "1400", observation: "" });
		expect(appels[0].body).not.toHaveProperty("date");
	});

	it("annulerPesee : POST …/pesees/{id}/annuler/ {motif}", async () => {
		const { appels } = mockApi(() => ({ body: { id: 9 } }));
		await annulerPesee(9, "Balance déréglée");
		expect(appels[0].url).toMatch(/\/pesees\/9\/annuler\/$/);
		expect(appels[0].body).toEqual({ motif: "Balance déréglée" });
	});
});
