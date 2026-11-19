"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { lienRetour, rubrique } from "@/lib/navigation";

/**
 * En-tête de page. Le libellé au-dessus du titre et le lien de retour se déduisent de l'adresse
 * (voir `navigation.ts`) ; `eyebrow` ne sert qu'à préciser (ex. catégorie d'un bassin).
 */
export function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: React.ReactNode }) {
  const pathname = usePathname();
  const retour = lienRetour(pathname);
  const libelle = eyebrow ?? rubrique(pathname);
  return (
    <>
      {retour && <Link className="lot-back-link page-retour" href={retour.href}>← {retour.label}</Link>}
      <div className="page-header">
        <div>
          {libelle && <p className="eyebrow">{libelle}</p>}
          <h1>{title}</h1>
          {description && <p className="page-description">{description}</p>}
        </div>
        {action}
      </div>
    </>
  );
}
