import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/apiClient";
import { mockApi } from "@/test/apiMock";
import { createEclosion, getEclosions } from "./ecloserieApi";

afterEach(() => {
	vi.unstubAllGlobals();
});

const eclosion = {
	reference: "ECL-1",
	reference_ponte: "PON-1",
	date_eclosion: "2026-11-18",
	quantite_oeufs_eclos: null,
	quantite_alevins_obtenu: 1200,
	observation: "",
};

describe("ecloserieApi", () => {
	it("lit les éclosions", async () => {
		const { appels } = mockApi(() => ({ body: { results: [{ id: 4 }] } }));
		expect(await getEclosions()).toEqual([{ id: 4 }]);
		expect(appels[0].url).toMatch(/\/api\/v1\/ecloserie\/$/);
	});

	it("crée une éclosion avec le corps du formulaire", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 4 } }));
		await createEclosion(eclosion);
		expect(appels[0]).toMatchObject({ method: "POST", body: eclosion });
		expect(appels[0].url).toMatch(/\/api\/v1\/ecloserie\/$/);
	});

	it("remonte un 403 en français", async () => {
		mockApi(() => ({ status: 403, body: { detail: "You do not have permission to perform this action." } }));
		const erreur = await createEclosion(eclosion).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect((erreur as ApiError).message).toBe("Vous n'avez pas les droits nécessaires pour cette action.");
	});
});
