import { createAuthClient } from "better-auth/react";
import { adminClient } from "better-auth/client/plugins";
import type { Lang } from "./i18n";

export const authClient = createAuthClient({
  plugins: [adminClient()],
});

const ERRORS: Record<string, [fr: string, en: string]> = {
  INVALID_EMAIL_OR_PASSWORD: ["Email ou mot de passe incorrect.", "Wrong email or password."],
  USER_ALREADY_EXISTS: ["Un compte existe déjà avec cet email.", "An account already exists with this email."],
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: ["Un compte existe déjà avec cet email.", "An account already exists with this email."],
  PASSWORD_TOO_SHORT: ["Le mot de passe doit faire au moins 8 caractères.", "Your password must be at least 8 characters."],
  INVALID_EMAIL: ["Adresse email invalide.", "Invalid email address."],
  BANNED_USER: ["Ce compte a été suspendu.", "This account has been suspended."],
};

/** Page à ouvrir après connexion (?next=...), limitée aux chemins internes. */
export function nextPath(fallback: string) {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}

export function authErrorMessage(error: { code?: string; message?: string } | null, lang: Lang = "fr") {
  if (!error) return null;
  const pair = (error.code && ERRORS[error.code]) || ["Une erreur est survenue, réessaie.", "Something went wrong, try again."];
  return lang === "en" ? pair[1] : pair[0];
}
