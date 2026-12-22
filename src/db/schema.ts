import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { ProductDemo } from "@/lib/product-demo";

// Tables requises par Better Auth (+ champs du plugin admin : role, banned...).

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
};

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  // Profil, modifiable depuis /compte/profil : "+33 612345678" et "YYYY-MM-DD".
  phone: text("phone"),
  birthDate: text("birth_date"),
  // Mini tutoriel affiché une seule fois par site, à la première visite de l'espace :
  // onboardedAt pour la boutique (swell-audio.fr), mixOnboardedAt pour mix.swell-audio.fr.
  onboardedAt: integer("onboarded_at", { mode: "timestamp_ms" }),
  mixOnboardedAt: integer("mix_onboarded_at", { mode: "timestamp_ms" }),
  // Emails de nouveautés et de promos : accord donné (inscription ou profil) et désinscription.
  marketingConsentAt: integer("marketing_consent_at", { mode: "timestamp_ms" }),
  marketingOptOutAt: integer("marketing_opt_out_at", { mode: "timestamp_ms" }),
  // Langue du site au dernier passage en caisse ("fr" ou "en") : langue des emails envoyés plus tard (rappels...).
  lang: text("lang"),
  role: text("role").default("user"),
  banned: integer("banned", { mode: "boolean" }).default(false),
  banReason: text("ban_reason"),
  banExpires: integer("ban_expires", { mode: "timestamp_ms" }),
  ...timestamps,
});

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    impersonatedBy: text("impersonated_by"),
    ...timestamps,
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp_ms" }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp_ms" }),
    scope: text("scope"),
    password: text("password"),
    ...timestamps,
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    ...timestamps,
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

// --- Réservations ---------------------------------------------------------

// "proposed" : l'admin a proposé un autre créneau, en attente de la réponse du client.
export const bookingStatuses = ["pending", "confirmed", "cancelled", "proposed"] as const;
export type BookingStatus = (typeof bookingStatuses)[number];

export const booking = sqliteTable(
  "booking",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    service: text("service").notNull(),
    // Date et heures en heure de Paris, au format "YYYY-MM-DD" et "HH:MM".
    date: text("date").notNull(),
    startTime: text("start_time").notNull(),
    endTime: text("end_time").notNull(),
    status: text("status", { enum: bookingStatuses }).notNull().default("pending"),
    notes: text("notes"),
    // Autre créneau proposé par l'admin (statut "proposed") ; il remplace date / heures si le client accepte.
    proposedDate: text("proposed_date"),
    proposedStartTime: text("proposed_start_time"),
    proposedEndTime: text("proposed_end_time"),
    proposalNote: text("proposal_note"),
    // Rappel de la veille déjà envoyé (évite les doublons).
    reminderSentAt: integer("reminder_sent_at", { mode: "timestamp_ms" }),
    // Paiement de la séance : prix figé à la réservation (vide = sur devis), moyen choisi,
    // référence à recopier dans le message du paiement, et date où l'admin l'a reçu.
    priceCents: integer("price_cents"),
    paymentMethod: text("payment_method"),
    paymentReference: text("payment_reference"),
    paidAt: integer("paid_at", { mode: "timestamp_ms" }),
    ...timestamps,
  },
  (t) => [index("booking_date_idx").on(t.date), index("booking_user_id_idx").on(t.userId)],
);

// Fichiers livrés au client après une séance (mix, master, stems…), stockés dans storage/private.
export const sessionFile = sqliteTable(
  "session_file",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    bookingId: text("booking_id")
      .notNull()
      .references(() => booking.id, { onDelete: "cascade" }),
    file: text("file").notNull(),
    name: text("name").notNull(),
    size: integer("size").notNull(),
    ...timestamps,
  },
  (t) => [index("session_file_booking_id_idx").on(t.bookingId)],
);

