import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/apiMock";
import { ApiError } from "@/lib/apiErrors";
import { apercuSortie, creerLotGrossissement } from "./sortieGrossissementApi";
import { echantillonNonConforme } from "../sortie.logic";

afterEach(() => {
	vi.unstubAllGlobals();
});

const payload = { id_lot: 12, id_bassin_destination: 4, nombre_poissons_peses: 3 };

describe("sortieGrossissementApi", () => {
	it("apercuSortie : POST …/lots-grossissement/apercu-sortie/ avec le corps tel quel", async () => {
		const { appels } = mockApi(() => ({ body: { code_propose: "GR-2026-0001" } }));
		expect(await apercuSortie(payload)).toEqual({ code_propose: "GR-2026-0001" });
		expect(appels[0].url).toMatch(/\/api\/v1\/grossissement\/lots-grossissement\/apercu-sortie\/$/);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual(payload);
	});

	it("creerLotGrossissement : POST …/lots-grossissement/ ; avec confirmation, envoie confirmer_echantillon_non_conforme: true", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 5 } }));
		await creerLotGrossissement(payload, { confirmer: true });
		expect(appels[0].url).toMatch(/\/api\/v1\/grossissement\/lots-grossissement\/$/);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual({ ...payload, confirmer_echantillon_non_conforme: true });
	});

	it("creerLotGrossissement sans confirmation n'envoie pas la clé", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 5 } }));
		await creerLotGrossissement(payload);
		expect(appels[0].body).toEqual(payload);
	});

	it("le 400 « échantillon non conforme » du backend est reconnu", async () => {
		mockApi(() => ({
			status: 400,
			body: { echantillon_non_conforme: "Trop petit.", lignes_non_conformes: [{ id_lot: 12 }] },
		}));
		const erreur = await creerLotGrossissement(payload).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect(echantillonNonConforme(erreur)).toEqual({ message: "Trop petit.", lignes: [{ id_lot: 12 }] });
	});
});
