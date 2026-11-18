import { afterEach, describe, expect, it } from "vitest";
import { vi } from "vitest";
import { apiRequest, ApiError } from "@/lib/apiClient";
import { mockApi } from "./apiMock";

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("mockApi", () => {
	it("enregistre url, méthode et corps", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 1 } }));
		const reponse = await apiRequest("/api/v1/lots/", { method: "POST", body: JSON.stringify({ reference: "L1" }) });
		expect(reponse).toEqual({ id: 1 });
		expect(appels).toHaveLength(1);
		expect(appels[0].url).toMatch(/\/api\/v1\/lots\/$/);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual({ reference: "L1" });
	});

	it("traduit un 400 en ApiError", async () => {
		mockApi(() => ({ status: 400, body: { reference: ["Déjà utilisée."] } }));
		const erreur = await apiRequest("/api/v1/lots/", { method: "POST", body: "{}" }).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect((erreur as ApiError).fieldErrors.reference).toEqual(["Déjà utilisée."]);
	});

	it("utilise GET et un corps null par défaut", async () => {
		const { appels } = mockApi(() => ({ body: [] }));
		await apiRequest("/api/v1/lots/");
		expect(appels[0]).toMatchObject({ method: "GET", body: null });
	});
});
