"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthShell, Field, FormError, SubmitButton } from "@/components/auth/AuthShell";
import { useLang, useT } from "@/components/i18n/Prefs";
import { authClient, authErrorMessage } from "@/lib/auth-client";

export default function ForgotPasswordPage() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const lang = useLang();
  const t = useT();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email")).trim();
    setPending(true);
    setError(null);
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reinitialiser" });
    setPending(false);
    if (error) return setError(authErrorMessage(error, lang));
    setSentTo(email);
  }

  return (
    <AuthShell
      title={t("Mot de passe oublié", "Forgot password")}
      subtitle={t("On t'envoie un lien pour en choisir un nouveau.", "We'll send you a link to choose a new one.")}
      footer={
        <Link href="/connexion" className="font-medium text-foreground underline-offset-4 hover:underline">
          {t("Retour à la connexion", "Back to sign in")}
        </Link>
      }
    >
      {sentTo ? (
        <p className="rounded-lg border border-white/15 bg-white/[0.04] px-3 py-3 text-sm leading-relaxed">
          {t("Si un compte existe pour ", "If an account exists for ")}
          <strong>{sentTo}</strong>
          {t(
            ", un email vient de partir avec un lien valable 1 heure. Pense à regarder tes spams.",
            ", we've just sent an email with a link valid for 1 hour. Check your spam folder too.",
          )}
        </p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Email" name="email" type="email" required autoComplete="email" placeholder={t("toi@exemple.com", "you@example.com")} />
          <FormError message={error} />
          <SubmitButton pending={pending}>{t("Envoyer le lien", "Send the link")}</SubmitButton>
        </form>
      )}
    </AuthShell>
  );
}
