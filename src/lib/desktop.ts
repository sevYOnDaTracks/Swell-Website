import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { desktopToken, product, user } from "@/db/schema";
import { isBuyerGiftPeriod } from "./buyer-gift";
import { getMyLicenses } from "./licenses";
import { getMassSale } from "./mass-sale";
import { formatOrderAmount } from "./money";
import { getMobileMoney, getPaymentOptions, getPaypalEmail, getPendingOrders, getPurchases, getTransferDetails, getWero } from "./orders";
import { isMobileMethod, methodHint, methodLabel, type PayMethod } from "./payments";
import { formatPrice, mediaUrl, productPath, withSalePrice } from "./shop-format";
import { SHOP_URL } from "./sites";
import { formulaIncludes } from "./subscription-plans";
import { getSubscription, hasAccess } from "./subscriptions";

// Swell Audio Desktop : l'app se connecte une fois depuis le navigateur (/desktop/autoriser),
// reçoit un jeton, puis l'envoie en « Authorization: Bearer » à /api/desktop/*.

const TOKEN_PREFIX = "swd_";
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Crée un jeton pour cet ordinateur. Le jeton en clair n'est donné qu'une fois, à l'app. */
/** Types de produits que l'app gère : les plugins, et les sons qu'elle télécharge dans le dossier choisi. */
export const DESKTOP_TYPE_LIST = ["vst", "drumkit", "samplepack", "preset"] as const;
export const DESKTOP_TYPES: ReadonlySet<string> = new Set(DESKTOP_TYPE_LIST);

export async function createDesktopToken(userId: string, deviceName: string) {
  const token = TOKEN_PREFIX + randomBytes(32).toString("base64url");
  await db.insert(desktopToken).values({
    userId,
    tokenHash: hashToken(token),
    deviceName: deviceName.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 80),
  });
  return token;
}

function bearer(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return token.startsWith(TOKEN_PREFIX) && token.length < 200 ? token : null;
}

/** Client du jeton envoyé par l'app, ou null (absent, révoqué, compte banni). */
export async function desktopUser(request: Request) {
  const token = bearer(request);
  if (!token) return null;
  const [row] = await db
    .select({ tokenId: desktopToken.id, lastUsedAt: desktopToken.lastUsedAt, user })
    .from(desktopToken)
    .innerJoin(user, eq(desktopToken.userId, user.id))
    .where(and(eq(desktopToken.tokenHash, hashToken(token)), isNull(desktopToken.revokedAt)));
  if (!row) return null;
  const u = row.user;
  if (u.banned && (!u.banExpires || u.banExpires.getTime() > Date.now())) return null;
  // Dernière utilisation, au plus une écriture toutes les 10 minutes.
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 10 * 60_000) {
    await db.update(desktopToken).set({ lastUsedAt: new Date() }).where(eq(desktopToken.id, row.tokenId));
  }
  return { id: u.id, name: u.name, email: u.email, role: u.role ?? "user", emailVerified: u.emailVerified, tokenId: row.tokenId };
}

/** Déconnexion depuis l'app : le jeton ne sert plus. */
export async function revokeDesktopToken(tokenId: string) {
  await db.update(desktopToken).set({ revokedAt: new Date() }).where(eq(desktopToken.id, tokenId));
}

// Installateurs nommés « Swell-Chain-0.2.0-Mac.zip » (Installateurs/build_all.sh) : tant que la version
// et le nom du bundle ne sont pas remplis dans l'admin, on les lit dans ce nom.
const INSTALLER_NAME = /^(.+?)-(\d+(?:\.\d+){1,3})-(?:Mac|Windows|Win)\.(?:zip|pkg|exe)$/i;
const fromInstaller = (names: (string | null)[]) =>
  names.map((n) => (n ? INSTALLER_NAME.exec(n) : null)).find((m) => m) ?? null;

/**
 * Version d'un installateur : celle de son nom de fichier s'il en porte une (le Mac et Windows peuvent
 * avoir chacun la leur), sinon la version du produit, sinon celle d'un des installateurs.
 */
export function installerVersion(
  p: { version: string | null; installerMacName: string | null; installerWinName: string | null },
  os: "mac" | "win",
) {
  const own = INSTALLER_NAME.exec((os === "mac" ? p.installerMacName : p.installerWinName) ?? "")?.[2];
  return own ?? p.version ?? fromInstaller([p.installerMacName, p.installerWinName])?.[2] ?? null;
}

export type DesktopAccess = "owned" | "subscription" | "trial" | null;

/**
 * Tous les VST publiés, avec, si un client est connecté, son droit sur chacun :
 * acheté (ou offert), compris dans son abonnement en cours, ou en essai.
 */
