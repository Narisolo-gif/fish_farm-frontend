"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouteur } from "@/lib/useRouteur";
import { ApiError } from "@/lib/apiErrors";
import { apiRequest, logout } from "@/lib/apiClient";
import { destinationApresConnexion, fermeLaSession, messageConnexion } from "@/lib/connexion";
import { fetchCurrentUser } from "@/lib/currentUser";
import { clearSession, getAccessToken, setTokens } from "@/lib/session";

type LoginResponse = { access: string; refresh: string };

/** Formulaire de connexion : invitation selon le motif, retour à la page demandée après connexion. */
export function ConnexionForm({ raison, suite }: { raison?: string; suite?: string }) {
	const router = useRouteur();
	const invitation = messageConnexion(raison);

	const [showPassword, setShowPassword] = useState(false);
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(false);
	const [verification, setVerification] = useState(true);

	// Session encore valide : pas besoin de se reconnecter, on part vers la page attendue.
	useEffect(() => {
		let actif = true;
		// Déconnexion ou mot de passe changé : la session est fermée (refresh révoqué côté backend).
		if (fermeLaSession(raison)) {
			void logout().finally(() => actif && setVerification(false));
			return () => {
				actif = false;
			};
		}
		if (!getAccessToken()) {
			void Promise.resolve().then(() => actif && setVerification(false));
			return () => {
				actif = false;
			};
		}
		fetchCurrentUser()
			.then((user) => {
				if (actif) {
					router.replace(
						destinationApresConnexion({ suite, role: user.role?.libelle ?? null, mustChangePassword: user.must_change_password }),
					);
				}
			})
			.catch(() => {
				if (actif) setVerification(false);
			});
		return () => {
			actif = false;
		};
	}, [raison, router, suite]);

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError("");
		setLoading(true);
		try {
			const data = await apiRequest<LoginResponse>("/api/auth/login/", {
				method: "POST",
				auth: false,
				body: JSON.stringify({ username, password }),
			});
			clearSession();
			setTokens(data.access, data.refresh);
			const user = await fetchCurrentUser();
			router.push(
				destinationApresConnexion({ suite, role: user.role?.libelle ?? null, mustChangePassword: user.must_change_password }),
			);
		} catch (err) {
			setError(
				err instanceof ApiError && err.status === 401
					? "Nom d'utilisateur ou mot de passe incorrect."
					: err instanceof Error
						? err.message
						: "Connexion impossible.",
			);
			setLoading(false);
		}
	}

	if (verification) {
		return (
			<div className="login-page">
				<p className="login-card" role="status">Vérification de la session…</p>
			</div>
		);
	}

	return (
		<div className="login-page">
			<form className="login-card" onSubmit={handleSubmit}>
				<div className="logo-box">Fish Farm Anosy</div>
				<h1>Bonjour !</h1>
				<p>Connectez-vous à votre espace de pilotage.</p>

				{invitation && (
					<p className={raison === "deconnexion" || raison === "mot-de-passe-change" ? "form-success" : "login-invitation"} role="status">
						{invitation}
					</p>
				)}

				<label>
					Nom d&apos;utilisateur
					<input
						type="text"
						placeholder="Votre nom d'utilisateur"
						autoComplete="username"
						value={username}
						onChange={(event) => setUsername(event.target.value)}
						required
					/>
				</label>

				<label>
					Mot de passe
					<span className="password-field">
						<input
							type={showPassword ? "text" : "password"}
							placeholder="••••••••"
							autoComplete="current-password"
							value={password}
							onChange={(event) => setPassword(event.target.value)}
							required
						/>
						<button
							type="button"
							className="password-toggle"
							aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
							onClick={() => setShowPassword((visible) => !visible)}
						>
							{showPassword ? "Masquer" : "Afficher"}
						</button>
					</span>
				</label>

				{error && <p className="login-error" role="alert">{error}</p>}

				<button className="button button-primary" type="submit" disabled={loading}>
					{loading ? "Connexion…" : "Se connecter"}
				</button>
			</form>
		</div>
	);
}
