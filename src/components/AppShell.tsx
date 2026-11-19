"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRouteur } from "@/lib/useRouteur";
import { AccesProtege } from "@/components/AccesProtege";
import { IndicateurNavigation } from "@/components/IndicateurNavigation";
import { peutOuvrir } from "@/lib/acces";
import { pageAccueil } from "@/lib/accueil";
import { urlConnexion } from "@/lib/connexion";
import { useCurrentUser } from "@/lib/currentUser";
import { afficheMenuProduction, lienActif, NAVIGATION_PRINCIPALE, NAVIGATION_PRODUCTION, ongletActif } from "@/lib/navigation";

type SidebarProps = {
  role: string | undefined;
  pathname: string;
};

function Sidebar({ role, pathname }: SidebarProps) {
  // Un lien n'apparaît que si son écran est accessible (droit API, voir `acces.ts`).
  const navigation = NAVIGATION_PRODUCTION.filter((item) => peutOuvrir(role, item.href));

  return (
    <aside className="sidebar">
      <div className="sidebar-label">Production</div>
      <nav aria-label="Navigation Production">
        {navigation.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`module-link${lienActif(pathname, item.href) ? " is-active" : ""}`}
            aria-current={lienActif(pathname, item.href) ? "page" : undefined}
          >
            <span>{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouteur();
  const { user } = useCurrentUser();
  const username = user?.username ?? "Utilisateur";
  const role = user?.role?.libelle;

  // La page de connexion ferme la session (motif « deconnexion ») : voir fermeLaSession.
  function handleLogout() {
    router.push(urlConnexion("deconnexion"));
  }

  if (pathname === "/login") {
    return (
      <>
        <IndicateurNavigation />
        {children}
      </>
    );
  }

  return (
    <div className="app-shell">
      <IndicateurNavigation />
      <header className="topbar">
        <Link href={user ? pageAccueil(role ?? null, false) : "/"} className="brand">
          <span className="brand-mark">F</span>
          <span>
            Fish Farm <em>Anosy</em>
          </span>
        </Link>
        <nav className="topnav" aria-label="Navigation principale">
          {NAVIGATION_PRINCIPALE
            .filter((item) => peutOuvrir(role, item.href))
            .map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={ongletActif(pathname, item.href) ? "is-active" : undefined}
                aria-current={ongletActif(pathname, item.href) ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
        </nav>
        <div className="top-actions">
          <details className="profile-menu">
            <summary>
              <span className="profile-avatar" aria-hidden="true">{username.charAt(0).toUpperCase()}</span>
              <span className="profile-name">{username}</span>
              {/* <span aria-hidden="true">⌄</span> */}
            </summary>
            <div className="profile-dropdown">
              <strong>{username}</strong>
              {role && <span className="profile-role">{role}</span>}
              <button type="button" onClick={handleLogout}>Déconnexion</button>
            </div>
          </details>
        </div>
      </header>
      <div className="workspace">
        {afficheMenuProduction(pathname) && <Sidebar role={role} pathname={pathname} />}
        <main className="main-content">
          <AccesProtege chemin={pathname}>{children}</AccesProtege>
        </main>
      </div>
      <footer className="footer">
        <span>Fish Farm Anosy</span>
        <span>Gestion de la production piscicole</span>
      </footer>
    </div>
  );
}
