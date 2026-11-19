"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { ListSearch } from "@/components/ListSearch";
import { Pagination } from "@/components/Pagination";
import { PageHeader } from "@/components/PageHeader";
import { usePagination } from "@/app/hooks/usePagination";
import { ApiError, MESSAGE_403 } from "@/lib/apiErrors";
import { useCan, useCurrentUser } from "@/lib/currentUser";
import { matchesSearch } from "@/lib/search";
import { peutModifierCompte, rolesAttribuables } from "@/app/utilisateurs/comptes.logic";
import {
	changerStatut,
	getRoles,
	getUtilisateurs,
	modifierUtilisateur,
	reinitialiserMotDePasse,
	type Role,
	type StatutCompte,
	type Utilisateur,
} from "@/app/utilisateurs/usersApi";
import { Squelette } from "@/components/Chargement";

type EditForm = { first_name: string; last_name: string; email: string; role_id: string; statut: StatutCompte };

function messageErreur(error: unknown, defaut: string) {
	if (error instanceof ApiError) {
		if (error.status === 403) return error.generalMessage || MESSAGE_403;
		const textes = [error.generalMessage, ...Object.values(error.fieldErrors).flat()].filter(Boolean);
		return textes.length ? textes.join(" ") : error.message;
	}
	return error instanceof Error ? error.message : defaut;
}

/**
 * Comptes utilisateurs : liste pour A, D, G ; création et modification pour A et G.
 * Seul l'Administrateur attribue le rôle Administrateur ou agit sur un compte Administrateur.
 */
