import { apiRequest } from "@/lib/apiClient";
import { listResults } from "@/lib/formatters";

type ApiListResponse<T> = T[] | { results: T[] };

export type Role = { id: number; libelle: string; description?: string };
export type StatutCompte = "ACTIF" | "INACTIF";

export type Utilisateur = {
	id: number;
	username: string;
	first_name: string;
	last_name: string;
	email: string;
	role: Role | null;
	statut: StatutCompte | string;
	is_active: boolean;
	must_change_password: boolean;
};

/** Champs écrits (`UtilisateurSerializer`) : le rôle s'envoie en `role_id`, l'activation en `statut`. */
export type CompteEcriture = {
	username?: string;
	first_name?: string;
	last_name?: string;
	email?: string;
	role_id?: number;
	statut?: StatutCompte;
};

export async function getUtilisateurs() {
	return listResults(await apiRequest<ApiListResponse<Utilisateur>>("/api/users/"));
}

export async function getRoles() {
	return listResults(await apiRequest<ApiListResponse<Role>>("/api/roles/"));
}

/** Création : le backend génère un mot de passe temporaire, à communiquer à l'utilisateur. */
export function creerUtilisateur(payload: CompteEcriture) {
	return apiRequest<Utilisateur & { mot_de_passe_temporaire: string }>("/api/users/", {
		method: "POST",
		body: JSON.stringify(payload),
	});
}

export function modifierUtilisateur(id: number, payload: CompteEcriture) {
	return apiRequest<Utilisateur>(`/api/users/${id}/`, { method: "PATCH", body: JSON.stringify(payload) });
}

/** Activation ou désactivation du compte (`statut`, qui règle aussi `is_active`). */
export function changerStatut(id: number, statut: StatutCompte) {
	return modifierUtilisateur(id, { statut });
}

export function reinitialiserMotDePasse(id: number) {
	return apiRequest<{ detail: string; mot_de_passe_temporaire: string }>(`/api/users/${id}/reset-password/`, {
		method: "POST",
		body: JSON.stringify({}),
	});
}
