import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/apiMock";
import {
	creerMesure,
	getBassinsEnvironnement,
	getDernieresMesures,
	getMesures,
	modifierMesure,
	supprimerMesure,
} from "./environnementApi";

afterEach(() => {
	vi.unstubAllGlobals();
});

const mesure = {
	bassin: 3,
	date_heure_prelevement: "2026-11-18T08:30:00+03:00",
	temperature_eau: 27.5,
	temperature_air: 29,
	oxygene: 6.1,
	ph: 7.2,
	nitrite: 0,
	nitrate: 10,
	ammoniac: 0.5,
};

describe("environnementApi", () => {
	it("getBassinsEnvironnement : GET /api/v1/bassins/", async () => {
		const { appels } = mockApi(() => ({ body: { results: [] } }));
		await getBassinsEnvironnement();
		expect(appels[0].url).toMatch(/\/api\/v1\/bassins\/$/);
	});

	it("getMesures : ?bassin= si fourni, sinon toute la liste", async () => {
		const { appels } = mockApi(() => ({ body: [] }));
		await getMesures({ bassin: 3 });
		await getMesures({});
		expect(appels[0].url).toMatch(/\/api\/v1\/environnement\/\?bassin=3$/);
		expect(appels[1].url).toMatch(/\/api\/v1\/environnement\/$/);
	});

	it("getDernieresMesures : GET …/environnement/latest/", async () => {
		const { appels } = mockApi(() => ({ body: [] }));
		await getDernieresMesures();
		expect(appels[0].url).toMatch(/\/api\/v1\/environnement\/latest\/$/);
	});

	it("creerMesure : POST …/environnement/ avec le corps du formulaire", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 7, ...mesure } }));
		await creerMesure(mesure);
		expect(appels[0].url).toMatch(/\/api\/v1\/environnement\/$/);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual(mesure);
	});

	it("modifierMesure : PATCH …/environnement/{id}/", async () => {
		const { appels } = mockApi(() => ({ body: { id: 7, ...mesure } }));
		await modifierMesure(7, { ph: 7.6 });
		expect(appels[0].url).toMatch(/\/api\/v1\/environnement\/7\/$/);
		expect(appels[0].method).toBe("PATCH");
		expect(appels[0].body).toEqual({ ph: 7.6 });
	});

	it("supprimerMesure : DELETE …/environnement/{id}/", async () => {
		const { appels } = mockApi(() => ({ status: 204 }));
		await supprimerMesure(7);
		expect(appels[0].url).toMatch(/\/api\/v1\/environnement\/7\/$/);
		expect(appels[0].method).toBe("DELETE");
	});
});
