"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionIcon } from "@/components/ActionIcon";
import { DetailIconLink } from "@/components/DetailIconLink";
import { useCurrentUser } from "@/lib/currentUser";
import { deleteLot } from "@/app/features/production/lots/services/lotApi";
import { actionsLot, type LotRecord } from "@/app/features/production/lots/types/lot.types";

/** Seule action de la colonne « Actions » de l'historique : la gestion du lot se fait depuis le détail. */
export function LotDetailLink({ lot }: { lot: Pick<LotRecord, "id" | "reference"> }) {
	return <DetailIconLink href={`/production/lots/${lot.id}`} label={`Voir le détail du lot ${lot.reference}`} />;
}

/**
 * Actions de gestion affichées dans la page détail du lot, selon le rôle et le stade.
 * Pas de clôture : la fin de vie d'un lot passe par la clôture du lot de grossissement.
 */
export function LotActions({
	lot,
	onDeleted,
	onError,
}: {
	lot: LotRecord;
	onDeleted: (lot: LotRecord) => void;
	onError: (message: string) => void;
}) {
	const [isBusy, setIsBusy] = useState(false);
	const [confirmation, setConfirmation] = useState(false);
	const { user } = useCurrentUser();
	const actions = actionsLot(user?.role?.libelle, lot);

	async function handleDelete() {
		setIsBusy(true);
		try {
			await deleteLot(lot.id);
			setConfirmation(false);
			onDeleted(lot);
		} catch (error) {
			onError(error instanceof Error ? error.message : "Impossible de supprimer ce lot.");
			setConfirmation(false);
			setIsBusy(false);
		}
	}

	return (
		<div className="lot-actions">
			{actions.modifier && (
				<Link
					className="button button-ghost icon-button"
					href={`/production/lots/${lot.id}/modifier`}
					aria-label={`Modifier le lot ${lot.reference}`}
					title="Modifier"
				>
					<ActionIcon name="edit" />
				</Link>
			)}
			{actions.supprimer && (
				<button
					type="button"
					className="button button-danger icon-button"
					onClick={() => setConfirmation(true)}
					disabled={isBusy}
					aria-label={`Supprimer le lot ${lot.reference}`}
					title="Supprimer"
				>
					<ActionIcon name="delete" />
				</button>
			)}
			{confirmation && (
				<div className="user-dialog-backdrop" role="presentation" onClick={() => !isBusy && setConfirmation(false)}>
					<div
						className="user-dialog"
						role="dialog"
						aria-modal="true"
						aria-labelledby={`suppression-lot-${lot.id}`}
						onClick={(event) => event.stopPropagation()}
					>
						<h2 id={`suppression-lot-${lot.id}`}>Supprimer le lot {lot.reference} ?</h2>
						<p className="helper-text">La suppression est définitive.</p>
						<div className="form-actions">
							<button className="button button-ghost" type="button" onClick={() => setConfirmation(false)} disabled={isBusy}>
								Annuler
							</button>
							<button className="button button-danger" type="button" onClick={() => void handleDelete()} disabled={isBusy}>
								{isBusy ? "Suppression..." : "Supprimer"}
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