export async function getDesktopLibrary(account: { id: string; role: string } | null) {
  const now = Date.now();
  const [plugins, mass] = await Promise.all([
    // Plugins, et les sons livrés en fichier (drum kits, sample packs, presets) : rangés à part par la route.
    db.select().from(product).where(and(inArray(product.type, [...DESKTOP_TYPE_LIST]), eq(product.published, true))),
    getMassSale(),
  ]);

  const owned = new Set<string>();
  const licenseKeys = new Map<string, string>();
  const trials = new Map<string, Date>();
  const subscription = new Map<string, Date>();
  if (account) {
    const [purchases, licenses, sub] = await Promise.all([getPurchases(account.id), getMyLicenses(account.id), getSubscription(account.id)]);
    for (const p of purchases) if (p.productId) owned.add(p.productId);
    for (const l of licenses) {
      if (!l.productId || l.revokedAt) continue;
      licenseKeys.set(l.productId, l.key);
      if (l.trialEndsAt && !l.viaSubscription && l.trialEndsAt.getTime() > now) trials.set(l.productId, l.trialEndsAt);
    }
    for (const f of sub.formulas) {
      if (!f.formula || !hasAccess(f.state)) continue;
      for (const p of plugins) {
        if (p.type !== "vst" || !formulaIncludes(f.formula, p.id)) continue;
        const prev = subscription.get(p.id);
        if (!prev || prev < f.accessEndsAt) subscription.set(p.id, f.accessEndsAt);
      }
    }
  }

  return plugins
    .sort((a, b) => Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name, "fr"))
    .map((p) => {
      const access: DesktopAccess =
        account && (account.role === "admin" || owned.has(p.id))
          ? "owned"
          : subscription.has(p.id)
            ? "subscription"
            : trials.has(p.id)
              ? "trial"
              : null;
      const parsed = fromInstaller([p.installerMacName, p.installerWinName]);
      // Prix affiché sur le site (prix barré du produit ou promo générale), celui que la commande retiendra.
      const priced = withSalePrice(p, now, mass);
      return {
        id: p.id,
        slug: p.slug,
        type: p.type,
        name: p.name,
        shortDescription: p.shortDescription,
        // Fiche produit de l'app : texte long, visuels, vidéo, mode d'emploi.
        description: p.description,
        galleryUrls: p.galleryFiles.map((f) => SHOP_URL + mediaUrl(f)),
        videoUrl: p.videoUrl ?? (p.videoFile ? SHOP_URL + mediaUrl(p.videoFile) : null),
        manualUrl: p.manualFile ? `${SHOP_URL}/api/products/${p.id}/manual` : null,
        downloadSize: p.downloadSize,
        shortDescriptionEn: p.shortDescriptionEn,
        coverUrl: p.coverFile ? SHOP_URL + mediaUrl(p.coverFile) : null,
        productUrl: SHOP_URL + productPath(p),
        version: p.version ?? parsed?.[2] ?? null,
        // Ce que change la version en ligne (une ligne par nouveauté) et sa date.
        versionNotes: p.versionNotes,
        versionDate: (p.versionDate ?? (p.version ? p.updatedAt : null))?.toISOString() ?? null,
        // Sans nom renseigné : celui de l'installateur, tirets compris (l'app compare sans ponctuation).
        bundleName: p.bundleName ?? parsed?.[1] ?? null,
        platforms: p.platforms,
        formats: p.formats,
        priceCents: p.priceCents,
        salePriceCents: priced.compareAtCents ? priced.priceCents : null,
        // Commandable depuis l'app : le fichier livré existe (même règle que le panier).
        buyable: !!p.downloadFile,
        trialDays: p.trialDays,
        installers: {
          // Chaque système a sa version : l'app compare la sienne (pas de mise à jour sans fin si Windows a du retard).
          mac: p.installerMacFile ? { size: p.installerMacSize, name: p.installerMacName, version: installerVersion(p, "mac") } : null,
          win: p.installerWinFile ? { size: p.installerWinSize, name: p.installerWinName, version: installerVersion(p, "win") } : null,
        },
        access,
        accessEndsAt: (access === "subscription" ? subscription.get(p.id) : access === "trial" ? trials.get(p.id) : null)?.toISOString() ?? null,
        licenseKey: access ? (licenseKeys.get(p.id) ?? null) : null,
        // Banque de sons à télécharger à part (Kora, Natural Synthetiser...) : comme sur le site, pour ceux qui y ont droit.
        extraUrl: access ? p.extraUrl : null,
        extraLabel: access && p.extraUrl ? p.extraLabel : null,
      };
    });
}

// --- Achat depuis l'app ------------------------------------------------------

