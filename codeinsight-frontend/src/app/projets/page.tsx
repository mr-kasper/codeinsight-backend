"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { api } from "@/lib/api";
import type { Analyse, Projet } from "@/lib/types";

type ProjectHistory = {
  project: Projet;
  analysis: Analyse;
};

function formatDate(value?: string) {
  if (!value) return "Date inconnue";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
  }).format(date);
}

function dateValue(value?: string) {
  if (!value) return 0;

  const timestamp = new Date(value).getTime();

  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function statusLabel(status: string) {
  return status.replaceAll("_", " ").toLocaleLowerCase("fr-FR");
}

export default function ProjectsPage() {
  const router = useRouter();

  const [projects, setProjects] = useState<Projet[]>([]);
  const [histories, setHistories] = useState<Record<number, Analyse[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [launching, setLaunching] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    async function loadProjects() {
      try {
        const items = await api.get<Projet[]>("/projets");

        const entries = await Promise.all(
          items.map(async (project) => {
            try {
              const analyses = await api.get<Analyse[]>(
                `/projets/${project.id}/analyses`
              );

              return [project.id, analyses] as const;
            } catch {
              return [project.id, []] as const;
            }
          })
        );

        if (active) {
          setProjects(items);
          setHistories(Object.fromEntries(entries));
        }
      } catch (reason) {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Impossible de charger les projets."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadProjects();

    return () => {
      active = false;
    };
  }, []);

  async function startAnalysis(projectId: number) {
    setLaunching(projectId);
    setError("");

    try {
      const analysis = await api.post<Analyse>(
        `/projets/${projectId}/analyses`
      );

      router.push(`/analyses/${analysis.id}`);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "L’analyse n’a pas pu démarrer."
      );

      setLaunching(null);
    }
  }

  const allAnalyses = useMemo(
    () =>
      projects.flatMap((project) =>
        (histories[project.id] ?? []).map(
          (analysis) => ({ project, analysis }) satisfies ProjectHistory
        )
      ),
    [projects, histories]
  );

  const recentAnalyses = useMemo(
    () =>
      [...allAnalyses]
        .sort(
          (a, b) =>
            dateValue(b.analysis.dateAnalyse) -
            dateValue(a.analysis.dateAnalyse)
        )
        .slice(0, 8),
    [allAnalyses]
  );

  const completed = allAnalyses.filter(
    ({ analysis }) => analysis.statut === "TERMINEE"
  ).length;

  const latestCompletedByProject = projects.flatMap((project) => {
    const latest = [...(histories[project.id] ?? [])]
      .filter((analysis) => analysis.statut === "TERMINEE")
      .sort(
        (a, b) => dateValue(b.dateAnalyse) - dateValue(a.dateAnalyse)
      )[0];

    return latest ? [{ project, analysis: latest }] : [];
  });

  const scoredProjects = latestCompletedByProject.filter(
    ({ analysis }) => typeof analysis.scoreGlobal === "number"
  );

  const averageScore = scoredProjects.length
    ? Math.round(
        scoredProjects.reduce(
          (total, { analysis }) => total + (analysis.scoreGlobal ?? 0),
          0
        ) / scoredProjects.length
      )
    : null;

  const criticalIssues = latestCompletedByProject.reduce(
    (total, { analysis }) =>
      total +
      (analysis.problemes ?? []).filter(
        (issue) => issue.gravite === "CRITICAL"
      ).length,
    0
  );

  const highIssues = latestCompletedByProject.reduce(
    (total, { analysis }) =>
      total +
      (analysis.problemes ?? []).filter(
        (issue) => issue.gravite === "HIGH"
      ).length,
    0
  );

  return (
    <div className="content-wrap projects-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">ESPACE DE TRAVAIL</span>
          <h1>Vue d’ensemble</h1>
          <p>État des projets et résultats de leurs analyses.</p>
        </div>

        <Link className="button button-primary" href="/projets/import">
          Importer un projet
        </Link>
      </header>

      <section className="summary-strip" aria-label="Indicateurs de qualité">
        <div>
          <span>Projets</span>
          <strong>{loading ? "—" : projects.length}</strong>
        </div>

        <div>
          <span>Analyses terminées</span>
          <strong>{loading ? "—" : completed}</strong>
        </div>

        <div>
          <span>Score moyen*</span>
          <strong>
            {loading
              ? "—"
              : averageScore === null
                ? "—"
                : `${averageScore}/100`}
          </strong>
        </div>

        <div className="summary-severity">
          <span>Critiques*</span>
          <strong>{loading ? "—" : criticalIssues}</strong>
        </div>

        <div className="summary-severity">
          <span>Élevés*</span>
          <strong>{loading ? "—" : highIssues}</strong>
        </div>
      </section>

      <p className="metrics-note">
        *Calculés à partir de la dernière analyse terminée de chaque projet.
      </p>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <section className="data-section" aria-labelledby="projects-title">
        <div className="section-heading">
          <div>
            <h2 id="projects-title">Vos dépôts</h2>
            <p>Les projets accessibles depuis votre compte.</p>
          </div>

          <span className="count-pill">
            {projects.length} projet{projects.length === 1 ? "" : "s"}
          </span>
        </div>

        {loading ? (
          <div className="loading-card" role="status">
            <span className="spinner" />
            Chargement de vos projets…
          </div>
        ) : error ? (
          <div className="inline-empty">
            Les données n’ont pas pu être chargées. Vérifiez votre connexion,
            puis actualisez la page.
          </div>
        ) : projects.length === 0 ? (
          <div className="empty-state">
            <h3>Aucun projet pour le moment</h3>
            <p>
              Importez une archive ZIP contenant les sources d’un projet Java
              pour commencer.
            </p>

            <Link className="button button-primary" href="/projets/import">
              Importer votre premier projet
            </Link>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table projects-table">
              <caption className="sr-only">
                Projets Java associés à votre compte
              </caption>

              <thead>
                <tr>
                  <th scope="col">Projet</th>
                  <th scope="col">Dernière analyse</th>
                  <th scope="col">Score</th>
                  <th scope="col">Critique / élevé</th>
                  <th scope="col">Historique</th>
                  <th scope="col">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>

              <tbody>
                {projects.map((project) => {
                  const analyses = [...(histories[project.id] ?? [])].sort(
                    (a, b) =>
                      dateValue(b.dateAnalyse) - dateValue(a.dateAnalyse)
                  );

                  const latest = analyses[0];

                  const latestCompleted = analyses.find(
                    (analysis) => analysis.statut === "TERMINEE"
                  );

                  const critical = (
                    latestCompleted?.problemes ?? []
                  ).filter((issue) => issue.gravite === "CRITICAL").length;

                  const high = (
                    latestCompleted?.problemes ?? []
                  ).filter((issue) => issue.gravite === "HIGH").length;

                  return (
                    <tr key={project.id}>
                      <td>
                        <div className="project-name-cell">
                          <strong>{project.nom}</strong>
                          <span>
                            {project.langage || "Java"} · Importé le{" "}
                            {formatDate(project.dateCreation)}
                          </span>
                        </div>
                      </td>

                      <td>
                        {latest ? (
                          <>
                            <Link
                              className="table-link"
                              href={`/analyses/${latest.id}`}
                            >
                              {formatDate(latest.dateAnalyse)}
                            </Link>

                            <span
                              className={`status-tag status-${latest.statut.toLowerCase()}`}
                            >
                              {statusLabel(latest.statut)}
                            </span>
                          </>
                        ) : (
                          <span className="muted">Non analysé</span>
                        )}
                      </td>

                      <td>
                        {latestCompleted?.scoreGlobal == null ? (
                          "—"
                        ) : (
                          <strong>{latestCompleted.scoreGlobal}/100</strong>
                        )}
                      </td>

                      <td>
                        {latestCompleted ? (
                          <span className="issue-counts">
                            <span className="issue-critical">
                              {critical} crit.
                            </span>
                            <span className="issue-high">
                              {high} élevés
                            </span>
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>

                      <td>
                        {analyses.length} analyse
                        {analyses.length === 1 ? "" : "s"}
                      </td>

                      <td>
                        <button
                          className="button button-secondary button-small"
                          disabled={launching === project.id}
                          aria-label={`${
                            launching === project.id
                              ? "Démarrage de l’analyse de"
                              : "Lancer une analyse pour"
                          } ${project.nom}`}
                          onClick={() => startAnalysis(project.id)}
                        >
                          {launching === project.id
                            ? "Démarrage…"
                            : "Analyser"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {!loading && recentAnalyses.length > 0 && (
        <section
          className="data-section history-section"
          aria-labelledby="history-title">

          <div className="section-heading">
            <div>
              <h2 id="history-title">Historique récent</h2>
              <p>
                Les analyses, classées de la plus récente à la plus ancienne.
              </p>
            </div>
          </div>

          <div className="table-scroll">
            <table className="data-table">
              <caption className="sr-only">
                Les huit analyses récentes
              </caption>

              <thead>
                <tr>
                  <th scope="col">Projet</th>
                  <th scope="col">Date</th>
                  <th scope="col">Statut</th>
                  <th scope="col">Score</th>
                  <th scope="col">
                    <span className="sr-only">Rapport</span>
                  </th>
                </tr>
              </thead>

              <tbody>
                {recentAnalyses.map(({ project, analysis }) => (
                  <tr key={analysis.id}>
                    <td>
                      <strong>{project.nom}</strong>
                    </td>

                    <td>{formatDate(analysis.dateAnalyse)}</td>

                    <td>
                      <span
                        className={`status-tag status-${analysis.statut.toLowerCase()}`}
                      >
                        {statusLabel(analysis.statut)}
                      </span>
                    </td>

                    <td>
                      {analysis.statut === "TERMINEE"
                        ? `${analysis.scoreGlobal ?? "—"}/100`
                        : "—"}
                    </td>

                    <td>
                      <Link
                        className="table-link"
                        href={`/analyses/${analysis.id}`}
                      >
                        Consulter
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}