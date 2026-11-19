"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AccesProtege } from "@/components/AccesProtege";
import { peutOuvrir } from "@/lib/acces";
import { logout } from "@/lib/apiClient";
import { urlConnexion } from "@/lib/connexion";
import { useCurrentUser } from "@/lib/currentUser";
import { afficheMenuProduction, lienActif, NAVIGATION_PRINCIPALE, ongletActif } from "@/lib/navigation";

type SidebarProps = {
  role: string | undefined;
  pathname: string;
  onLogout: () => void;
};

const productionNavigation = [
  { label: "Reproduction", href: "/production/reproduction", icon: "♡" },
  { label: "Écloserie", href: "/production/ecloserie", icon: "◯" },
  { label: "Lots", href: "/production/lots", icon: "▤" },
  { label: "Traitement", href: "/production/traitement", icon: "✣" },
  { label: "Stocks", href: "/production/stock", icon: "▣" },
  { label: "Grossissements", href: "/production/grossissement", icon: "↟" },
  { label: "Paramètres environnementaux", href: "/environnement", icon: "≈" },
];

function Sidebar({ role, pathname, onLogout }: SidebarProps) {
  // Un lien n'apparaît que si son écran est accessible (droit API, voir `acces.ts`).
  const navigation = productionNavigation.filter((item) => peutOuvrir(role, item.href));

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
      <button
        type="button"
        className="side-link"
        onClick={onLogout}
        style={{ marginTop: "auto", width: "100%", border: 0, background: "transparent", textAlign: "left" }}
      >
        Déconnexion
      </button>
    </aside>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useCurrentUser();
  const username = user?.username ?? "Utilisateur";
  const role = user?.role?.libelle;

  async function handleLogout() {
    await logout();
    router.push(urlConnexion("deconnexion"));
  }

  if (pathname === "/login") {
    return children;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link href="/" className="brand">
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
              <button type="button" onClick={handleLogout}>Déconnexion</button>
            </div>
          </details>
        </div>
      </header>
      <div className="workspace">
        {afficheMenuProduction(pathname) && <Sidebar role={role} pathname={pathname} onLogout={handleLogout} />}
        <main className="main-content">
          <AccesProtege chemin={pathname}>{children}</AccesProtege>
        </main>
      </div>
      <footer className="footer">
        <span>Fish Farm Anosy</span>
        <span>© 2025 · Prototype frontend</span>
      </footer>
    </div>
  );
}
