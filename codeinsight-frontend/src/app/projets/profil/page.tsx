"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import type { Analyse, Projet, Utilisateur } from "@/lib/types";

function formatDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(date);
}

export default function DeveloperProfilePage() {
  const [user, setUser] = useState<Utilisateur | null>(null);
  const [projects, setProjects] = useState<Projet[]>([]);
  const [analysesByProject, setAnalysesByProject] = useState<Record<number, Analyse[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      try {
        const [profile, ownProjects] = await Promise.all([
          api.get<Utilisateur>("/auth/me"),
          api.get<Projet[]>("/projets"),
        ]);
        const entries = await Promise.all(ownProjects.map(async (project) => {
          try {
            return [project.id, await api.get<Analyse[]>(`/projets/${project.id}/analyses`)] as const;
          } catch {
            return [project.id, []] as const;
          }
        }));
        if (active) {
          setUser(profile);
          setProjects(ownProjects);
          setAnalysesByProject(Object.fromEntries(entries));
        }
        
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Impossible de charger le profil.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadProfile();
    return () => { active = false; };
  }, []);

  async function logout() {
    setSigningOut(true);
    try { await api.post("/auth/logout"); } catch { /* Continue to sign-in if the session has already expired. */ } finally { router.replace("/login"); }
  }

  const allAnalyses = Object.values(analysesByProject).flat();
  const completed = allAnalyses.filter((analysis) => analysis.statut === "TERMINEE").length;

  if (loading) return <div className="content-wrap"><div className="loading-card" role="status"><span className="spinner" />Chargement de votre profil…</div></div>;

  return <div className="content-wrap profile-page">
    {error && <div className="alert alert-error" role="alert">{error}</div>}
    {user && <>
      <section className="profile-hero">
        <div className="profile-identity">
          <span className="profile-avatar">{user.nom.slice(0, 1).toUpperCase()}</span>
          <div><span className="eyebrow">ESPACE PERSONNEL</span><h1>{user.nom}</h1><p>{user.email}</p></div>
        </div>
        <div className="profile-hero-side"><span className="profile-role">{user.role === "ADMINISTRATEUR" ? "Administrateur" : "Développeur"}</span><Link className="button profile-add-button" href="/projets/import">Ajouter un projet <span>＋</span></Link></div>
      </section>
      <div className="profile-stats">
        <div><span>Projets personnels</span><strong>{projects.length}</strong></div>
        <div><span>Analyses lancées</span><strong>{allAnalyses.length}</strong></div>
        <div><span>Analyses terminées</span><strong>{completed}</strong></div>
      </div>
      <section className="profile-projects">
        <div className="section-heading"><div><span className="eyebrow section-kicker">VOTRE ESPACE PRIVÉ</span><h2>Mes projets</h2><p>Seuls les projets associés à votre compte sont affichés ici.</p></div><span className="count-pill">{projects.length} au total</span></div>
        {projects.length === 0 ? <div className="profile-empty"><span>＋</span><div><strong>Aucun projet associé</strong><p>Importez un dépôt Java pour commencer votre première analyse.</p></div><Link className="button profile-add-button" href="/projets/import">Importer un projet</Link></div> : <div className="profile-project-list">{projects.map((project) => {
          const analyses = [...(analysesByProject[project.id] ?? [])].sort((a, b) => {
            const first = a.dateAnalyse ? new Date(a.dateAnalyse).getTime() : 0;
            const second = b.dateAnalyse ? new Date(b.dateAnalyse).getTime() : 0;
            return (Number.isNaN(second) ? 0 : second) - (Number.isNaN(first) ? 0 : first);
          });
          const latest = analyses[0];
          return <article className="profile-project-row" key={project.id}>
            <span className="profile-project-symbol">{(project.nom || "P").slice(0, 1).toUpperCase()}</span>
            <div className="profile-project-name"><strong>{project.nom}</strong><span>{project.langage || "Java"} · Ajouté le {formatDate(project.dateCreation)}</span></div>
            <div className="profile-project-result"><span>{analyses.length} analyse{analyses.length > 1 ? "s" : ""}</span>{latest ? <Link href={`/analyses/${latest.id}`} className={`status-tag status-${latest.statut.toLowerCase()}`}>{latest.statut.replaceAll("_", " ")} <span>→</span></Link> : <span className="muted">Aucun résultat</span>}</div>
            {latest && <Link className="profile-project-open" href={`/analyses/${latest.id}`}>Ouvrir <span>↗</span></Link>}
          </article>;
        })}</div>}
      </section>
      <footer className="profile-footer"><span>Connecté avec {user.email}</span><button className="profile-signout" disabled={signingOut} onClick={logout}>{signingOut ? "Déconnexion…" : "Se déconnecter"}</button></footer>
    </>}
  </div>;
}