// Horaires d'ouverture hebdomadaires (0 = dimanche ... 6 = samedi).
export const availability = sqliteTable("availability", {
  weekday: integer("weekday").primaryKey(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
});

// --- Boutique -------------------------------------------------------------

export const productTypes = ["vst", "drumkit", "samplepack", "preset", "instrumental"] as const;
export type ProductType = (typeof productTypes)[number];

export const product = sqliteTable(
  "product",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    type: text("type", { enum: productTypes }).notNull(),
    shortDescription: text("short_description").notNull().default(""),
    description: text("description").notNull().default(""),
    // Textes anglais (facultatifs) : affichés aux visiteurs en anglais, sinon le texte français.
    shortDescriptionEn: text("short_description_en"),
    descriptionEn: text("description_en"),
    priceCents: integer("price_cents").notNull(),
    // Prix barré : prix promo affiché à la place du prix normal (barré), jusqu'à saleEndsAt (vide = sans fin).
    salePriceCents: integer("sale_price_cents"),
    saleEndsAt: integer("sale_ends_at", { mode: "timestamp_ms" }),
    genres: text("genres", { mode: "json" }).$type<string[]>().notNull().default([]),
    // Compatibilité des VST : plateformes ("windows", "mac") et formats ("vst3", "au"...).
    platforms: text("platforms", { mode: "json" }).$type<string[]>().notNull().default([]),
    formats: text("formats", { mode: "json" }).$type<string[]>().notNull().default([]),
    // Instrumentales : tempo et tonalité ("Am", "F# min"...).
    bpm: integer("bpm"),
    musicalKey: text("musical_key"),
    // Noms de fichiers dans storage/uploads, servis par /media/<fichier>.
    coverFile: text("cover_file"),
    previewFile: text("preview_file"),
    // VST : le même passage sans puis avec le plugin, à écouter sur la fiche (vide = pas de démo).
    demo: text("demo", { mode: "json" }).$type<ProductDemo>(),
    // Photos de la fiche produit, en plus du visuel principal.
    galleryFiles: text("gallery_files", { mode: "json" }).$type<string[]>().notNull().default([]),
    // Vidéo de présentation : lien YouTube ou fichier envoyé, jamais les deux.
    videoUrl: text("video_url"),
    videoFile: text("video_file"),
    // Fichier livré à l'acheteur (stockage privé, jamais servi par /media).
    downloadFile: text("download_file"),
    downloadName: text("download_name"),
    downloadSize: integer("download_size"),
    // VST : installateurs qui posent le plugin au bon endroit (proposés à la place du fichier ci-dessus).
    installerMacFile: text("installer_mac_file"),
    installerMacName: text("installer_mac_name"),
    installerMacSize: integer("installer_mac_size"),
    installerWinFile: text("installer_win_file"),
    installerWinName: text("installer_win_name"),
    installerWinSize: integer("installer_win_size"),
    // Lien externe donné aux acheteurs en plus du fichier (gros fichiers hébergés ailleurs, ex. Cloudflare R2).
    extraUrl: text("extra_url"),
    extraLabel: text("extra_label"),
    // Mode d'emploi (PDF, stocké en privé), lisible par tous depuis la fiche et Swell Audio Desktop.
    manualFile: text("manual_file"),
    manualName: text("manual_name"),
    published: integer("published", { mode: "boolean" }).notNull().default(false),
    featured: integer("featured", { mode: "boolean" }).notNull().default(false),
    // VST : durée de la démo offerte aux comptes connectés (null ou 0 = pas de démo).
    trialDays: integer("trial_days"),
    // VST : version des installateurs en ligne ("1.0.2"). Swell Audio Desktop la compare à la version installée.
    version: text("version"),
    // VST : nouveautés de cette version (une par ligne), montrées dans Swell Audio Desktop avec la mise à jour.
    versionNotes: text("version_notes"),
    // VST : date de mise en ligne de la version ci-dessus (mise à jour quand la version change).
    versionDate: integer("version_date", { mode: "timestamp_ms" }),
    // VST : nom du bundle installé ("Swell Chain" pour Swell Chain.vst3), pour reconnaître le plugin sur l'ordinateur.
    bundleName: text("bundle_name"),
    ...timestamps,
  },
  (t) => [index("product_type_idx").on(t.type)],
);

