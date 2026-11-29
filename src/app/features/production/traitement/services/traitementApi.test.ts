import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/apiClient";
import { mockApi } from "@/test/apiMock";
import {
	cloturerTraitement,
	createTraitement,
	getApercuCloture,
	getTraitement,
	getTraitements,
	optionsOuverture,
} from "./traitementApi";

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("traitementApi", () => {
	it("lit la liste et la fiche d'un traitement", async () => {
		const { appels } = mockApi(({ url }) => ({ body: url.endsWith("/5/") ? { id: 5 } : { results: [{ id: 5 }] } }));
		expect(await getTraitements()).toEqual([{ id: 5 }]);
		expect(await getTraitement(5)).toEqual({ id: 5 });
		expect(appels[0].url).toMatch(/\/api\/v1\/traitement\/$/);
		expect(appels[1].url).toMatch(/\/api\/v1\/traitement\/5\/$/);
	});

	it("filtre la liste par état de durée (?etat_duree=)", async () => {
		const { appels } = mockApi(() => ({ body: { results: [] } }));
		await getTraitements({ etat_duree: "EN_RETARD" });
		await getTraitements({ etat_duree: "CLOTURE_ANTICIPEE" });
		await getTraitements({});
		expect(appels[0].url).toMatch(/\/api\/v1\/traitement\/\?etat_duree=EN_RETARD$/);
		expect(appels[1].url).toMatch(/\/api\/v1\/traitement\/\?etat_duree=CLOTURE_ANTICIPEE$/);
		expect(appels[2].url).toMatch(/\/api\/v1\/traitement\/$/);
	});

	it("une valeur d'etat_duree refusée remonte en 400 sous la clé etat_duree", async () => {
		mockApi(() => ({ status: 400, body: { etat_duree: "Valeur inconnue." } }));
		const erreur = await getTraitements({ etat_duree: "EN_RETARD" }).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect((erreur as ApiError).fieldErrors.etat_duree).toEqual(["Valeur inconnue."]);
	});

	it("la fiche et l'aperçu de clôture portent les champs de durée prévue", async () => {
		const duree = {
			duree_prevue_jours: 25,
			date_fin_prevue: "2026-11-26",
			jour_de_traitement: 9,
			jours_restants: 16,
			etat_duree: "EN_COURS",
		};
		const apercu = {
			cloturable: true,
			duree_prevue_jours: 25,
			date_fin_prevue: "2026-11-26",
			cloture_anticipee: true,
			avertissement: "Clôture anticipée : 16 jours avant la fin prévue (26/11/2026).",
		};
		mockApi(({ url }) => ({ body: url.includes("apercu-cloture") ? apercu : { id: 5, ...duree } }));
		expect(await getTraitement(5)).toMatchObject(duree);
		const resultat = await getApercuCloture(5, "2026-11-10");
		expect(resultat.cloture_anticipee).toBe(true);
		expect(resultat.avertissement).toBe("Clôture anticipée : 16 jours avant la fin prévue (26/11/2026).");
	});

	it("ouvre un traitement avec exactement le corps du formulaire", async () => {
		const corps = {
			id_lot: 9,
			id_bassin: 2,
			id_used_provende: 1,
			date_ouverture: "2026-11-01",
			effectif_initial: 1000,
			observation: "",
			hapas: [
				{ id_hapa: 11, effectif_initial: 600 },
				{ id_hapa: 12, effectif_initial: 400 },
			],
		};
		const { appels } = mockApi(() => ({ status: 201, body: { id: 5 } }));
		await createTraitement(corps);
		expect(appels[0]).toMatchObject({ method: "POST", body: corps });
		expect(appels[0].url).toMatch(/\/api\/v1\/traitement\/$/);
	});

	it("demande l'aperçu de clôture, avec ou sans date", async () => {
		const { appels } = mockApi(() => ({ body: { cloturable: true } }));
		await getApercuCloture(5);
		await getApercuCloture(5, "2026-11-10");
		expect(appels[0].url).toMatch(/\/api\/v1\/traitement\/5\/apercu-cloture\/$/);
		expect(appels[1].url).toMatch(/\/api\/v1\/traitement\/5\/apercu-cloture\/\?date_cloture=2026-11-10$/);
		expect(appels[0].method).toBe("GET");
	});

	it("clôture avec un corps vide, ou avec la date choisie", async () => {
		const { appels } = mockApi(() => ({ body: { statut: "CLOTUREE", mise_en_stock_possible: true } }));
		await cloturerTraitement(5);
		await cloturerTraitement(5, "2026-11-10");
		expect(appels[0]).toMatchObject({ method: "POST", body: {} });
		expect(appels[0].url).toMatch(/\/api\/v1\/traitement\/5\/cloturer\/$/);
		expect(appels[1].body).toEqual({ date_cloture: "2026-11-10" });
	});

	it("remonte un refus de date de clôture sous la clé date_cloture", async () => {
		mockApi(() => ({ status: 400, body: { date_cloture: ["La date ne peut pas être dans le futur."] } }));
		const erreur = await cloturerTraitement(5, "2030-01-01").catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect((erreur as ApiError).fieldErrors.date_cloture).toEqual(["La date ne peut pas être dans le futur."]);
	});
});

describe("optionsOuverture", () => {
	const lots = [
		{ id: 1, reference: "L1", quantite_initiale: 100, parcours_production: "TRAITEMENT_REQUIS", stade: "CREEE" },
		{ id: 2, reference: "L2", quantite_initiale: 100, parcours_production: "SANS_TRAITEMENT", stade: "CREEE" },
		{ id: 3, reference: "L3", quantite_initiale: 100, parcours_production: "TRAITEMENT_REQUIS", stade: "EN_TRAITEMENT" },
		{ id: 4, reference: "L4", quantite_initiale: 100, parcours_production: "TRAITEMENT_REQUIS", stade: "CREEE" },
	];
	const bassins = [
		{ id: 1, reference: "B1", categorie: "TRAITEMENT", statut: "ACTIF", hapas: [] },
		{ id: 2, reference: "B2", categorie: "TRAITEMENT", statut: "INACTIF", hapas: [] },
		{ id: 3, reference: "B3", categorie: "STOCKAGE", statut: "ACTIF", hapas: [] },
	];
	const provendes = [
		{ id: 1, reference: "P1", type_provende: 7 },
		{ id: 2, reference: "P2", type_provende: 8 },
	];
	const types = [
		{ id: 7, type: "TRAITEMENT" },
		{ id: 8, type: "CROISSANCE" },
	];

	it("garde les lots créés à traiter et sans traitement, les bassins de traitement actifs, les provendes de traitement", () => {
		const options = optionsOuverture({ lots, bassins, provendes, types, traitements: [{ id_lot: 4 }] });
		expect(options.lots.map((l) => l.id)).toEqual([1]);
		expect(options.bassins.map((b) => b.id)).toEqual([1]);
		expect(options.provendes.map((p) => p.id)).toEqual([1]);
	});

	it("ne propose aucune provende si le type TRAITEMENT manque", () => {
		const options = optionsOuverture({ lots, bassins, provendes, types: [], traitements: [] });
		expect(options.provendes).toEqual([]);
	});
});
