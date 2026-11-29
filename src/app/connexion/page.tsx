"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { AuthShell, Field, FormError, SubmitButton } from "@/components/auth/AuthShell";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { useLang, useT } from "@/components/i18n/Prefs";
import { authClient, authErrorMessage, nextPath } from "@/lib/auth-client";

export default function SignInPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const lang = useLang();
  const t = useT();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);

    setPending(true);
    setError(null);
    const { data, error } = await authClient.signIn.email({
      email: String(form.get("email")).trim(),
      password: String(form.get("password")),
    });
    setPending(false);

    if (error) return setError(authErrorMessage(error, lang));
    const role = (data?.user as { role?: string } | undefined)?.role;
    router.push(nextPath(role === "admin" ? "/admin" : "/compte"));
    router.refresh();
  }

  return (
    <AuthShell
      title={t("Connexion", "Sign in")}
      subtitle={t("Content de te revoir.", "Good to see you again.")}
      footer={
        <>
          {t("Pas encore de compte ?", "No account yet?")}{" "}
          <Link
            href="/inscription"
            onClick={(e) => {
              e.preventDefault();
              router.push(`/inscription${window.location.search}`);
            }} className="font-medium text-foreground underline-offset-4 hover:underline hover:text-white">
            {t("Créer un compte", "Create an account")}
          </Link>
        </>
      }
    >
      <GoogleButton label={t("Continuer avec Google", "Continue with Google")} />
      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <Field label="Email" name="email" type="email" required autoComplete="email" placeholder={t("toi@exemple.com", "you@example.com")} />
        <Field label={t("Mot de passe", "Password")} name="password" type="password" required autoComplete="current-password" />
        <p className="-mt-2 text-right text-xs">
          <Link href="/mot-de-passe-oublie" className="text-muted underline-offset-4 hover:text-foreground hover:underline">
            {t("Mot de passe oublié ?", "Forgot your password?")}
          </Link>
        </p>
        <ResetNotice />
        <FormError message={error} />
        <SubmitButton pending={pending}>{t("Se connecter", "Sign in")}</SubmitButton>
      </form>
    </AuthShell>
  );
}

const noopSubscribe = () => () => {};

/** Message affiché après un changement de mot de passe réussi (?reinitialise=1). */
function ResetNotice() {
  const t = useT();
  const done = useSyncExternalStore(
    noopSubscribe,
    () => new URLSearchParams(window.location.search).has("reinitialise"),
    () => false,
  );
  if (!done) return null;
  return (
    <p className="rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-sm">
      {t("Mot de passe modifié. Connecte-toi avec ton nouveau mot de passe.", "Password changed. Sign in with your new password.")}
    </p>
  );
}