// Ordinateur connecté à l'app Swell Audio Desktop. Seule l'empreinte SHA-256 du jeton est gardée.
export const desktopToken = sqliteTable(
  "desktop_token",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    // Nom de l'ordinateur envoyé par l'app ("MacBook de Sevy").
    deviceName: text("device_name").notNull().default(""),
    lastUsedAt: integer("last_used_at", { mode: "timestamp_ms" }),
    revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
    ...timestamps,
  },
  (t) => [index("desktop_token_user_idx").on(t.userId)],
);

// --- Services et tarifs (modifiables depuis /admin/offres) ----------------

export const service = sqliteTable("service", {
  // Identifiant lisible ("mixing"), fixé à la création : les réservations y font référence.
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  icon: text("icon").notNull().default("sliders"),
  durationMinutes: integer("duration_minutes").notNull().default(60),
  // Prix payé à la réservation, en centimes ; vide = sur devis (rien à payer en ligne).
  priceCents: integer("price_cents"),
  bookable: integer("bookable", { mode: "boolean" }).notNull().default(true),
  visible: integer("visible", { mode: "boolean" }).notNull().default(true),
  position: integer("position").notNull().default(0),
});

export const plan = sqliteTable("plan", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  // Texte libre : "79 €", "Sur devis"...
  price: text("price").notNull(),
  unit: text("unit").notNull().default(""),
  description: text("description").notNull().default(""),
  features: text("features", { mode: "json" }).$type<string[]>().notNull().default([]),
  highlighted: integer("highlighted", { mode: "boolean" }).notNull().default(false),
  serviceId: text("service_id").references(() => service.id, { onDelete: "set null" }),
  visible: integer("visible", { mode: "boolean" }).notNull().default(true),
  position: integer("position").notNull().default(0),
});

// Petits réglages clé / valeur (ex : données par défaut déjà insérées).
export const setting = sqliteTable("setting", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// --- Dernières productions (section de l'accueil, gérée depuis /admin/productions)

export const production = sqliteTable("production", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  title: text("title").notNull(),
  artist: text("artist").notNull().default(""),
  // Ton rôle sur le titre : "Mix & Master", "Prod", "Prise de voix"...
  role: text("role").notNull().default(""),
  coverFile: text("cover_file"),
  audioFile: text("audio_file"),
  // Lien d'écoute externe (Spotify, YouTube, SoundCloud...).
  link: text("link"),
  published: integer("published", { mode: "boolean" }).notNull().default(true),
  position: integer("position").notNull().default(0),
  ...timestamps,
});

// --- Commandes de la boutique ----------------------------------------------

export const orderStatuses = ["pending", "paid", "cancelled"] as const;
// "gift" : produit offert par l'admin depuis /admin/utilisateurs (validé d'office, hors chiffre des ventes).
export const orderMethods = ["free", "transfer", "paypal", "gift", "wave", "orange_money", "wero"] as const;

