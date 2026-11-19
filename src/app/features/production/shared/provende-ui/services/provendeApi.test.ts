import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/apiMock";
import { ApiError } from "@/lib/apiErrors";
import {
	annulerConsommation,
	corrigerConsommation,
	CorrectionPartielleError,
	createConsommation,
	creerProvende,
	modifierProvende,
	supprimerProvende,
} from "./provendeApi";
import type { ConsommationProvendePayload } from "@/app/features/production/shared/provende-ui/types/provende.types";

afterEach(() => {
	vi.unstubAllGlobals();
});

const URL_CONSOMMATIONS = /\/api\/v1\/provende\/consommations-provende\/$/;

const distribution: ConsommationProvendePayload = {
	id_bassin: 2,
	id_hapa: 5,
	id_provende: 3,
	date_distribution: "2026-11-18T08:00:00+03:00",
	quantite_kg: "1.250",
	observation: "",
};

describe("provendeApi", () => {
	it("createConsommation envoie le corps du formulaire en POST", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 7 } }));
		await createConsommation(distribution);
		expect(appels[0].url).toMatch(URL_CONSOMMATIONS);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual(distribution);
	});

	it("un refus du backend (plus de 3 distributions) remonte en ApiError avec le message", async () => {
		mockApi(() => ({ status: 400, body: { date_distribution: ["Plus de 3 distributions ce jour."] } }));
		const erreur = await createConsommation(distribution).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect((erreur as ApiError).fieldErrors.date_distribution).toEqual(["Plus de 3 distributions ce jour."]);
	});

	it("annulerConsommation envoie {motif} sur …/{id}/annuler/", async () => {
		const { appels } = mockApi(() => ({ body: { id: 7 } }));
		await annulerConsommation(7, "Erreur de saisie");
		expect(appels[0].url).toMatch(/\/consommations-provende\/7\/annuler\/$/);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual({ motif: "Erreur de saisie" });
	});

	it("corrigerConsommation annule puis recrée", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 8 } }));
		await corrigerConsommation(7, "Quantité fausse", distribution);
		expect(appels.map((a) => [a.method, a.url.replace(/^.*\/api\/v1/, "")])).toEqual([
			["POST", "/provende/consommations-provende/7/annuler/"],
			["POST", "/provende/consommations-provende/"],
		]);
	});

	it("corrigerConsommation : CorrectionPartielleError si la recréation échoue après l'annulation", async () => {
		mockApi((appel) => (appel.url.endsWith("/annuler/") ? { body: { id: 7 } } : { status: 400, body: { quantite_kg: ["Trop."] } }));
		const erreur = await corrigerConsommation(7, "Quantité fausse", distribution).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(CorrectionPartielleError);
		expect((erreur as CorrectionPartielleError).cause).toBeInstanceOf(ApiError);
	});
});

describe("catalogue des provendes", () => {
	const provende = { type_provende: 2, reference: "CR-2026-01", date_creation: "2026-11-18", remarques: "" };

	it("creerProvende envoie exactement {type_provende, reference, date_creation, remarques}", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 7, ...provende } }));
		await creerProvende(provende);
		expect(appels[0].url).toMatch(/\/api\/v1\/provende\/$/);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual(provende);
	});

	it("une référence en double remonte en fieldErrors.reference", async () => {
		mockApi(() => ({ status: 400, body: { reference: ["Cette référence de provende existe déjà."] } }));
		const erreur = await creerProvende(provende).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect((erreur as ApiError).fieldErrors.reference).toEqual(["Cette référence de provende existe déjà."]);
	});

	it("modifierProvende : PATCH /api/v1/provende/7/", async () => {
		const { appels } = mockApi(() => ({ body: { id: 7 } }));
		await modifierProvende(7, { remarques: "Lot fournisseur B" });
		expect(appels[0].url).toMatch(/\/api\/v1\/provende\/7\/$/);
		expect(appels[0].method).toBe("PATCH");
		expect(appels[0].body).toEqual({ remarques: "Lot fournisseur B" });
	});

	it("supprimerProvende : DELETE ; refus du backend (provende utilisée) remonté avec son message", async () => {
		const { appels } = mockApi(() => ({ status: 204 }));
		await supprimerProvende(7);
		expect(appels[0].url).toMatch(/\/api\/v1\/provende\/7\/$/);
		expect(appels[0].method).toBe("DELETE");

		vi.unstubAllGlobals();
		mockApi(() => ({ status: 400, body: { detail: "Cette provende est utilisée par un traitement et ne peut pas être supprimée." } }));
		const erreur = await supprimerProvende(7).catch((e: unknown) => e);
		expect((erreur as ApiError).generalMessage).toBe("Cette provende est utilisée par un traitement et ne peut pas être supprimée.");
	});
});
