"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Utilisateur } from "@/lib/types";

export default function UsersAdminPage() {

  const [users, setUsers] = useState<Utilisateur[]>([]);
  const [currentUser, setCurrentUser] = useState<Utilisateur | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<number | null>(null);
  const [promoting, setPromoting] = useState<number | null>(null);
  const [pendingDeletion, setPendingDeletion] = useState<Utilisateur | null>(null);
  const confirmationDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let active = true;
    Promise.all([api.get<Utilisateur>("/auth/me"), api.get<Utilisateur[]>("/admin/utilisateurs")])
      .then(([me, allUsers]) => {
        if (active) {
          setCurrentUser(me);
          setUsers(allUsers);
        }
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Accès administrateur requis.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const dialog = confirmationDialog.current;
    if (pendingDeletion && dialog && !dialog.open) dialog.showModal();
  }, [pendingDeletion]);

  async function removeUser(user: Utilisateur) {
    setError("");
    setDeleting(user.id);
    try {
      await api.delete(`/admin/utilisateurs/${user.id}`);
      setUsers((items) => items.filter((item) => item.id !== user.id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "La suppression a échoué.");
    } finally {
      setDeleting(null);
    }
  }

  async function promoteUser(user: Utilisateur) {
    setError("");
    setPromoting(user.id);
    try {
      const updated = await api.post<Utilisateur>(`/admin/utilisateurs/${user.id}/promouvoir`);
      setUsers((items) => items.map((item) => item.id === updated.id ? updated : item));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "La promotion a échoué.");
    } finally {
      setPromoting(null);
    }
  }

  function confirmDeletion() {
    const user = pendingDeletion;
    if (!user) return;
    confirmationDialog.current?.close();
    setPendingDeletion(null);
    void removeUser(user);
  }

  return (
    <div className="content-wrap admin-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">ADMINISTRATION</span>
          <h1>Comptes utilisateurs</h1>
          <p>Gérez les rôles et les accès de la plateforme.</p>
        </div>

        <span className="count-pill">
          {users.length} compte{users.length === 1 ? "" : "s"}
        </span>
      </header>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>)}

      {loading ? (
        <div className="loading-card" role="status">
          <span className="spinner" />
          Chargement des utilisateurs…
        </div>
      ) : currentUser?.role !== "ADMINISTRATEUR" ? (
        <section className="empty-state">
          <h2>Accès réservé</h2>
          <p>
            Cette section est accessible aux administrateurs uniquement
          </p>
        </section>
      ) : (
        <section className="data-section" aria-labelledby="users-title">
          <div className="section-heading">
            <div>
              <h2 id="users-title">Utilisateurs</h2>
              <p>
                Les actions de rôle et de suppression sont enregistrées
                immédiatement
              </p>
            </div>
          </div>

          <div className="table-scroll">
            <table className="data-table">
              <caption className="sr-only">
                Comptes de la plateforme
              </caption>

              <thead>
                <tr>
                  <th scope="col">Utilisateur</th>
                  <th scope="col">Adresse e-mail</th>
                  <th scope="col">Rôle</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>

              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.nom}</strong>

                      {user.id === currentUser.id && (
                        <span className="current-user-note">
                          Vous
                        </span>
                      )}
                    </td>

                    <td>{user.email}</td>

                    <td>
                      <span
                        className={
                          user.role === "ADMINISTRATEUR"
                            ? "role-pill role-admin"
                            : "role-pill"
                        }
                      >
                        {user.role === "ADMINISTRATEUR"
                          ? "Administrateur"
                          : "Développeur"}
                      </span>
                    </td>

                    <td>
                      <div className="admin-actions">
                        {user.role !== "ADMINISTRATEUR" && (
                          <button
                            className="button button-secondary button-small"
                            disabled={promoting === user.id}
                            onClick={() => promoteUser(user)}
                          >
                            {promoting === user.id
                              ? "Mise à jour…"
                              : "Promouvoir"}
                          </button>
                        )}

                        <button
                          className="button button-danger button-small"
                          disabled={
                            user.id === currentUser.id ||
                            deleting === user.id
                          }
                          onClick={() => setPendingDeletion(user)}
                        >
                          {deleting === user.id
                            ? "Suppression…"
                            : user.id === currentUser.id
                              ? "Compte courant"
                              : "Supprimer"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <dialog
        ref={confirmationDialog}
        className="confirm-dialog"
        aria-labelledby="confirm-delete-title"
        onClose={() => setPendingDeletion(null)}>
          
        <div className="confirm-dialog-content">
          <span className="eyebrow">CONFIRMATION REQUISE</span>

          <h2 id="confirm-delete-title">
            Supprimer ce compte ?
          </h2>

          <p>
            Le compte de <strong>{pendingDeletion?.nom}</strong> sera
            supprimé. Cette action est définitive.
          </p>

          <div className="form-actions">
            <button
              className="button button-quiet"
              onClick={() => confirmationDialog.current?.close()}
            >
              Annuler
            </button>

            <button
              className="button button-danger"
              onClick={confirmDeletion}
            >
              Supprimer le compte
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
