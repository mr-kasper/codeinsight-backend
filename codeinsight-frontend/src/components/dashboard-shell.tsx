"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { api } from "@/lib/api";
import type { Utilisateur } from "@/lib/types";

const navigation = [
  { href: "/projets", label: "Projets" },
  { href: "/projets/import", label: "Importer" },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Utilisateur | null>(null);
  const [ready, setReady] = useState(false);

  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    api.get<Utilisateur>("/auth/me")
      .then(setUser)
      .catch(() => {
        const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        router.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
      })
      .finally(() => setReady(true));
  }, [router]);

    if (!ready || !user) {
    return (
      <main className="screen-loader" role="status">
        <span className="spinner" />
        Chargement de votre espace…
      </main>
    );
  }

  return (
    <div className="app-shell">
      <header className="workspace-header">
        <Link className="brand" href="/projets">
          <span>
            CodeInsight
            <span className="brand-ai"> AI</span>
          </span>
        </Link>

        <nav
          className="workspace-nav"
          aria-label="Navigation principale">
            
          {navigation.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href === "/projets" &&
                pathname === "/projets/profil");

            return (
              <Link
                key={item.href}
                href={item.href}
                className={isActive ? "nav-link active" : "nav-link"}
              >
                {item.label}
              </Link>
            );
          })}

          {user.role === "ADMINISTRATEUR" && (
            <Link
              href="/admin/utilisateurs"
              className={
                pathname.startsWith("/admin")
                  ? "nav-link active"
                  : "nav-link"
              }
            >
              Utilisateurs
            </Link>
          )}
        </nav>

        <div className="workspace-account">
          <Link
            className="workspace-profile-link"
            href="/projets/profil"
            aria-label={`Ouvrir le profil de ${user.nom}`}
          >
            <span className="topbar-avatar">
              {user.nom.slice(0, 1).toUpperCase()}
            </span>

            <span className="workspace-user-name">
              {user.nom}
            </span>
          </Link>
        </div>
      </header>

      <main className="main-area">
        <div className="page-content">{children}</div>
      </main>
    </div>
  );
}
