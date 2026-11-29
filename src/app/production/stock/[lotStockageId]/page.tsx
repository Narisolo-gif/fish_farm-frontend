import { StockDetail } from "@/app/features/production/stocks/components/StockDetails";

export default async function StockDetailsPage({
    params,
    searchParams,
}: {
    params: Promise<{ lotStockageId: string }>;
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const { lotStockageId } = await params;
    // `?onglet=historique-sortie` : retour d'une sortie vente ; `&cloture=1` : proposer la clôture du lot.
    const { onglet, cloture } = await searchParams;

    return (
        <StockDetail
            lotStockageId={lotStockageId}
            initialSection={typeof onglet === "string" ? onglet : undefined}
            ouvrirCloture={cloture === "1"}
        />
    );
}
