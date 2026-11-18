"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AccesProtege } from "@/components/AccesProtege";
import { peutOuvrir } from "@/lib/acces";
import { logout } from "@/lib/apiClient";
import { useCurrentUser } from "@/lib/currentUser";

type SidebarProps = {
  isAdmin: boolean;
  role: string | undefined;
  onLogout: () => void;
};

const adminNavigation = [
  { label: "Utilisateurs", href: "/admin/users", icon: "♙" },
  { label: "Provenderies", href: "/provende", icon: "▣" },
  { label: "Commandes", href: "/admin/orders", icon: "▤" },
  { label: "Tableau de bord", href: "/admin", icon: "⌂" },
  { label: "Bassins", href: "/bassins", icon: "⌂" },
];

const topNavigation = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Production", href: "/production" },
  { label: "Administration", href: "/admin" },
  { label: "Bassins", href: "/bassins" },
  { label: "Provenderies", href: "/provende" },
];

const productionNavigation = [
  { label: "Reproduction", href: "/production/reproduction", icon: "♡" },
  { label: "Écloserie", href: "/production/ecloserie", icon: "◯" },
  { label: "Lots", href: "/production/lots", icon: "▤" },
  { label: "Traitement", href: "/production/traitement", icon: "✣" },
  { label: "Stocks", href: "/production/stock", icon: "▣" },
  { label: "Grossissements", href: "/production/grossissement", icon: "↟" },
];

function Sidebar({ isAdmin, role, onLogout }: SidebarProps) {
  // Un lien n'apparaît que si son écran est accessible (droit API, voir `acces.ts`).
  const navigation = (isAdmin ? adminNavigation : productionNavigation).filter((item) =>
    peutOuvrir(role, item.href),
  );

  return (
    <aside className="sidebar">
      <div className="sidebar-label">{isAdmin ? "Admin" : "Production"}</div>
      <nav aria-label={`Navigation ${isAdmin ? "Admin" : "Production"}`}>
        {navigation.map((item) => (
          <Link key={item.href} href={item.href} className="module-link">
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
    router.push("/login");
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
          {topNavigation
            .filter((item) => peutOuvrir(role, item.href))
            .map((item) => (
              <Link key={item.href} href={item.href}>{item.label}</Link>
            ))}
        </nav>
        <label className="search-box">
          <span aria-hidden="true">⌕</span>
          <input type="search" placeholder="Rechercher" aria-label="Rechercher" />
        </label>
        <div className="top-actions">
          <span className="notification" aria-label="Notifications">♧</span>
          <details className="profile-menu">
            <summary>
              <span className="profile-avatar" aria-hidden="true">{username.charAt(0).toUpperCase()}</span>
              <span className="profile-name">{username}</span>
              <span aria-hidden="true">⌄</span>
            </summary>
            <div className="profile-dropdown">
              <strong>{username}</strong>
              <button type="button" onClick={handleLogout}>Déconnexion</button>
            </div>
          </details>
        </div>
      </header>
      <div className="workspace">
        <Sidebar isAdmin={pathname.startsWith("/admin")} role={role} onLogout={handleLogout} />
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