export const shopOrder = sqliteTable(
  "shop_order",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // Référence à recopier dans le libellé du virement.
    reference: text("reference").notNull().unique(),
    method: text("method", { enum: orderMethods }).notNull(),
    status: text("status", { enum: orderStatuses }).notNull().default("pending"),
    totalCents: integer("total_cents").notNull(),
    // Code promo utilisé et remise déjà déduite du total.
    promoCode: text("promo_code"),
    discountCents: integer("discount_cents").notNull().default(0),
    // Devise et montant réellement demandés au client (unités mineures : centimes, pence ou FCFA).
    // Vides sur les anciennes commandes : elles sont en euros (totalCents). totalCents reste en euros (chiffre des ventes).
    currency: text("currency"),
    payAmount: integer("pay_amount"),
    // Langue du client à la commande ("fr" ou "en") : langue des emails de cette commande.
    lang: text("lang"),
    // Date du renoncement exprès au droit de rétractation (contenu numérique).
    withdrawalWaivedAt: integer("withdrawal_waived_at", { mode: "timestamp_ms" }),
    // Mot de l'admin joint à un cadeau, repris dans l'email et le détail de la commande.
    giftNote: text("gift_note"),
    // Mobile money : capture du paiement envoyée par le client (storage/proofs), à vérifier par l'admin.
    proofFile: text("proof_file"),
    proofSentAt: integer("proof_sent_at", { mode: "timestamp_ms" }),
    paidAt: integer("paid_at", { mode: "timestamp_ms" }),
    ...timestamps,
  },
  (t) => [index("shop_order_user_id_idx").on(t.userId), index("shop_order_status_idx").on(t.status)],
);

export const shopOrderItem = sqliteTable(
  "shop_order_item",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    orderId: text("order_id")
      .notNull()
      .references(() => shopOrder.id, { onDelete: "cascade" }),
    // Le nom et le prix restent sur la commande même si le produit change ou disparaît.
    productId: text("product_id").references(() => product.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    priceCents: integer("price_cents").notNull(),
    // Pass d'abonnement (Swell All Access) : nombre de jours d'accès ajoutés quand la commande est payée.
    subscriptionDays: integer("subscription_days"),
    // Formule de l'abonnement de ce pass (identifiant réglé dans /admin/abonnements).
    subscriptionFormula: text("subscription_formula"),
  },
  (t) => [index("shop_order_item_order_id_idx").on(t.orderId), index("shop_order_item_product_id_idx").on(t.productId)],
);

// --- Codes promo (gérés depuis /admin/promos) ------------------------------

export const promoKinds = ["percent", "amount"] as const;

export const promoCode = sqliteTable("promo_code", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  code: text("code").notNull().unique(),
  kind: text("kind", { enum: promoKinds }).notNull(),
  // Pourcentage de 1 à 100, ou montant en centimes.
  value: integer("value").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  maxUses: integer("max_uses"),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }),
  ...timestamps,
});

// --- Licences des VST ------------------------------------------------------

// Une clé par client et par plugin acheté, créée dès que la commande est payée.
// Le plugin l'échange une fois contre un fichier de licence signé, lié à l'ordinateur.
export const license = sqliteTable(
  "license",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    // SWELL-XXXXX-XXXXX-XXXXX-XXXXX, saisie par le client dans le plugin.
    key: text("key").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // Le slug est recopié : c'est l'identifiant que le plugin connaît, même si le produit disparaît.
    productId: text("product_id").references(() => product.id, { onDelete: "set null" }),
    productSlug: text("product_slug").notNull(),
    productName: text("product_name").notNull(),
    maxActivations: integer("max_activations").notNull().default(3),
    revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
    // Clé d'essai : fin de la démo. Remis à null à l'achat (la même clé devient définitive).
    trialEndsAt: integer("trial_ends_at", { mode: "timestamp_ms" }),
    // Début de l'essai, gardé après l'achat pour compter les testeurs devenus clients.
    trialStartedAt: integer("trial_started_at", { mode: "timestamp_ms" }),
    // Clé donnée par l'abonnement : valable jusqu'à la fin de l'accès. Repassée à false à l'achat du plugin.
    viaSubscription: integer("via_subscription", { mode: "boolean" }).notNull().default(false),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("license_user_product_idx").on(t.userId, t.productSlug),
    index("license_user_id_idx").on(t.userId),
  ],
);

// Un ordinateur sur lequel la licence est activée.
export const licenseActivation = sqliteTable(
  "license_activation",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    licenseId: text("license_id")
      .notNull()
      .references(() => license.id, { onDelete: "cascade" }),
    // Identifiant calculé par le plugin à partir de la machine (jamais affiché tel quel).
    machineId: text("machine_id").notNull(),
    machineName: text("machine_name").notNull().default(""),
    lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    ...timestamps,
  },
  (t) => [uniqueIndex("license_activation_machine_idx").on(t.licenseId, t.machineId)],
);

