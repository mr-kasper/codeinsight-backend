export function getSafeReturnPath(search: string, origin: string) {
  const candidate = new URLSearchParams(search).get("returnTo");
  if (
    !candidate ||
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.includes("\\")
  ) {
    return "/projets";
  }

  const destination = new URL(candidate, origin);
  if (
    destination.origin !== origin ||
    destination.pathname === "/login" ||
    destination.pathname === "/register"
  ) {
    return "/projets";
  }

  return `${destination.pathname}${destination.search}${destination.hash}`;
}
