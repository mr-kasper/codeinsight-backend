"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import type { Utilisateur } from "@/lib/types";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    let active = true;
    api.get<Utilisateur>("/auth/me")
      .then(() => { if (active) router.replace("/projets"); })
      .catch(() => { if (active) router.replace("/login"); });
    return () => { active = false; };
  }, [router]);

  return <main className="screen-loader" role="status"><span className="spinner" />Ouverture de CodeInsight…</main>;
}
