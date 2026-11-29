"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { AuthShell, Field, FormError, SubmitButton } from "@/components/auth/AuthShell";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { useLang, useT } from "@/components/i18n/Prefs";
import { setMyMarketingConsent } from "@/app/actions/marketing";
import { authClient, authErrorMessage, nextPath } from "@/lib/auth-client";

export default function SignUpPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const booking = useBookingIntent();
  const lang = useLang();
  const t = useT();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password"));

    if (password !== form.get("confirm")) {
      setError(t("Les mots de passe ne correspondent pas.", "Passwords don't match."));
      return;
    }

    setPending(true);
    setError(null);
    const { error } = await authClient.signUp.email({
      name: String(form.get("name")).trim(),
      email: String(form.get("email")).trim(),
      password,
      callbackURL: nextPath("/compte"),
    });
    setPending(false);

    if (error) return setError(authErrorMessage(error, lang));
    // Accord pour les emails de nouveautés et de promos (case décochée par défaut).
    if (form.get("marketing") === "on") await setMyMarketingConsent(true);
    router.push(nextPath("/compte"));
    router.refresh();
  }

  return (
    <AuthShell
      title={booking ? "Crée ton compte pour réserver" : t("Créer un compte", "Create an account")}
      subtitle={booking ? "30 secondes, puis tu choisis ton créneau." : t("Réserve tes sessions et retrouve tes achats.", "Book your sessions and find your purchases.")}
      footer={
        <>
          {t("Déjà un compte ?", "Already have an account?")}{" "}
          <Link
            href="/connexion"
            onClick={(e) => {
              e.preventDefault();
              router.push(`/connexion${window.location.search}`);
            }}
            className="font-medium text-foreground underline-offset-4 hover:underline hover:text-white">
            {t("Se connecter", "Sign in")}
          </Link>
        </>
      }
    >
      <GoogleButton label={t("S'inscrire avec Google", "Sign up with Google")} />
      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <Field label={t("Nom d'artiste ou nom", "Artist name or name")} name="name" required autoComplete="name" placeholder="Sevy" />
        <Field label="Email" name="email" type="email" required autoComplete="email" placeholder={t("toi@exemple.com", "you@example.com")} />
        <Field label={t("Mot de passe", "Password")} name="password" type="password" required minLength={8} autoComplete="new-password" placeholder={t("8 caractères minimum", "At least 8 characters")} />
        <Field label={t("Confirmer le mot de passe", "Confirm password")} name="confirm" type="password" required minLength={8} autoComplete="new-password" />
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-foreground/85">
          <input type="checkbox" name="marketing" className="mt-0.5 h-4 w-4 shrink-0 accent-white" />
          <span>
            {t(
              "Je veux recevoir les nouveautés et les promos Swell par email (désinscription en un clic).",
              "Send me Swell news and deals by email (one-click unsubscribe).",
            )}
          </span>
        </label>
        <FormError message={error} />
        <SubmitButton pending={pending}>{t("Créer mon compte", "Create my account")}</SubmitButton>
        <p className="text-center text-xs leading-relaxed text-muted">
          {t("En créant un compte, tu acceptes les", "By creating an account, you accept the")}{" "}
          <Link href="/cgv" className="underline underline-offset-2 hover:text-foreground">
            {t("CGV", "terms of sale")}
          </Link>{" "}
          {t("et la", "and the")}{" "}
          <Link href="/confidentialite" className="underline underline-offset-2 hover:text-foreground">
            {t("politique de confidentialité", "privacy policy")}
          </Link>
          .
        </p>
      </form>
    </AuthShell>
  );
}

const noopSubscribe = () => () => {};

/** Vrai quand le visiteur arrive ici en voulant réserver (?next=/reserver...). */
function useBookingIntent() {
  return useSyncExternalStore(
    noopSubscribe,
    () => new URLSearchParams(window.location.search).get("next")?.startsWith("/reserver") ?? false,
    () => false,
  );
}
