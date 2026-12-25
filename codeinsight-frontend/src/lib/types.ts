export type Utilisateur = {
  id: number;
  nom: string;
  email: string;
  role: "DEVELOPPEUR" | "ADMINISTRATEUR" | string;
};

export type Projet = {
  id: number;
  nom: string;
  langage?: string;
  dateCreation?: string;
};

export type Probleme = {
  categorie?: string;
  gravite?: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | string;
  fichier?: string;
  ligne?: number;
  message?: string;
  explicationIA?: string;
};

export type Analyse = {
  id: number;
  dateAnalyse?: string;
  statut: "EN_ATTENTE" | "EN_COURS" | "TERMINEE" | "ECHEC" | string;
  scoreGlobal?: number | null;
  syntheseIA?: string | null;
  projet: Projet;
  problemes: Probleme[];
};

export type ImportGitHubProjectInput = {
  nom?: string;
  url: string;
  branche?: string;
};
