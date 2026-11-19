"use client";

import { FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { Breadcrumb, PageHeader } from "@/components/PageHeader";
import { ApiError, MESSAGE_403, messagesHorsChamps } from "@/lib/apiErrors";
import { useCurrentUser } from "@/lib/currentUser";
import { rolesAttribuables } from "@/app/utilisateurs/comptes.logic";
import { creerUtilisateur, getRoles, type Role, type StatutCompte } from "@/app/utilisateurs/usersApi";

const CHAMPS_AFFICHES = ["last_name", "first_name", "username", "email", "role_id", "statut"];

function FieldError({ messages }: { messages?: string[] }) {
	if (!messages || messages.length === 0) return null;
	return <small className="form-error">{messages.join(" ")}</small>;
}

/** Création d'un compte (A, G) ; le rôle Administrateur n'est proposé qu'à l'Administrateur. */
export default function NewUserPage() {
	const { user: courant } = useCurrentUser();
	const [roles, setRoles] = useState<Role[]>([]);
	const [rolesLoading, setRolesLoading] = useState(true);
	const [lastName, setLastName] = useState("");
	const [firstName, setFirstName] = useState("");
	const [username, setUsername] = useState("");
	const [email, setEmail] = useState("");
	const [roleId, setRoleId] = useState("");
	const [statut, setStatut] = useState<StatutCompte>("ACTIF");
	const [erreurs, setErreurs] = useState<string[]>([]);
	const [champErreurs, setChampErreurs] = useState<Record<string, string[]>>({});
	const [loading, setLoading] = useState(false);
	const [cree, setCree] = useState<{ username: string; motDePasse: string } | null>(null);

	useEffect(() => {
		let actif = true;
		getRoles()
			.then((liste) => {
				if (actif) setRoles(liste);
			})
			.catch((err: unknown) => {
				if (actif) setErreurs([err instanceof Error ? err.message : "Impossible de charger les rôles."]);
			})
			.finally(() => {
				if (actif) setRolesLoading(false);
			});
		return () => {
			actif = false;
		};
	}, []);

	const attribuables = rolesAttribuables(courant?.role?.libelle ?? null, roles);

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setErreurs([]);
		setChampErreurs({});
		setLoading(true);
		try {
			const compte = await creerUtilisateur({
				last_name: lastName.trim(),
				first_name: firstName.trim(),
				username: username.trim(),
				email: email.trim(),
				role_id: Number(roleId),
				statut,
			});
			setCree({ username: compte.username, motDePasse: compte.mot_de_passe_temporaire });
		} catch (err) {
			if (err instanceof ApiError) {
				setChampErreurs(err.fieldErrors);
				setErreurs(err.status === 403 ? [err.generalMessage || MESSAGE_403] : messagesHorsChamps(err, CHAMPS_AFFICHES));
			} else {
				setErreurs(["Impossible de créer cet utilisateur."]);
			}
		} finally {
			setLoading(false);
		}
	}

	if (cree) {
		return (
			<div className="page">
				<Breadcrumb items={["Utilisateurs", "Nouveau"]} />
				<PageHeader title="Compte créé" description={`Le compte ${cree.username} est prêt.`} />
				<div className="mot-de-passe-temporaire" role="status">
					<p>
						Mot de passe temporaire de <strong>{cree.username}</strong> : <code>{cree.motDePasse}</code>
					</p>
					<p className="helper-text">À communiquer à l&apos;utilisateur : il devra le changer à sa première connexion. Il ne sera plus affiché.</p>
					<Button href="/utilisateurs">Retour à la liste</Button>
				</div>
			</div>
		);
	}

	return (
		<div className="page">
			<Breadcrumb items={["Utilisateurs", "Nouveau"]} />
			<PageHeader title="Nouvel utilisateur" description="Créez un accès pour un membre de l'équipe ; un mot de passe temporaire est généré." />
			<form className="form-card" onSubmit={handleSubmit}>
				{erreurs.map((texte) => (
					<p key={texte} className="form-error" role="alert">{texte}</p>
				))}
				<label>
					Nom
					<input value={lastName} onChange={(event) => setLastName(event.target.value)} placeholder="Ex. Rasoanaivo" required />
					<FieldError messages={champErreurs.last_name} />
				</label>
				<label>
					Prénom
					<input value={firstName} onChange={(event) => setFirstName(event.target.value)} placeholder="Ex. Marie" required />
					<FieldError messages={champErreurs.first_name} />
				</label>
				<label>
					Nom d&apos;utilisateur
					<input value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Ex. marie.rasoanaivo" required />
					<FieldError messages={champErreurs.username} />
				</label>
				<label>
					Email
					<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nom@fishfarm.local" required />
					<FieldError messages={champErreurs.email} />
				</label>
				<label>
					Rôle
					<select value={roleId} onChange={(event) => setRoleId(event.target.value)} required disabled={rolesLoading || attribuables.length === 0}>
						<option value="" disabled>{rolesLoading ? "Chargement des rôles..." : "Sélectionner un rôle"}</option>
						{attribuables.map((role) => (
							<option key={role.id} value={role.id}>{role.libelle}</option>
						))}
					</select>
					<FieldError messages={champErreurs.role_id} />
				</label>
				<label>
					Statut
					<select value={statut} onChange={(event) => setStatut(event.target.value as StatutCompte)}>
						<option value="ACTIF">Actif</option>
						<option value="INACTIF">Désactivé</option>
					</select>
				</label>
				<div className="form-actions">
					<Button variant="ghost" href="/utilisateurs">Annuler</Button>
					<button type="submit" className="button button-primary" disabled={loading || rolesLoading || attribuables.length === 0}>
						{loading ? "Enregistrement..." : "Créer le compte"}
					</button>
				</div>
			</form>
		</div>
	);
}
