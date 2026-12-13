import "server-only";
import { betterAuth } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { and, eq, isNull } from "drizzle-orm";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendEmail } from "./email";
import { isLang, LANG_COOKIE, makeT, type Lang } from "./i18n";
import { MIX_URL, SHOP_URL } from "./sites";

/**
 * Nouveau mot de passe (changé ou réinitialisé) : les ordinateurs connectés à Swell Audio Desktop sont
 * déconnectés aussi, comme les autres sessions du site. Leur jeton ne sert plus.
 */
async function revokeDesktopTokens(userId: string) {
  await db
    .update(schema.desktopToken)
    .set({ revokedAt: new Date() })
    .where(and(eq(schema.desktopToken.userId, userId), isNull(schema.desktopToken.revokedAt)));
}

// Les emails listés dans ADMIN_EMAILS reçoivent le rôle admin à l'inscription.
const adminEmails = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const google =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET }
    : undefined;

/** Langue des emails de compte : cookie de la requête, sinon langue gardée sur le compte, sinon français. */
function emailLang(user: object, request?: Request): Lang {
  const cookie = request?.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((c) => c.startsWith(`${LANG_COOKIE}=`))
    ?.slice(LANG_COOKIE.length + 1);
  if (isLang(cookie)) return cookie;
  // La colonne lang n'est pas déclarée à Better Auth, mais l'adaptateur Drizzle renvoie la ligne entière.
  const saved = (user as { lang?: unknown }).lang;
  return isLang(saved) ? saved : "fr";
}

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "sqlite", schema }),
  // Le site répond aussi sur www et sur mix. (services) : sans ça, la connexion y est refusée (INVALID_ORIGIN).
  trustedOrigins: [...new Set(["https://swell-audio.fr", "https://www.swell-audio.fr", "https://mix.swell-audio.fr", SHOP_URL, MIX_URL])],
  // En production, le cookie de session vaut pour swell-audio.fr et mix.swell-audio.fr : un seul compte, connecté des deux côtés.
  advanced: process.env.BETTER_AUTH_URL?.startsWith("https://swell-audio.fr")
    ? { crossSubDomainCookies: { enabled: true, domain: "swell-audio.fr" } }
    : undefined,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    onPasswordReset: async ({ user }) => revokeDesktopTokens(user.id),
    sendResetPassword: async ({ user, url }, request) => {
      const t = makeT(emailLang(user, request));
      await sendEmail({
        to: user.email,
        subject: t("Réinitialise ton mot de passe Swell", "Reset your Swell password"),
        title: t("Nouveau mot de passe", "New password"),
        paragraphs: [
          t(`Salut ${user.name.split(" ")[0]},`, `Hi ${user.name.split(" ")[0]},`),
          t(
            "Tu as demandé à changer ton mot de passe. Clique sur le bouton ci-dessous pour en choisir un nouveau. Le lien est valable 1 heure.",
            "You asked to change your password. Click the button below to choose a new one. The link is valid for 1 hour.",
          ),
          t(
            "Si tu n'es pas à l'origine de cette demande, ignore simplement cet email.",
            "If you didn't ask for this, just ignore this email.",
          ),
        ],
        cta: { label: t("Choisir un nouveau mot de passe", "Choose a new password"), href: url },
      });
    },
  },
  // Les comptes Google arrivent déjà confirmés par Google. La connexion reste possible avant
  // confirmation : ce sont les actions (commander, télécharger, réserver) qui l'exigent.
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url }, request) => {
      const t = makeT(emailLang(user, request));
      await sendEmail({
        to: user.email,
        subject: t("Confirme ton adresse email Swell", "Confirm your Swell email address"),
        title: t("Confirme ton adresse email", "Confirm your email address"),
        paragraphs: [
          t(`Salut ${user.name.split(" ")[0]},`, `Hi ${user.name.split(" ")[0]},`),
          t(
            "Clique sur le bouton ci-dessous pour confirmer ton adresse. Tu pourras ensuite commander, télécharger et réserver. Le lien est valable 24 heures.",
            "Click the button below to confirm your address. You'll then be able to order, download and book. The link is valid for 24 hours.",
          ),
          t(
            "Si tu n'as pas créé de compte Swell, ignore simplement cet email.",
            "If you didn't create a Swell account, just ignore this email.",
          ),
        ],
        cta: { label: t("Confirmer mon adresse", "Confirm my address"), href: url },
      });
    },
  },
  // Google n'est activé que si les identifiants sont présents dans .env.local.
  socialProviders: google ? { google } : {},
  account: {
    // Un client inscrit par email peut ensuite se connecter avec Google (même adresse).
    accountLinking: { enabled: true, trustedProviders: ["google"] },
  },
  plugins: [admin()],
  hooks: {
    // Mot de passe changé depuis le profil (« déconnecter les autres appareils ») : l'app aussi.
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/change-password" || ctx.context.returned instanceof Error) return;
      const userId = ctx.context.newSession?.user.id ?? ctx.context.session?.user.id;
      if (userId) await revokeDesktopTokens(userId);
    }),
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => ({
          data: {
            ...user,
            role: adminEmails.includes(user.email.toLowerCase()) ? "admin" : "user",
          },
        }),
      },
    },
  },
});
