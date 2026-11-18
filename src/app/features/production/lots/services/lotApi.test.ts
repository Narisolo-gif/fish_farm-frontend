import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/apiMock";
import * as lotApi from "./lotApi";

afterEach(() => {
	vi.unstubAllGlobals();
});

const creation = {
	reference: "LOT-1",
	id_eclosion: 4,
	date_creation: "2026-11-18",
	parcours_production: "TRAITEMENT_REQUIS" as const,
	observations: "",
};

describe("lotApi", () => {
	it("crée un lot avec le corps du formulaire", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 9 } }));
		await lotApi.createLot(creation);
		expect(appels[0]).toMatchObject({ method: "POST", body: creation });
		expect(appels[0].url).toMatch(/\/api\/v1\/lots\/$/);
	});

	it("modifie un lot par PATCH", async () => {
		const { appels } = mockApi(() => ({ body: { id: 9 } }));
		await lotApi.updateLot(9, { reference: "LOT-1B", date_creation: "2026-11-17", observations: "x" });
		expect(appels[0]).toMatchObject({ method: "PATCH", body: { reference: "LOT-1B", date_creation: "2026-11-17", observations: "x" } });
		expect(appels[0].url).toMatch(/\/api\/v1\/lots\/9\/$/);
	});

	it("supprime un lot par DELETE (réponse 204)", async () => {
		const { appels } = mockApi(() => ({ status: 204 }));
		await expect(lotApi.deleteLot(9)).resolves.toBeUndefined();
		expect(appels[0]).toMatchObject({ method: "DELETE" });
		expect(appels[0].url).toMatch(/\/api\/v1\/lots\/9\/$/);
	});

	it("n'expose plus la clôture directe d'un lot (route bloquée, 404)", () => {
		expect("cloturerLot" in lotApi).toBe(false);
	});

	it("propose seulement les éclosions actives sans lot", async () => {
		const { appels } = mockApi(({ url }) => ({
			body: url.includes("/ecloserie/")
				? [
						{ id: 1, reference: "ECL-1", statut: "ACTIF" },
						{ id: 2, reference: "ECL-2", statut: "ACTIF" },
						{ id: 3, reference: "ECL-3", statut: "INACTIF" },
					]
				: [{ id: 9, reference_eclosion: "ECL-1" }],
		}));
		const disponibles = await lotApi.getAvailableEclosions();
		expect(disponibles.map((e) => e.reference)).toEqual(["ECL-2"]);
		expect(appels.map((a) => a.url).some((u) => /\/api\/v1\/ecloserie\/$/.test(u))).toBe(true);
	});

	it("calcule l'effectif du lot depuis le registre", async () => {
		mockApi(() => ({
			body: [
				{ id: 1, type_mouvement: "ENTREE", sens: 1, quantite: 1000, lot_origine: 9, annule_mouvement: null },
				{ id: 2, type_mouvement: "MORTALITE", sens: -1, quantite: 30, lot_origine: 9, annule_mouvement: null },
				{ id: 3, type_mouvement: "MORTALITE", sens: -1, quantite: 5, lot_origine: 8, annule_mouvement: null },
			],
		}));
		const effectif = await lotApi.getLotEffectif({ id: 9, quantite_initiale: 1000 });
		expect(effectif).toEqual({ vivant: 970, mortalite: 30, perte: 0, aDesMouvements: true });
	});
});
