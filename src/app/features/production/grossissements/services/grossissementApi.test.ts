import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/apiMock";
import {
	cloturerLot,
	evacuer,
	filtresLots,
	getApercuClotureLot,
	getHistoriqueClotures,
	getLotsGrossissement,
	getSuivi,
	expliquerAlerte,
} from "./grossissementApi";

afterEach(() => {
	vi.unstubAllGlobals();
});

const BASE = /\/api\/v1\/grossissement\/lots-grossissement\//;

describe("grossissementApi", () => {
	it("getLotsGrossissement envoie les filtres renseignés", async () => {
		const { appels } = mockApi(() => ({ body: { results: [{ id: 1 }] } }));
		expect(await getLotsGrossissement({ statut: "ACTIF", bassin: 3, espece: "" })).toEqual([{ id: 1 }]);
		expect(appels[0].url).toMatch(/\/lots-grossissement\/\?statut=ACTIF&bassin=3$/);
	});

	it("getLotsGrossissement sans filtre : pas de « ? »", async () => {
		const { appels } = mockApi(() => ({ body: [] }));
		await getLotsGrossissement({});
		expect(appels[0].url).toMatch(/\/lots-grossissement\/$/);
	});

	it("getApercuClotureLot : GET …/{id}/apercu-cloture/", async () => {
		const { appels } = mockApi(() => ({ body: { cloturable: true } }));
		await getApercuClotureLot(4);
		expect(appels[0].url).toMatch(new RegExp(`${BASE.source}4\/apercu-cloture\/$`));
		expect(appels[0].method).toBe("GET");
	});

	it("cloturerLot : POST …/{id}/cloturer/, corps {} sans observation", async () => {
		const { appels } = mockApi(() => ({ body: { id: 4, message: "ok" } }));
		await cloturerLot(4);
		expect(appels[0].url).toMatch(/\/lots-grossissement\/4\/cloturer\/$/);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual({});
	});

	it("cloturerLot avec observation", async () => {
		const { appels } = mockApi(() => ({ body: { id: 4 } }));
		await cloturerLot(4, "  Fin de cycle  ");
		expect(appels[0].body).toEqual({ observation: "Fin de cycle" });
	});

	it("evacuer : POST …/{id}/evacuer/", async () => {
		const { appels } = mockApi(() => ({ body: { id: 4 } }));
		await evacuer(4);
		expect(appels[0].url).toMatch(/\/lots-grossissement\/4\/evacuer\/$/);
		expect(appels[0].method).toBe("POST");
	});
});

describe("filtresLots", () => {
	it("la page impose son statut (suivi : en cours, historique : clôturés), les autres filtres passent", () => {
		expect(filtresLots("CLOTURE", { espece: "TILAPIA", date_min: "2026-01-01", statut: "ACTIF" })).toEqual({
			espece: "TILAPIA",
			date_min: "2026-01-01",
			statut: "CLOTURE",
		});
		expect(filtresLots("ACTIF", {})).toEqual({ statut: "ACTIF" });
	});
});

describe("suivi et historique des clôtures", () => {
	it("getHistoriqueClotures({espece: \"TILAPIA\"}) → …/historique-clotures/?espece=TILAPIA", async () => {
		const { appels } = mockApi(() => ({ body: [] }));
		await getHistoriqueClotures({ espece: "TILAPIA", date_min: "" });
		expect(appels[0].url).toMatch(/\/lots-grossissement\/historique-clotures\/\?espece=TILAPIA$/);
	});

	it("getSuivi(4) → GET …/4/suivi/", async () => {
		const { appels } = mockApi(() => ({ body: { nombre_pesees: 0 } }));
		await getSuivi(4);
		expect(appels[0].url).toMatch(/\/lots-grossissement\/4\/suivi\/$/);
		expect(appels[0].method).toBe("GET");
	});
});

describe("expliquerAlerte", () => {
	it("POST …/{id}/expliquer-alerte/ avec le code de l'alerte, renvoie l'analyse", async () => {
		const reponse = {
			id_lot_grossissement: 3,
			code_alerte: "AMMONIAC_ELEVE",
			analyse: { constat: "L'ammoniac total est à 0,5 mg/L.", explication: "Suralimentation probable.", action_proposee: "Réduire la ration et renouveler l'eau." },
		};
		const { appels } = mockApi(() => ({ body: reponse }));
		expect(await expliquerAlerte(3, "AMMONIAC_ELEVE")).toEqual(reponse);
		expect(appels[0].url).toMatch(/\/lots-grossissement\/3\/expliquer-alerte\/$/);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual({ code_alerte: "AMMONIAC_ELEVE" });
	});

	it("503 : rejette une ApiError avec le detail du backend", async () => {
		const detail = "L'analyse IA n'est pas disponible pour le moment. Réessayez plus tard.";
		mockApi(() => ({ status: 503, body: { detail } }));
		await expect(expliquerAlerte(3, "AMMONIAC_ELEVE")).rejects.toMatchObject({ status: 503, generalMessage: detail });
	});
});
