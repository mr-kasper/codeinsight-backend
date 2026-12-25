"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { getSafeReturnPath } from "@/lib/auth-navigation";
import type { Utilisateur } from "@/lib/types";

export function AuthCard({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const data = new FormData(event.currentTarget);
    const payload = Object.fromEntries(data.entries());
    try {
      await api.post<Utilisateur>(isRegister ? "/auth/register" : "/auth/login", payload);
      router.replace(getSafeReturnPath(window.location.search, window.location.origin));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page">
    <header className="auth-header">
      <Link className="brand" href="/"><span>CodeInsight<span className="brand-ai">AI</span></span></Link>
      <span className="auth-header-context">OUTIL D’ANALYSE JAVA</span>
    </header>
    <div className="auth-layout">
      <section className="auth-context" aria-labelledby="auth-context-title">
        <span className="eyebrow">REVUE DE QUALITÉ LOGICIELLE</span>
        <h1 id="auth-context-title">Des constats techniques, avec leur contexte.</h1>
        <p>CodeInsight réunit l’analyse statique, les détails des problèmes et une synthèse lisible pour guider les corrections.</p>
        <dl className="auth-capabilities">
          <div><dt>01</dt><dd><strong>Analyse statique</strong><span>Résultats issus du code importé</span></dd></div>
          <div><dt>02</dt><dd><strong>Contexte exploitable</strong><span>Catégorie, gravité et emplacement</span></dd></div>
          <div><dt>03</dt><dd><strong>Rapport partageable</strong><span>Consultation et export des résultats</span></dd></div>
        </dl>
      </section>
      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="auth-form-wrap">
          <span className="eyebrow">{isRegister ? "CRÉER UN ACCÈS" : "ESPACE DE TRAVAIL"}</span>
          <h2 id="auth-title">{isRegister ? "Créer votre compte" : "Connexion"}</h2>
          <p className="auth-subtitle">{isRegister ? "Vos projets seront associés à ce compte." : "Connectez-vous pour retrouver vos projets et rapports."}</p>
          <form className="form-stack" onSubmit={submit}>
            {isRegister && <label htmlFor="auth-name">Nom complet<input id="auth-name" name="nom" placeholder="Ex. Alex Martin" autoComplete="name" required /></label>}
            <label htmlFor="auth-email">Adresse e-mail<input id="auth-email" name="email" type="email" placeholder="vous@entreprise.com" autoComplete="email" required /></label>
            <label htmlFor="auth-password">Mot de passe<input id="auth-password" name="motDePasse" type="password" placeholder={isRegister ? "8 caractères minimum" : "Votre mot de passe"} minLength={isRegister ? 8 : undefined} maxLength={isRegister ? 72 : undefined} autoComplete={isRegister ? "new-password" : "current-password"} required /></label>
            {isRegister && <label htmlFor="auth-confirmation">Confirmer le mot de passe<input id="auth-confirmation" name="confirmation" type="password" placeholder="Saisissez à nouveau le mot de passe" minLength={8} maxLength={72} autoComplete="new-password" required /></label>}
            {error && <div className="alert alert-error" role="alert">{error}</div>}
            <button className="button button-primary auth-submit" disabled={busy} aria-live="polite">{busy ? "Veuillez patienter…" : isRegister ? "Créer mon compte" : "Se connecter"}</button>
          </form>
          <p className="auth-switch">{isRegister ? "Déjà un compte ?" : "Pas encore de compte ?"} <Link href={isRegister ? "/login" : "/register"}>{isRegister ? "Se connecter" : "Créer un compte"}</Link></p>
          <p className="auth-note">Chaque compte accède uniquement à ses propres projets.</p>
        </div>
      </section>
    </div>
    <footer className="auth-footer"><span>CodeInsight AI</span><span>Analyse de projets Java · Accès par compte</span></footer>
  </main>;
}
