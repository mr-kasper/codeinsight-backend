
"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { api } from "@/lib/api";
import type { Analyse } from "@/lib/types";

import MarkdownRenderer from "@/components/MarkdownRenderer";

const severityOrder = ["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;

function normalizeSeverity(value?: string) {
  const normalized = (value ?? "").trim().toUpperCase();

  switch (normalized) {
    case "CRITIQUE":
    case "CRITICAL":
      return "CRITICAL";
    case "HAUTE":
    case "HIGH":
      return "HIGH";
    case "MOYENNE":
    case "MEDIUM":
      return "MEDIUM";
    case "FAIBLE":
    case "LOW":
      return "LOW";
    default:
      return "LOW";
  }
}

function dateLabel(value?: string) {
  if (!value) return "—";

  const parsed = new Date(value);

  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "long",
        timeStyle: "short",
      }).format(parsed);
}

function statusLabel(status: string) {
  return status.replaceAll("_", " ").toLocaleLowerCase("fr-FR");
}

export default function AnalysisPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [analysis, setAnalysis] = useState<Analyse | null>(null);
  const [error, setError] = useState("");
  const [resolvedId, setResolvedId] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [query, setQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [sortMode, setSortMode] = useState<"severity" | "file">("severity");

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    async function load() {
      try {
        const result = await api.get<Analyse>(`/analyses/${id}`);

        if (!active) return;

        setAnalysis(result);
        setError("");
        setResolvedId(id);

        if (["EN_ATTENTE", "EN_COURS"].includes(result.statut)) {
          timer = setTimeout(load, 3000);
        }
      } catch (reason) {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Analyse introuvable."
          );
          setResolvedId(id);
        }
      }
    }

    void load();

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id]);

  async function retryAnalysis() {
    const projectId = analysis?.projet?.id;

    if (!projectId) return;

    setRetrying(true);
    setError("");

    try {
      const next = await api.post<Analyse>(
        `/projets/${projectId}/analyses`
      );

      router.replace(`/analyses/${next.id}`);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Impossible de relancer l’analyse."
      );
      setRetrying(false);
    }
  }

  const problems = useMemo(
    () => analysis?.problemes ?? [],
    [analysis?.problemes]
  );

  const filteredProblems = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("fr-FR");

    const matches = problems.filter((problem) => {
      const matchesSeverity =
        severityFilter === "ALL" ||
        normalizeSeverity(problem.gravite) === severityFilter;

      const searchableText = [
        problem.categorie,
        problem.fichier,
        problem.message,
        problem.explicationIA,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("fr-FR");

      return (
        matchesSeverity &&
        (!needle || searchableText.includes(needle))
      );
    });

    const severityRank = (severity?: string) => {
      const index = severityOrder.indexOf(
        (severity ?? "LOW").toUpperCase() as (typeof severityOrder)[number]
      );

      return index < 0 ? severityOrder.length : index;
    };

    return matches.sort((a, b) => {
      if (sortMode === "file") {
        const byFile = (a.fichier ?? "").localeCompare(
          b.fichier ?? "",
          "fr"
        );

        return byFile || (a.ligne ?? 0) - (b.ligne ?? 0);
      }

      return (
        severityRank(a.gravite) - severityRank(b.gravite) ||
        (a.fichier ?? "").localeCompare(b.fichier ?? "", "fr")
      );
    });
  }, [problems, query, severityFilter, sortMode]);

  const isCurrentAnalysis =
    analysis?.id === Number(id) && resolvedId === id;

  if (resolvedId !== id) {
    return (
      <div className="content-wrap">
        <div className="loading-card" role="status">
          <span className="spinner" />
          Récupération du rapport…
        </div>
      </div>
    );
  }

  if (!isCurrentAnalysis || !analysis) {
    return (
      <div className="content-wrap analysis-error">
        <div className="alert alert-error" role="alert">
          {error || "Analyse introuvable."}
        </div>

        <Link href="/projets" className="button button-secondary">
          Retour aux projets
        </Link>
      </div>
    );
  }

  const running = ["EN_ATTENTE", "EN_COURS"].includes(analysis.statut);
  const failed = analysis.statut === "ECHEC";
  const score = analysis.scoreGlobal ?? 0;

  const severityCounts = severityOrder.map((severity) => ({
    severity,
    count: problems.filter((item) => normalizeSeverity(item.gravite) === severity).length,
  }));

  return (
    <div className="content-wrap analysis-page">
      <div className="report-backline">
        <Link className="back-link" href="/projets">
          ← Projets
        </Link>

        <span>Analyse du {dateLabel(analysis.dateAnalyse)}</span>
      </div>

      <header className="report-heading">
        <div>
          <span className="eyebrow">RAPPORT D’ANALYSE</span>
          <h1>{analysis.projet?.nom ?? "Projet"}</h1>
          <p>
            Résultats de l’analyse statique et éléments de contexte
          </p>
        </div>

        <span
          className={`status-tag large-status status-${analysis.statut.toLowerCase()}`}
        >
          {statusLabel(analysis.statut)}
        </span>
      </header>

      {running && (
        <section
          className="progress-banner"
          role="status"
          aria-live="polite"
        >
          <span className="spinner" />

          <div>
            <strong>
              {analysis.statut === "EN_ATTENTE"
                ? "Analyse en attente"
                : "Analyse en cours"}
            </strong>
            <p>Le rapport se met à jour automatiquement</p>
          </div>
        </section>
      )}

      {error && (
        <div className="alert alert-error analysis-alert" role="alert">
          {error}
        </div>
      )}

      {failed && (
        <section className="failure-panel">
        <div>
        <h2>L’analyse n’a pas abouti</h2>

        {analysis.syntheseIA ? (
          <MarkdownRenderer content={analysis.syntheseIA} />
        ) : (
          <p>
          Vérifiez que l’archive contient un projet Maven valide,
          puis relancez l’analyse.
          </p>
        )}
        </div>

          <button
            className="button button-primary"
            onClick={retryAnalysis}
            disabled={retrying}
          >
            {retrying ? "Relance en cours…" : "Relancer l’analyse"}
          </button>
        </section>
      )}

      {!running && !failed && (
        <>
          <section
            className="report-overview"
            aria-label="Synthèse du rapport"
          >
            <div className="score-panel">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">SCORE GLOBAL</span>
                  <h2>Qualité du projet</h2>
                </div>
              </div>

              <div className="score-content">
                <div
                  className="score-ring"
                  style={
                    { "--score": `${score}%` } as React.CSSProperties
                  }
                  role="img"
                  aria-label={`Score de qualité : ${score} sur 100`}
                >
                  <span>
                    <strong>{score}</strong>
                    <small>/100</small>
                  </span>
                </div>

                <div className="score-description">
                  <strong>
                    {score >= 85
                      ? "Peu de risques relevés"
                      : score >= 65
                        ? "Quelques points à traiter"
                        : score >= 40
                          ? "Corrections recommandées"
                          : "Corrections prioritaires"}
                  </strong>

                  <p>
                    {problems.length} problème
                    {problems.length === 1 ? "" : "s"} relevé
                    {problems.length === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              <dl className="severity-summary">
                {severityCounts.map(({ severity, count }) => (
                  <div key={severity}>
                    <dt>
                      <span
                        className={`severity-dot severity-${severity.toLowerCase()}`}
                      />
                      {severity.toLocaleLowerCase("fr-FR")}
                    </dt>

                    <dd>{count}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <section className="summary-panel">
              <span className="eyebrow">SYNTHÈSE</span>
              <h2>À retenir</h2>
              {analysis.syntheseIA ? (
                <MarkdownRenderer content={analysis.syntheseIA} />
              ) : (
                <p>Aucune synthèse n’est disponible pour cette analyse.</p>
              )}
            </section>
          </section>

          <section
            className="findings-section"
            aria-labelledby="findings-title"
          >
            <div className="section-heading">
              <div>
                <h2 id="findings-title">Résultats détaillés</h2>
                <p>
                  Chaque entrée indique sa gravité et son emplacement dans
                  le projet
                </p>
              </div>

              <span className="count-pill" aria-live="polite">
                {filteredProblems.length} / {problems.length}
              </span>
            </div>

            {problems.length > 0 && (
              <div className="issue-filters">
                <label htmlFor="issue-search">
                  Rechercher
                  <input
                    id="issue-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Catégorie, fichier ou texte…"
                  />
                </label>

                <label htmlFor="severity-filter">
                  Gravité
                  <select
                    id="severity-filter"
                    value={severityFilter}
                    onChange={(event) =>
                      setSeverityFilter(event.target.value)
                    }
                  >
                    <option value="ALL">Toutes</option>
                    {severityOrder.map((severity) => (
                      <option key={severity} value={severity}>
                        {severity}
                      </option>
                    ))}
                  </select>
                </label>

                <label htmlFor="issue-sort">
                  Trier par
                  <select
                    id="issue-sort"
                    value={sortMode}
                    onChange={(event) =>
                      setSortMode(
                        event.target.value as "severity" | "file"
                      )
                    }
                  >
                    <option value="severity">Gravité</option>
                    <option value="file">Fichier et ligne</option>
                  </select>
                </label>
              </div>
            )}

            {filteredProblems.length > 0 ? (
              <ol className="findings-list" id="findings-list">
                {filteredProblems.map((problem, index) => {
                  const severity = (
                    problem.gravite ?? "LOW"
                  ).toLowerCase();

                  return (
                    <li
                      className="finding-row"
                      key={`${problem.fichier}-${problem.ligne}-${index}`}
                    >
                      <div className="finding-severity">
                        <span
                          className={`severity-dot severity-${severity}`}
                        />
                        <span>{problem.gravite ?? "LOW"}</span>
                      </div>

                      <div className="finding-content">
                        <div className="finding-title-row">
                          <h3>
                            {problem.categorie || "Problème détecté"}
                          </h3>

                          {problem.fichier && (
                            <code className="file-location">
                              {problem.fichier}
                              {problem.ligne ? `:${problem.ligne}` : ""}
                            </code>
                          )}
                        </div>

                        <p>
                          {problem.message || "Aucun détail fourni."}
                        </p>

                        {problem.explicationIA && (
                          <details className="finding-explanation">
                          <summary>Explication</summary>

                          <MarkdownRenderer content={problem.explicationIA} />
                          </details>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : problems.length > 0 ? (
              <div className="inline-empty">
                Aucun résultat ne correspond à ces filtres.{" "}
                <button
                  className="text-button"
                  onClick={() => {
                    setQuery("");
                    setSeverityFilter("ALL");
                  }}
                >
                  Effacer les filtres
                </button>
              </div>
            ) : (
              <div className="success-empty">
                <strong>Aucun problème détecté</strong>
                <p>
                  Aucun problème n’a été relevé dans le périmètre analysé
                </p>
              </div>
            )}
          </section>

          <section
            className="report-tools"
            aria-label="Exporter et partager le rapport"
          >
            <div>
              <span className="eyebrow">EXPORT</span>
              <h2>Conserver le rapport</h2>
              <p>
                Téléchargez une copie ou ouvrez le lien sur un autre appareil
              </p>

              <a
                className="button button-secondary"
                href={`/api/analyses/${analysis.id}/rapport.pdf`}
                target="_blank"
                rel="noreferrer"
              >
                Télécharger le PDF
              </a>
            </div>

            <div className="qr-share">
              <div>
                <span className="eyebrow">PARTAGE</span>
                <h3>Accès mobile</h3>
                <p>Scannez le code pour consulter ce rapport.</p>
              </div>

              <Image
                className="qr-image"
                src={`/api/analyses/${analysis.id}/qr.png`}
                alt="QR code du rapport d’analyse"
                width={88}
                height={88}
                unoptimized
              />
            </div>
          </section>
        </>
      )}
    </div>
  );
}
