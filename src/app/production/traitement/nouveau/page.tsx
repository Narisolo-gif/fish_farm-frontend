import { PageHeader } from "@/components/PageHeader";
import { TraitementForm } from "@/app/features/production/traitement/components/TraitementForm";

export default function NewTraitementPage() {
	return (
		<div className="page">
			<PageHeader
				title="Ouvrir un traitement"
				description="Associez un lot éligible à un bassin actif de traitement."
			/>
			<TraitementForm />
		</div>
	);
}
