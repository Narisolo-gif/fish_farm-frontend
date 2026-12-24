import { can } from "@/lib/permissions";

const ADMINISTRATEUR = "Administrateur";

/**
 * Rôles que le rôle courant peut attribuer : tous pour l'Administrateur ; tous sauf Administrateur
 * pour qui gère les comptes sans l'être (Gestionnaire) ; aucun pour les autres (`apps/core/views.py`).
 */
export function rolesAttribuables<R extends { id: number; libelle: string }>(roleCourant: string | null, roles: R[]): R[] {
	if (!can(roleCourant, "utilisateurs", "create")) return [];
	return roleCourant === ADMINISTRATEUR ? roles : roles.filter((role) => role.libelle !== ADMINISTRATEUR);
}

/** Seul l'Administrateur agit sur un compte Administrateur ; sinon, droit `utilisateurs.update`. */
export function peutModifierCompte(roleCourant: string | null, roleCible: string | null): boolean {
	if (roleCible === ADMINISTRATEUR && roleCourant !== ADMINISTRATEUR) return false;
	return can(roleCourant, "utilisateurs", "update");
}
