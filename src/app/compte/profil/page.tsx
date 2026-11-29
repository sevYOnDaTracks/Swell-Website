import Link from "next/link";
import { Suspense } from "react";
import { and, eq } from "drizzle-orm";
import { Card, DashboardShell, DashboardSkeleton } from "@/components/dashboard/DashboardShell";
import { PasswordForm } from "@/components/profile/PasswordForm";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { receivesMarketing } from "@/lib/marketing";
import { db } from "@/db";
import { account, user as userTable } from "@/db/schema";
import { makeT } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n-server";
import { requireUser } from "@/lib/session";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Mon profil — Swell", "My profile — Swell") };
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  const me = await requireUser();
  const [[profile], credential] = await Promise.all([
    db
      .select({
        name: userTable.name,
        email: userTable.email,
        image: userTable.image,
        phone: userTable.phone,
        birthDate: userTable.birthDate,
        marketingConsentAt: userTable.marketingConsentAt,
        marketingOptOutAt: userTable.marketingOptOutAt,
      })
      .from(userTable)
      .where(eq(userTable.id, me.id)),
    db
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.userId, me.id), eq(account.providerId, "credential"))),
  ]);

  const marketing = await receivesMarketing(me.id);
  const lang = await getLang();
  const t = makeT(lang);
  const dateFormat = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { dateStyle: "long" });
  return (
    <DashboardShell user={me} title={t("Mon profil", "My profile")} subtitle={t("Tes informations et la sécurité de ton compte.", "Your details and your account security.")}>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title={t("Informations personnelles", "Personal details")}>
            <ProfileForm profile={{ ...profile, marketing }} />
          </Card>

          <Card title={t("Mot de passe", "Password")}>
            {credential.length > 0 ? (
              <PasswordForm />
            ) : (
              <p className="text-sm text-muted">
                {t("Tu te connectes avec Google, sans mot de passe Swell. Pour en créer un, utilise", "You sign in with Google, without a Swell password. To create one, use")}{" "}
                <Link href="/mot-de-passe-oublie" className="text-foreground underline underline-offset-4">
                  {t("Mot de passe oublié", "Forgot password")}
                </Link>{" "}
                {t("avec ton adresse email.", "with your email address.")}
              </p>
            )}
          </Card>
        </div>

        <Card title={t("Mon compte", "My account")}>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-muted">{t("Type de compte", "Account type")}</dt>
              <dd className="mt-0.5 font-medium">{me.role === "admin" ? t("Administrateur", "Admin") : t("Client", "Customer")}</dd>
            </div>
            <div>
              <dt className="text-muted">{t("Membre depuis le", "Member since")}</dt>
              <dd className="mt-0.5 font-medium">{dateFormat.format(me.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-muted">{t("Connexion", "Sign-in")}</dt>
              <dd className="mt-0.5 font-medium">{credential.length > 0 ? t("Email et mot de passe", "Email and password") : "Google"}</dd>
            </div>
          </dl>
          <p className="mt-6 text-xs text-muted">
            {t("Pour changer d'adresse email ou supprimer ton compte, écris-moi depuis la page", "To change your email address or delete your account, write to me from the")}{" "}
            <Link href="/confidentialite" className="underline underline-offset-4 hover:text-foreground">
              {t("confidentialité", "privacy page")}
            </Link>
            .
          </p>
        </Card>
      </div>
    </DashboardShell>
  );
}