export default function UtilisateursPage() {
	const { user: courant } = useCurrentUser();
	const roleCourant = courant?.role?.libelle ?? null;
	const peutCreer = useCan("utilisateurs", "create");

	const [users, setUsers] = useState<Utilisateur[]>([]);
	const [roles, setRoles] = useState<Role[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [searchTerm, setSearchTerm] = useState("");
	const [editingUser, setEditingUser] = useState<Utilisateur | null>(null);
	const [editForm, setEditForm] = useState<EditForm>({ first_name: "", last_name: "", email: "", role_id: "", statut: "ACTIF" });
	const [saving, setSaving] = useState(false);
	const [actionUserId, setActionUserId] = useState<number | null>(null);
	const [reinitialisation, setReinitialisation] = useState<Utilisateur | null>(null);
	const [motDePasse, setMotDePasse] = useState<{ username: string; valeur: string } | null>(null);

	const charger = useCallback(async () => {
		try {
			const [listeUsers, listeRoles] = await Promise.all([getUtilisateurs(), getRoles()]);
			setUsers(listeUsers);
			setRoles(listeRoles);
			setError("");
		} catch (loadError) {
			setError(messageErreur(loadError, "Impossible de charger les utilisateurs."));
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		void Promise.resolve().then(charger);
	}, [charger]);

	const attribuables = rolesAttribuables(roleCourant, roles);
	const filteredUsers = users.filter((user) =>
		matchesSearch([user.username, user.first_name, user.last_name, user.email, user.role?.libelle], searchTerm),
	);
	const { items: paginatedUsers, currentPage, totalPages, goToPage, startItem, endItem } = usePagination(filteredUsers, 10);

	function startEditing(user: Utilisateur) {
		setNotice("");
		setError("");
		setEditingUser(user);
		setEditForm({
			first_name: user.first_name ?? "",
			last_name: user.last_name ?? "",
			email: user.email ?? "",
			role_id: user.role ? String(user.role.id) : "",
			statut: user.statut === "INACTIF" ? "INACTIF" : "ACTIF",
		});
	}

	async function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!editingUser) return;
		setSaving(true);
		setError("");
		try {
			await modifierUtilisateur(editingUser.id, {
				first_name: editForm.first_name.trim(),
				last_name: editForm.last_name.trim(),
				email: editForm.email.trim(),
				role_id: Number(editForm.role_id),
				statut: editForm.statut,
			});
			setEditingUser(null);
			setNotice(`Le compte de ${editingUser.username} a été mis à jour.`);
			await charger();
		} catch (err) {
			setError(messageErreur(err, "Impossible de modifier cet utilisateur."));
		} finally {
			setSaving(false);
		}
	}

	async function basculerStatut(user: Utilisateur) {
		const statut: StatutCompte = user.statut === "INACTIF" ? "ACTIF" : "INACTIF";
		setActionUserId(user.id);
		setError("");
		setNotice("");
		try {
			await changerStatut(user.id, statut);
			setNotice(`Le compte de ${user.username} a été ${statut === "ACTIF" ? "activé" : "désactivé"}.`);
			await charger();
		} catch (err) {
			setError(messageErreur(err, "Impossible de modifier le statut."));
		} finally {
			setActionUserId(null);
		}
	}

	async function confirmerReinitialisation() {
		if (!reinitialisation) return;
		const user = reinitialisation;
		setActionUserId(user.id);
		setError("");
		setNotice("");
		try {
			const reponse = await reinitialiserMotDePasse(user.id);
			setMotDePasse({ username: user.username, valeur: reponse.mot_de_passe_temporaire });
		} catch (err) {
			setError(messageErreur(err, "Impossible de réinitialiser le mot de passe."));
		} finally {
			setReinitialisation(null);
			setActionUserId(null);
		}
	}

	const avecActions = users.some((user) => peutModifierCompte(roleCourant, user.role?.libelle ?? null));

	return (
		<div className="page">
			<PageHeader
				eyebrow="Comptes"
				title="Utilisateurs"
				description="Comptes et rôles des membres de l'équipe."
				action={peutCreer ? <Button href="/utilisateurs/new">+ Ajouter un utilisateur</Button> : undefined}
			/>
			{error && <p role="alert" className="form-error">{error}</p>}
			{notice && <p role="status" className="form-success">{notice}</p>}
			{motDePasse && (
				<div className="mot-de-passe-temporaire" role="status">
					<p>
						Mot de passe temporaire de <strong>{motDePasse.username}</strong> : <code>{motDePasse.valeur}</code>
					</p>
					<p className="helper-text">À communiquer à l&apos;utilisateur : il devra le changer à sa prochaine connexion. Il ne sera plus affiché.</p>
					<button type="button" className="button button-ghost" onClick={() => setMotDePasse(null)}>J&apos;ai noté le mot de passe</button>
				</div>
			)}
			{loading ? (
				<Squelette variante="liste" label="Chargement des utilisateurs…" />
			) : error && users.length === 0 ? null : (
				<div className="list-content">
					<div className="list-toolbar lots-toolbar">
						<ListSearch
							value={searchTerm}
							onChange={(value) => {
								setSearchTerm(value);
								goToPage(1);
							}}
							placeholder="Nom, email, rôle..."
							label="Rechercher un utilisateur"
						/>
						<span className="list-result-count">
							{filteredUsers.length} {filteredUsers.length === 1 ? "utilisateur" : "utilisateurs"}
						</span>
					</div>
					{filteredUsers.length === 0 ? (
						<p className="list-empty-state">
							{users.length === 0 ? "Aucun utilisateur trouvé." : "Aucun résultat pour cette recherche."}
						</p>
					) : (
						<>
							<DataTable
								className={avecActions ? "table-with-actions" : undefined}
								headers={["Nom", "Nom d'utilisateur", "Email", "Rôle", "Statut", ...(avecActions ? ["Actions"] : [])]}
								rows={paginatedUsers.map((user) => {
									const nom = `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim();
									const actif = user.statut !== "INACTIF";
									const modifiable = peutModifierCompte(roleCourant, user.role?.libelle ?? null);
									return [
										nom || "—",
										user.username,
										user.email || "—",
										user.role?.libelle ?? "—",
										<span className={actif ? "badge badge-green" : "badge"} key={`${user.id}-status`}>
											{actif ? "Actif" : "Désactivé"}
										</span>,
										...(avecActions
											? [
													modifiable ? (
														<div className="user-actions" key={`${user.id}-actions`}>
															<button type="button" className="button button-ghost table-action" onClick={() => startEditing(user)}>
																Modifier
															</button>
															<button
																type="button"
																className={`button table-action ${actif ? "button-danger" : "button-ghost"}`}
																onClick={() => void basculerStatut(user)}
																disabled={actionUserId === user.id || user.id === courant?.id}
																title={user.id === courant?.id ? "Vous ne pouvez pas désactiver votre propre compte." : undefined}
															>
																{actif ? "Désactiver" : "Activer"}
															</button>
															<button
																type="button"
																className="button button-ghost table-action"
																onClick={() => setReinitialisation(user)}
																disabled={actionUserId === user.id}
															>
																Réinitialiser le mot de passe
															</button>
														</div>
													) : (
														<span key={`${user.id}-actions`} className="helper-text" title="Seul l'Administrateur agit sur ce compte.">—</span>
													),
												]
											: []),
									];
								})}
							/>
							<Pagination
								currentPage={currentPage}
								totalPages={totalPages}
								totalItems={filteredUsers.length}
								startItem={startItem}
								endItem={endItem}
								onPageChange={goToPage}
							/>
						</>
					)}
				</div>
			)}

			{editingUser && (
				<div className="user-dialog-backdrop">
					<section className="user-dialog" role="dialog" aria-modal="true" aria-labelledby="edit-user-title">
						<h2 id="edit-user-title">Modifier {editingUser.username}</h2>
						<form onSubmit={handleEditSubmit}>
							<label>
								Nom
								<input value={editForm.last_name} onChange={(event) => setEditForm({ ...editForm, last_name: event.target.value })} required />
							</label>
							<label>
								Prénom
								<input value={editForm.first_name} onChange={(event) => setEditForm({ ...editForm, first_name: event.target.value })} required />
							</label>
							<label>
								Email
								<input type="email" value={editForm.email} onChange={(event) => setEditForm({ ...editForm, email: event.target.value })} required />
							</label>
							<label>
								Rôle
								<select value={editForm.role_id} onChange={(event) => setEditForm({ ...editForm, role_id: event.target.value })} required>
									<option value="" disabled>Sélectionner un rôle</option>
									{attribuables.map((role) => <option key={role.id} value={role.id}>{role.libelle}</option>)}
								</select>
							</label>
							<label>
								Statut
								<select
									value={editForm.statut}
									onChange={(event) => setEditForm({ ...editForm, statut: event.target.value as StatutCompte })}
									disabled={editingUser.id === courant?.id}
								>
									<option value="ACTIF">Actif</option>
									<option value="INACTIF">Désactivé</option>
								</select>
							</label>
							<div className="form-actions">
								<button type="button" className="button button-ghost" onClick={() => setEditingUser(null)} disabled={saving}>Annuler</button>
								<button type="submit" className="button button-primary" disabled={saving || attribuables.length === 0}>
									{saving ? "Enregistrement..." : "Enregistrer"}
								</button>
							</div>
						</form>
					</section>
				</div>
			)}

			{reinitialisation && (
				<div className="user-dialog-backdrop" role="presentation" onClick={() => actionUserId === null && setReinitialisation(null)}>
					<div className="user-dialog" role="dialog" aria-modal="true" aria-labelledby="reset-title" onClick={(event) => event.stopPropagation()}>
						<h2 id="reset-title">Réinitialiser le mot de passe de {reinitialisation.username} ?</h2>
						<p className="helper-text">
							Un mot de passe temporaire sera généré et affiché une seule fois. L&apos;ancien mot de passe ne fonctionnera plus.
						</p>
						<div className="form-actions">
							<button className="button button-ghost" type="button" onClick={() => setReinitialisation(null)} disabled={actionUserId !== null}>
								Annuler
							</button>
							<button className="button button-primary" type="button" onClick={() => void confirmerReinitialisation()} disabled={actionUserId !== null}>
								{actionUserId !== null ? "Réinitialisation..." : "Réinitialiser"}
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
