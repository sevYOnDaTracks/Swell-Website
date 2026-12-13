"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useT } from "@/components/i18n/Prefs";
import { authClient } from "@/lib/auth-client";
import { input } from "./ProfileForm";

const ERRORS: Record<string, [fr: string, en: string]> = {
  INVALID_PASSWORD: ["Mot de passe actuel incorrect.", "Current password is wrong."],
  PASSWORD_TOO_SHORT: ["Le nouveau mot de passe doit faire au moins 8 caractères.", "Your new password must be at least 8 characters."],
};

export function PasswordForm() {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const t = useT();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const newPassword = String(data.get("newPassword"));
    if (newPassword !== data.get("confirm")) return setMessage({ ok: false, text: t("Les deux mots de passe ne correspondent pas.", "The two passwords don't match.") });

    setMessage(null);
    start(async () => {
      const { error } = await authClient.changePassword({
        currentPassword: String(data.get("currentPassword")),
        newPassword,
        revokeOtherSessions: true,
      });
      if (error) return setMessage({ ok: false, text: error.code && ERRORS[error.code] ? t(...ERRORS[error.code]) : t("Une erreur est survenue, réessaie.", "Something went wrong, try again.") });
      form.reset();
      setMessage({ ok: true, text: t("Mot de passe modifié. Tes autres appareils, et Swell Audio Desktop, ont été déconnectés.", "Password changed. Your other devices, and Swell Audio Desktop, have been signed out.") });
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block">
        <span className="text-sm font-medium">{t("Mot de passe actuel", "Current password")}</span>
        <input name="currentPassword" type="password" required autoComplete="current-password" className={input} />
      </label>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium">{t("Nouveau mot de passe", "New password")}</span>
          <input name="newPassword" type="password" required minLength={8} autoComplete="new-password" className={input} />
        </label>
        <label className="block">
          <span className="text-sm font-medium">{t("Confirmation", "Confirm")}</span>
          <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={input} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-medium transition-colors hover:bg-white/10 disabled:opacity-50"
        >
          {pending && <Loader2 size={16} className="animate-spin" />}
          {t("Changer le mot de passe", "Change password")}
        </button>
        {message && (
          <p role="status" className={`flex items-center gap-1.5 text-sm ${message.ok ? "text-foreground" : "text-red-300"}`}>
            {message.ok && <CheckCircle2 size={16} />}
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
