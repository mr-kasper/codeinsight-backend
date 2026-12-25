"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent, type FormEvent } from "react";

import { api } from "@/lib/api";
import type { Projet } from "@/lib/types";

export default function ImportProjectPage() {
  const router = useRouter();

  const [method, setMethod] = useState<"zip" | "github">("zip");
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [githubName, setGithubName] = useState("");
  const [githubBranch, setGithubBranch] = useState("");
  const [dragging, setDragging] = useState(false);

  const fileInput = useRef<HTMLInputElement>(null);

  function acceptFile(file?: File) {
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".zip")) {
      setError("Le fichier doit être une archive .zip.");
      setFileName("");

      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setError("");
    setFileName(file.name);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);

    const file = event.dataTransfer.files[0];

    if (!file) return;
    acceptFile(file);

    if (file.name.toLowerCase().endsWith(".zip") && fileInput.current) {
      const transfer = new DataTransfer();
      transfer.items.add(file);
      fileInput.current.files = transfer.files;
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");
    setBusy(true);

    try {
      const form = new FormData(event.currentTarget);

      const project = await api.post<Projet>("/projets", form);

      router.push("/projets");
      router.refresh();
      void project;

    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "L’import a échoué");

    } finally { 
      setBusy(false); 
    }
  }

  async function submitGithub(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const url = githubUrl.trim();
    if (!/^https:\/\/(?:www\.)?github\.com\/[A-Za-z0-9][A-Za-z0-9_-]{0,38}\/[A-Za-z0-9._-]{1,100}(?:\.git)?\/?$/i.test(url)) {
      setError("Saisissez l’URL HTTPS d’un dépôt GitHub au format github.com/propriétaire/dépôt.");
      return;
    }
    const branch = githubBranch.trim();
    if (branch && (!/^[A-Za-z0-9_][A-Za-z0-9._/+@#-]*$/.test(branch) || branch.includes(".."))) {
      setError("Le nom de branche contient des caractères non autorisés.");
      return;
    }

    setBusy(true);
    try {
      const analysis = await api.importGitHub({
        nom: githubName.trim(),
        url,
        branche: branch,
      });
      if (!analysis || !Number.isSafeInteger(analysis.id) || analysis.id <= 0) {
        throw new Error("Le serveur n’a pas renvoyé l’identifiant de l’analyse.");
      }

      setSuccess("Dépôt importé. L’analyse démarre, ouverture du rapport…");
      await new Promise((resolve) => window.setTimeout(resolve, 700));
      router.push(`/analyses/${analysis.id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "L’import GitHub a échoué.");
    } finally {
      setBusy(false);
    }
  }

  function changeMethod(nextMethod: "zip" | "github") {
    setMethod(nextMethod);
    setError("");
    setSuccess("");
  }

  return <div className="content-wrap import-page">

    <Link className="back-link" href="/projets">← Tous les projets</Link>

    <header className="page-heading compact-heading"><div><span className="eyebrow">AJOUTER UN DÉPÔT</span><h1>Importer un projet</h1><p>Choisissez une archive ZIP ou importez un dépôt GitHub pour lancer son analyse.</p></div></header>

    <div className="import-layout">
      
      <section className="panel import-panel" aria-labelledby="import-title">
        <div className="panel-heading"><div><h2 id="import-title">Détails du dépôt</h2><p>Les fichiers seront associés à votre compte.</p></div></div>

        <div className="import-method-switch" role="group" aria-label="Méthode d’import du projet">
          <button type="button" className={`button ${method === "zip" ? "button-primary" : "button-secondary"}`} aria-pressed={method === "zip"} disabled={busy} onClick={() => changeMethod("zip")}>Archive ZIP</button>
          <button type="button" className={`button ${method === "github" ? "button-primary" : "button-secondary"}`} aria-pressed={method === "github"} disabled={busy} onClick={() => changeMethod("github")}>Dépôt GitHub</button>
        </div>

        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {success && <div className="alert alert-success" role="status" aria-live="polite">{success}</div>}
        {busy && <div className="upload-progress" role="status" aria-live="polite"><span className="upload-progress-track"><i /></span><span>{method === "github" ? "Import du dépôt et démarrage de l’analyse…" : "Envoi de l’archive au serveur…"}</span></div>}

        <form onSubmit={submit} className="form-stack import-form" style={method === "zip" ? undefined : { display: "none" }}>
          <label htmlFor="project-name">Nom du projet<input id="project-name" name="nom" placeholder="Ex. Portail client" required maxLength={120} disabled={busy} /></label>
          <div className="field-group"><span className="field-label" id="archive-label">Archive ZIP</span><label className={`dropzone${dragging ? " is-dragging" : ""}`} htmlFor="archive" aria-describedby="archive-help" onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={handleDrop}>
            <strong aria-live="polite">{fileName || "Déposez une archive ZIP"}</strong><span>{fileName ? "Fichier sélectionné" : "Glissez votre fichier ici ou parcourez vos dossiers."}</span><small id="archive-help">ZIP uniquement · sources Java et fichier pom.xml</small><input ref={fileInput} id="archive" name="archive" type="file" accept=".zip,application/zip" aria-labelledby="archive-label" required disabled={busy} onChange={(event) => acceptFile(event.target.files?.[0])} />
          </label></div>
          <div className="form-actions"><Link className="button button-quiet" href="/projets">Annuler</Link><button className="button button-primary" disabled={busy} aria-live="polite">{busy ? "Import en cours…" : "Importer le projet"}</button></div>
        </form>

        <form onSubmit={submitGithub} className="form-stack import-form" style={method === "github" ? undefined : { display: "none" }}>
          <label htmlFor="github-url">URL du dépôt GitHub<input id="github-url" name="url" type="url" placeholder="https://github.com/organisation/depot" value={githubUrl} onChange={(event) => setGithubUrl(event.target.value)} onInvalid={() => setError("Saisissez une URL GitHub valide au format https://github.com/propriétaire/dépôt.")} required maxLength={255} disabled={busy} /></label>
          <label htmlFor="github-project-name">Nom du projet <span className="muted">(facultatif)</span><input id="github-project-name" name="nom" placeholder="Par défaut : nom du dépôt" value={githubName} onChange={(event) => setGithubName(event.target.value)} maxLength={120} disabled={busy} /></label>
          <label htmlFor="github-branch">Branche ou tag <span className="muted">(facultatif)</span><input id="github-branch" name="branche" placeholder="Par défaut : branche principale" value={githubBranch} onChange={(event) => setGithubBranch(event.target.value)} maxLength={120} disabled={busy} /></label>
          <div className="form-actions"><Link className="button button-quiet" href="/projets">Annuler</Link><button className="button button-primary" disabled={busy} aria-live="polite">{busy ? "Import en cours…" : "Importer et analyser"}</button></div>
        </form>

      </section>
      <aside className="import-aside"><h2>Avant l’import</h2>{method === "zip" ? <><p>Le service analyse les projets Java structurés avec Maven. Vérifiez que l’archive contient les sources et le fichier de configuration du projet.</p><ul><li>Archive au format ZIP</li><li>Sources Java incluses</li><li>Fichier <code>pom.xml</code> à la racine du projet</li></ul></> : <><p>Le serveur clone le dépôt et lance automatiquement son analyse. Il doit pouvoir accéder au dépôt ; les dépôts privés ne sont pas garantis accessibles.</p><ul><li>URL HTTPS GitHub valide</li><li>Branche ou tag facultatif</li><li>Aucun jeton GitHub à saisir ici</li></ul></>}</aside>
    </div>
  </div>;
}
