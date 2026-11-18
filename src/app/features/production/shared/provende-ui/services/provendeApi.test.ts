import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/apiMock";
import { ApiError } from "@/lib/apiErrors";
import {
	annulerConsommation,
	corrigerConsommation,
	CorrectionPartielleError,
	createConsommation,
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
