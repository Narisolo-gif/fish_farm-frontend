import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/apiMock";
import { ApiError } from "@/lib/apiErrors";
import type { EvenementPayload } from "@/app/features/production/shared/mortalite-ui/types/mortalite.types";
import {
	annulerEvenement,
	corrigerEvenement,
	CorrectionPartielleError,
	createEvenement,
	filtresEvenements,
	getEvenements,
} from "./mortaliteApi";

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("mortaliteApi", () => {
	it("lit les mortalités et pertes d'un lot dans un bassin avec ?bassin=&lot=", async () => {
		const { appels } = mockApi(() => ({ body: { results: [{ id: 1, id_lot: 9 }] } }));
		expect(await getEvenements({ bassin: 2, lot: 9 })).toEqual([{ id: 1, id_lot: 9 }]);
		expect(appels[0].url).toMatch(/\/api\/v1\/effectifs\/evenements-mortalite-perte\/\?bassin=2&lot=9$/);
	});

	it("journal d'un lot : filtre par lot et par bassin (pas les événements du lot dans un autre bassin), sans date", () => {
		expect(filtresEvenements({ bassinId: 2, lotId: 9, dateMin: "2026-11-01" })).toEqual({ bassin: 2, lot: 9 });
	});

	it("journal d'un bassin : filtre par bassin et date de début", () => {
		expect(filtresEvenements({ bassinId: 2, lotId: null, dateMin: "2026-11-01" })).toEqual({
			bassin: 2,
			date_min: "2026-11-01",
		});
		expect(filtresEvenements({ bassinId: 2, lotId: null, dateMin: null })).toEqual({ bassin: 2 });
	});
});

describe("mortaliteApi — saisie et annulation", () => {
	const mortalite: EvenementPayload = {
		type_evenement: "MORTALITE",
		id_bassin: 2,
		id_hapa: 5,
		quantite: 3,
		date_evenement: "2026-11-18T08:00:00+03:00",
		id_cause: 4,
		id_categorie: null,
		justification: "",
		observation: "",
	};
	const perte: EvenementPayload = {
		...mortalite,
		type_evenement: "PERTE",
		id_cause: null,
		id_categorie: 6,
		justification: "Filet déchiré",
	};

	it("createEvenement mortalité : avec cause, sans catégorie", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 1 } }));
		await createEvenement(mortalite);
		expect(appels[0].url).toMatch(/\/evenements-mortalite-perte\/$/);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual(mortalite);
	});

	it("createEvenement perte : avec catégorie et justification", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 2 } }));
		await createEvenement(perte);
		expect(appels[0].body).toEqual(perte);
	});

	it("un refus du backend (hapa bloqué) remonte en ApiError avec le message", async () => {
		mockApi(() => ({ status: 400, body: { id_hapa: ["Hapa bloqué : traitement clôturé."] } }));
		const erreur = await createEvenement(mortalite).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect((erreur as ApiError).fieldErrors.id_hapa).toEqual(["Hapa bloqué : traitement clôturé."]);
	});

	it("annulerEvenement envoie {motif}", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 1 } }));
		await annulerEvenement(1, "Doublon");
		expect(appels[0].url).toMatch(/\/evenements-mortalite-perte\/1\/annuler\/$/);
		expect(appels[0].body).toEqual({ motif: "Doublon" });
	});

	it("corrigerEvenement annule puis recrée ; CorrectionPartielleError si la recréation échoue", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 3 } }));
		await corrigerEvenement(1, "Quantité fausse", mortalite);
		expect(appels.map((a) => a.url.replace(/^.*\/evenements-mortalite-perte/, ""))).toEqual(["/1/annuler/", "/"]);

		vi.unstubAllGlobals();
		mockApi((appel) => (appel.url.endsWith("/annuler/") ? { status: 201, body: { id: 1 } } : { status: 400, body: { quantite: ["Trop."] } }));
		const erreur = await corrigerEvenement(1, "Quantité fausse", mortalite).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(CorrectionPartielleError);
	});
});
