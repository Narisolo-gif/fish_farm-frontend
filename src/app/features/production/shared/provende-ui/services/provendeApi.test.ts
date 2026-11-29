import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/apiMock";
import { ApiError } from "@/lib/apiErrors";
import {
	annulerConsommation,
	annulerSaisie,
	corrigerConsommation,
	CorrectionPartielleError,
	creerProvende,
	cumulProvende,
	enregistrerPeriode,
	getConsommations,
	modifierProvende,
	supprimerProvende,
} from "./provendeApi";
import type { PeriodePayload } from "@/app/features/production/shared/provende-ui/types/provende.types";

afterEach(() => {
	vi.unstubAllGlobals();
});

const periode: PeriodePayload = {
	id_bassin: 5,
	id_provende: 1,
	date_debut: "2026-11-22",
	date_fin: "2026-11-28",
	lignes: [
		{ id_hapa: 5, quantite_g: 700 },
		{ id_hapa: 6, quantite_g: 650 },
	],
	observation: "Appétit normal",
};

describe("provendeApi : saisie par période", () => {
	it("enregistrerPeriode envoie le corps du contrat en POST sur …/periode/", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: [{ id: 1 }, { id: 2 }] }));
		const saisies = await enregistrerPeriode(periode);
		expect(appels[0].url).toMatch(/\/api\/v1\/provende\/consommations-provende\/periode\/$/);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual(periode);
		expect(saisies).toHaveLength(2);
	});

	it("bassin sans hapa : la ligne part sans id_hapa", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: [{ id: 3 }] }));
		await enregistrerPeriode({ ...periode, lignes: [{ quantite_g: 42000 }] });
		expect((appels[0].body as PeriodePayload).lignes).toEqual([{ quantite_g: 42000 }]);
	});

	it.each([
		["date_fin", "Une période ne peut pas dépasser 31 jours."],
		["id_provende", "Un bassin de traitement ne reçoit que la provende de type Traitement."],
		["id_hapa", "Le lot du hapa PER-A a changé pendant la période : saisissez une période par lot."],
		[
			"date_debut",
			"Une saisie de cette provende couvre déjà le hapa PER-A du 2026-11-22 au 2026-11-28 : les périodes ne peuvent pas se chevaucher.",
		],
		["lignes", "Un hapa ne peut être indiqué qu'une seule fois."],
		["date_distribution", "Le lot est clôturé."],
	])("un refus 400 sur %s remonte en ApiError.fieldErrors", async (cle, message) => {
		mockApi(() => ({ status: 400, body: { [cle]: message } }));
		const erreur = await enregistrerPeriode(periode).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect((erreur as ApiError).fieldErrors[cle]).toEqual([message]);
	});

	it("cumulProvende : GET …/cumul/?id_bassin=", async () => {
		const reponse = {
			id_bassin: 5,
			total_kg: "9.800",
			cibles: [
				{
					id_hapa: 5,
					nom_hapa: "H1",
					lot: { id: 3, reference: "LOT-T-015", stade: "EN_TRAITEMENT" },
					partage: false,
					date_ouverture_stade: "2026-11-02",
					total_kg: "3.200",
					derniere_saisie: "2026-11-27",
				},
			],
		};
		const { appels } = mockApi(() => ({ body: reponse }));
		expect(await cumulProvende(5)).toEqual(reponse);
		expect(appels[0].url).toMatch(/\/consommations-provende\/cumul\/\?id_bassin=5$/);
		expect(appels[0].method).toBe("GET");
	});

	it("getConsommations passe date_min et date_max", async () => {
		const { appels } = mockApi(() => ({ body: [] }));
		await getConsommations({ bassin: 5, date_min: "2026-11-01", date_max: "2026-11-29" });
		expect(appels[0].url).toMatch(/\/consommations-provende\/\?bassin=5&date_min=2026-11-01&date_max=2026-11-29$/);
	});
});

describe("provendeApi : annulation et correction", () => {
	it("annulerConsommation envoie {motif} sur …/{id}/annuler/", async () => {
		const { appels } = mockApi(() => ({ body: { id: 7 } }));
		await annulerConsommation(7, "Erreur de saisie");
		expect(appels[0].url).toMatch(/\/consommations-provende\/7\/annuler\/$/);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual({ motif: "Erreur de saisie" });
	});

	it("annulerSaisie annule chaque ligne d'une saisie avec le même motif", async () => {
		const { appels } = mockApi(() => ({ body: { id: 7 } }));
		await annulerSaisie([7, 8], "Erreur de saisie");
		expect(appels.map((a) => [a.url.replace(/^.*\/api\/v1/, ""), a.body])).toEqual([
			["/provende/consommations-provende/7/annuler/", { motif: "Erreur de saisie" }],
			["/provende/consommations-provende/8/annuler/", { motif: "Erreur de saisie" }],
		]);
	});

	it("corrigerConsommation annule toutes les lignes puis ressaisit la période", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: [{ id: 9 }] }));
		await corrigerConsommation([7, 8], "Quantité fausse", periode);
		expect(appels.map((a) => [a.method, a.url.replace(/^.*\/api\/v1/, "")])).toEqual([
			["POST", "/provende/consommations-provende/7/annuler/"],
			["POST", "/provende/consommations-provende/8/annuler/"],
			["POST", "/provende/consommations-provende/periode/"],
		]);
		expect(appels[2].body).toEqual(periode);
	});

	it("corrigerConsommation : CorrectionPartielleError si la ressaisie échoue après l'annulation", async () => {
		mockApi((appel) =>
			appel.url.endsWith("/annuler/") ? { body: { id: 7 } } : { status: 400, body: { date_debut: ["Chevauchement."] } },
		);
		const erreur = await corrigerConsommation([7], "Quantité fausse", periode).catch((e: unknown) => e);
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