/** Moyens de paiement ouverts et commandes en attente du client, avec ce qu'il faut pour payer. */
export async function getDesktopCheckout(userId: string) {
  const options = getPaymentOptions();
  const methods = (Object.keys(options) as PayMethod[])
    .filter((m) => options[m])
    .map((id) => ({ id, label: methodLabel(id, "fr"), hint: methodHint(id, "fr") }));

  const paypal = getPaypalEmail();
  const wero = getWero();
  const transfer = getTransferDetails();
  const mobile = getMobileMoney();
  const orders = (await getPendingOrders(userId)).map((o) => {
    // Qui payer : mêmes coordonnées que les instructions du site (PaymentInstructions).
    const payTo =
      o.method === "paypal" && paypal
        ? { label: "Adresse PayPal", value: paypal, name: null, link: "https://www.paypal.com/myaccount/transfer/homepage/pay" }
        : o.method === "wero" && wero
          ? { label: "Wero", value: wero.id, name: wero.name, link: null }
          : o.method === "transfer" && transfer
            ? { label: "IBAN", value: transfer.iban, name: transfer.holder, link: null }
            : isMobileMethod(o.method) && mobile[o.method]
              ? { label: methodLabel(o.method, "fr"), value: mobile[o.method]!, name: mobile.name, link: null }
              : null;
    return {
      id: o.id,
      reference: o.reference,
      method: o.method,
      methodLabel: methodLabel(o.method, "fr"),
      amount: formatOrderAmount(o, "fr"),
      euroAmount: o.currency === "XOF" ? formatPrice(o.totalCents) : null,
      items: o.items.map((i) => ({ productId: i.productId, name: i.name })),
      createdAt: o.createdAt.toISOString(),
      needsProof: isMobileMethod(o.method),
      proofSentAt: o.proofSentAt?.toISOString() ?? null,
      payTo,
    };
  });
  return { methods, orders };
}

// --- Licences et abonnement ------------------------------------------------------

/**
 * Les clés du client (achat, abonnement, essai) avec leurs ordinateurs, et ses formules d'abonnement :
 * ce que montre « Mes plugins » sur le site, pour la page Licences de l'app.
 */
export async function getDesktopLicenses(userId: string) {
  const [licenses, sub, covers] = await Promise.all([
    getMyLicenses(userId),
    getSubscription(userId),
    db.select({ id: product.id, coverFile: product.coverFile }).from(product),
  ]);
  const coverOf = new Map(covers.map((c) => [c.id, c.coverFile]));
  const now = Date.now();
  // Clé d'abonnement : valable jusqu'à la fin de l'accès des formules qui comprennent le plugin
  // (même règle que la vérification du plugin), donc expirée quand l'abonnement est fini.
  const subscriptionEnd = (productId: string | null) => {
    const ends = sub.formulas.filter((f) => f.formula && productId && formulaIncludes(f.formula, productId)).map((f) => f.accessEndsAt.getTime());
    return ends.length ? new Date(Math.max(...ends)) : null;
  };
  return {
    licenses: licenses.map((l) => {
      const cover = l.productId ? coverOf.get(l.productId) : null;
      const subEnd = l.viaSubscription ? subscriptionEnd(l.productId) : null;
      return {
        id: l.id,
        key: l.key,
        productId: l.productId,
        productSlug: l.productSlug,
        productName: l.productName,
        coverUrl: cover ? SHOP_URL + mediaUrl(cover) : null,
        kind: l.viaSubscription ? "subscription" : l.trialEndsAt ? "trial" : "purchase",
        trialEndsAt: l.trialEndsAt?.toISOString() ?? null,
        expired: l.viaSubscription ? !subEnd || subEnd.getTime() <= now : !!l.trialEndsAt && l.trialEndsAt.getTime() <= now,
        // Fin de validité : fin de l'essai, ou de l'abonnement pour une clé d'abonnement.
        accessEndsAt: (l.viaSubscription ? subEnd : l.trialEndsAt)?.toISOString() ?? null,
        revoked: !!l.revokedAt,
        maxActivations: l.maxActivations,
        activations: l.activations.map((a) => ({
          id: a.id,
          machineName: a.machineName || "Ordinateur sans nom",
          lastSeenAt: a.lastSeenAt.toISOString(),
          createdAt: a.createdAt.toISOString(),
        })),
      };
    }),
    subscription: {
      state: sub.state,
      formulas: sub.formulas.map((f) => ({
        name: f.name,
        state: f.state,
        endsAt: f.endsAt.toISOString(),
        accessEndsAt: f.accessEndsAt.toISOString(),
        // Accès offert par la promo acheteurs (dernière période de la formule) : l'app l'affiche « offert ».
        offered: isBuyerGiftPeriod(sub.periods.filter((p) => (p.formulaId ?? sub.settings.formulas[0]?.id) === f.formulaId).at(-1)),
      })),
      url: `${SHOP_URL}/abonnement`,
    },
  };
}