// --- Avis clients (fiches produit de la boutique) --------------------------

// Seuls les clients vérifiés peuvent noter : acheteurs, produit offert, ou testeurs de la démo
// (après quelques jours d'essai). Le type de vérification est affiché sur l'avis (obligation légale).
export const reviewVerifications = ["purchase", "gift", "trial"] as const;
export type ReviewVerification = (typeof reviewVerifications)[number];
// "hidden" : masqué par l'admin pour une raison de modération (insulte, spam, hors sujet), jamais pour la note.
export const reviewStatuses = ["published", "hidden"] as const;

export const review = sqliteTable(
  "review",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    productId: text("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    title: text("title").notNull().default(""),
    body: text("body").notNull(),
    // Contexte utile aux autres musiciens : DAW et système utilisés.
    daw: text("daw"),
    os: text("os"),
    verification: text("verification", { enum: reviewVerifications }).notNull(),
    status: text("status", { enum: reviewStatuses }).notNull().default("published"),
    moderationNote: text("moderation_note"),
    // Réponse publique de Swell sous l'avis.
    reply: text("reply"),
    repliedAt: integer("replied_at", { mode: "timestamp_ms" }),
    ...timestamps,
  },
  (t) => [uniqueIndex("review_user_product_idx").on(t.userId, t.productId), index("review_product_idx").on(t.productId, t.status)],
);

// Emails « Ton avis sur X ? » déjà envoyés (un seul par client et par produit).
export const reviewRequest = sqliteTable(
  "review_request",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    sentAt: integer("sent_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [uniqueIndex("review_request_user_product_idx").on(t.userId, t.productId)],
);

// --- Abonnement Swell All Access (prépayé) ----------------------------------

// Chaque période d'accès : l'essai gratuit, un pass payé (1 commande) ou des jours offerts par l'admin.
// L'accès d'un client court jusqu'à la fin de sa période la plus lointaine.
export const subscriptionPeriodKinds = ["trial", "paid", "gift"] as const;

export const subscriptionPeriod = sqliteTable(
  "subscription_period",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: subscriptionPeriodKinds }).notNull(),
    // Formule donnée par cette période (vide = première formule, pour les périodes d'avant les formules).
    formulaId: text("formula_id"),
    // Commande payée qui a donné cette période (une seule période par commande).
    orderId: text("order_id").references(() => shopOrder.id, { onDelete: "set null" }),
    days: integer("days").notNull(),
    startsAt: integer("starts_at", { mode: "timestamp_ms" }).notNull(),
    endsAt: integer("ends_at", { mode: "timestamp_ms" }).notNull(),
    note: text("note"),
    ...timestamps,
  },
  (t) => [index("subscription_period_user_idx").on(t.userId), uniqueIndex("subscription_period_order_idx").on(t.orderId)],
);

