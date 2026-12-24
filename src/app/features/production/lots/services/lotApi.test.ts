import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/apiMock";
import * as lotApi from "./lotApi";

afterEach(() => {
	vi.unstubAllGlobals();
});

const creation = {
	reference: "LOT-1",
	eclosions: [
		{ id_eclosion: 4, quantite_alevins: 750 },
		{ id_eclosion: 7, quantite_alevins: 250 },
	],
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

	it("propose les éclosions actives avec un disponible positif, même si elles alimentent déjà un lot", async () => {
		const { appels } = mockApi(({ url }) => {
			if (url.includes("/ecloserie/")) {
				return {
					body: [
						{ id: 1, reference: "ECL-1", reference_ponte: "PON-1", quantite_alevins_disponible: 25, statut: "ACTIF" },
						{ id: 2, reference: "ECL-2", reference_ponte: "PON-2", quantite_alevins_disponible: 0, statut: "ACTIF" },
						{ id: 3, reference: "ECL-3", reference_ponte: "PON-3", quantite_alevins_disponible: 60, statut: "INACTIF" },
					],
				};
			}
			if (url.includes("/pontes/")) {
				return {
					body: [
						{ id: 1, reference: "PON-1", reproduction: 8 },
						{ id: 2, reference: "PON-2", reproduction: 8 },
						{ id: 3, reference: "PON-3", reproduction: 9 },
					],
				};
			}
			return {
				body: [
					{ id: 8, espece: "CARPE" },
					{ id: 9, espece: "TILAPIA" },
				],
			};
		});
		const disponibles = await lotApi.getAvailableEclosions();
		expect(disponibles).toMatchObject([
			{ reference: "ECL-1", quantite_alevins_disponible: 25, espece: "CARPE" },
		]);
		expect(appels.map((a) => new URL(a.url).pathname)).toEqual([
			"/api/v1/ecloserie/",
			"/api/v1/reproduction/pontes/",
			"/api/v1/reproduction/reproductions/",
		]);
	});

	it("ne charge pas les pontes si aucune éclosion n'a de disponible", async () => {
		const { appels } = mockApi(() => ({
			body: [{ id: 1, reference: "ECL-1", quantite_alevins_disponible: 0, statut: "ACTIF" }],
		}));
		await expect(lotApi.getAvailableEclosions()).resolves.toEqual([]);
		expect(appels).toHaveLength(1);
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
