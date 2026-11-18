import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/apiClient";
import { mockApi } from "@/test/apiMock";
import {
	createPonte,
	createReproduction,
	getBassinsReproduction,
	getPontes,
	getReproductions,
} from "./reproductionApi";

afterEach(() => {
	vi.unstubAllGlobals();
});

const reproduction = {
	reference: "REP-1",
	bassin: 3,
	espece: "TILAPIA" as const,
	date_ajout: "2026-11-18",
	quantite_male: 10,
	quantite_femelle: 30,
	observation: "",
};

const ponte = {
	reference: "PON-1",
	bassin: 3,
	date_ponte: "2026-11-18",
	quantite_oeuf_obtenu: 5000,
	observation: "",
};

describe("reproductionApi", () => {
	it("lit les bassins de reproduction", async () => {
		const { appels } = mockApi(() => ({ body: [{ id: 3 }] }));
		expect(await getBassinsReproduction()).toEqual([{ id: 3 }]);
		expect(appels[0].url).toMatch(/\/api\/v1\/bassins\/\?categorie=REPRODUCTION$/);
	});

	it("lit les reproductions et les pontes (liste paginée ou non)", async () => {
		const { appels } = mockApi(({ url }) => ({
			body: url.includes("pontes") ? { results: [{ id: 2 }] } : [{ id: 1 }],
		}));
		expect(await getReproductions()).toEqual([{ id: 1 }]);
		expect(await getPontes()).toEqual([{ id: 2 }]);
		expect(appels[0].url).toMatch(/\/api\/v1\/reproduction\/reproductions\/$/);
		expect(appels[1].url).toMatch(/\/api\/v1\/reproduction\/pontes\/$/);
	});

	it("crée une reproduction avec le corps du formulaire", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 1, ...reproduction } }));
		await createReproduction(reproduction);
		expect(appels[0]).toMatchObject({ method: "POST", body: reproduction });
		expect(appels[0].url).toMatch(/\/api\/v1\/reproduction\/reproductions\/$/);
	});

	it("crée une ponte avec le bassin (le backend retrouve la reproduction active)", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 2 } }));
		await createPonte(ponte);
		expect(appels[0]).toMatchObject({ method: "POST", body: ponte });
		expect(appels[0].url).toMatch(/\/api\/v1\/reproduction\/pontes\/$/);
	});

	it("remonte un 400 de ponte en erreurs par champ", async () => {
		mockApi(() => ({ status: 400, body: { date_ponte: ["Date future."] } }));
		const erreur = await createPonte(ponte).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect((erreur as ApiError).fieldErrors.date_ponte).toEqual(["Date future."]);
	});
});