// Ordinateurs qui ont déjà servi à un essai gratuit : un seul essai par ordinateur, même avec un autre compte.
export const trialMachine = sqliteTable("trial_machine", {
  machineId: text("machine_id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Rappels de fin d'abonnement déjà envoyés (un par client, date de fin et type de rappel).
export const subscriptionReminder = sqliteTable(
  "subscription_reminder",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    endsAt: integer("ends_at", { mode: "timestamp_ms" }).notNull(),
    kind: text("kind").notNull(),
    sentAt: integer("sent_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [uniqueIndex("subscription_reminder_idx").on(t.userId, t.endsAt, t.kind)],
);

// --- Support (formulaire /support, suivi dans l'espace client et dans l'admin) ----

export const supportSubjects = ["avant-achat", "licence", "paiement", "abonnement", "plugin", "autre"] as const;
export type SupportSubject = (typeof supportSubjects)[number];
// "open" : attend une réponse de Swell ; "answered" : Swell a répondu, au client de revenir ; "closed" : résolue.
export const supportStatuses = ["open", "answered", "closed"] as const;
export type SupportStatus = (typeof supportStatuses)[number];

export const supportTicket = sqliteTable(
  "support_ticket",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    // Référence donnée au client (SP-XXXXXX).
    reference: text("reference").notNull().unique(),
    // Compte du client ; vide pour un visiteur sans compte (suivi par le lien secret de l'email).
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    email: text("email").notNull(),
    subject: text("subject", { enum: supportSubjects }).notNull(),
    productId: text("product_id").references(() => product.id, { onDelete: "set null" }),
    orderId: text("order_id").references(() => shopOrder.id, { onDelete: "set null" }),
    status: text("status", { enum: supportStatuses }).notNull().default("open"),
    // Jeton du lien de suivi envoyé par email (visiteurs sans compte).
    token: text("token").notNull(),
    lastMessageAt: integer("last_message_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    ...timestamps,
  },
  (t) => [index("support_ticket_user_idx").on(t.userId), index("support_ticket_status_idx").on(t.status)],
);

export const supportAuthors = ["client", "admin"] as const;

export const supportMessage = sqliteTable(
  "support_message",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    ticketId: text("ticket_id")
      .notNull()
      .references(() => supportTicket.id, { onDelete: "cascade" }),
    author: text("author", { enum: supportAuthors }).notNull(),
    body: text("body").notNull(),
    // Capture jointe (stockage privé, comme les captures de paiement).
    attachment: text("attachment"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [index("support_message_ticket_idx").on(t.ticketId)],
);

// --- Emails envoyés depuis l'admin (personnels et campagnes) ---------------

export const campaignStatuses = ["sending", "sent"] as const;

export const emailCampaign = sqliteTable("email_campaign", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  subject: text("subject").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  ctaLabel: text("cta_label"),
  ctaHref: text("cta_href"),
  // Public choisi (« customers », « product:<id> »...) et son nom lisible au moment de l'envoi.
  audience: text("audience").notNull(),
  audienceLabel: text("audience_label").notNull(),
  status: text("status", { enum: campaignStatuses }).notNull().default("sending"),
  recipients: integer("recipients").notNull().default(0),
  sent: integer("sent").notNull().default(0),
  failed: integer("failed").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});

export const emailLog = sqliteTable(
  "email_log",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    kind: text("kind", { enum: ["direct", "campaign"] }).notNull(),
    campaignId: text("campaign_id").references(() => emailCampaign.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    email: text("email").notNull(),
    subject: text("subject").notNull(),
    ok: integer("ok", { mode: "boolean" }).notNull(),
    sentAt: integer("sent_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [index("email_log_user_idx").on(t.userId), index("email_log_campaign_idx").on(t.campaignId)],
);

// Mesure d'audience maison, sans cookie : une ligne par page vue, ajout au panier ou commande passée.
// « visitor » est une empreinte brouillée qui change chaque jour (on ne peut ni suivre ni retrouver quelqu'un).
// Pas d'adresse IP ; lignes effacées au bout de 13 mois.
export const analyticsKinds = ["view", "cart", "order"] as const;

export const analyticsEvent = sqliteTable(
  "analytics_event",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    kind: text("kind", { enum: analyticsKinds }).notNull(),
    site: text("site", { enum: ["shop", "mix"] }).notNull(),
    path: text("path").notNull(),
    visitor: text("visitor").notNull(),
    // Seulement à l'arrivée sur le site (page d'entrée) : Instagram, Google, Direct, Emails...
    source: text("source"),
    utmCampaign: text("utm_campaign"),
    device: text("device", { enum: ["mobile", "tablet", "desktop"] }).notNull(),
    country: text("country"),
    day: text("day").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [index("analytics_day_kind_idx").on(t.day, t.kind), index("analytics_created_idx").on(t.createdAt)],
);
