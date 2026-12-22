// Assistant Swell : la bulle d'aide en bas à droite (src/components/assistant/Assistant.tsx).
//
// Aucune IA ni service payant : il reconnaît les questions courantes par mots-clés, répond avec les
// textes déjà écrits pour la FAQ et la page d'aide, cherche dans le catalogue publié, et passe la main
// au support (ticket ou WhatsApp) quand il ne sait pas. Tout se calcule dans le navigateur.
//
// Pour ajouter une réponse : une entrée dans INTENTS (mots-clés sans accents, en minuscules).

import type { Lang, Translator } from "./i18n";
import { faq as mixFaq, shopFaq, subscriptionFaq, type FaqItem } from "./content";
import type { PayMethod, PaymentOptions } from "./payments";
import type { Site } from "./sites";

export type AssistantLink = { label: string; href: string };

/** Ce que le serveur donne à la bulle (chargé à la première ouverture). */
export type AssistantCatalogItem = {
  id: string;
  name: string;
  slug: string;
  type: string;
  coverFile: string | null;
  priceCents: number;
  compareAtCents: number | null;
  shortDescription: string;
  genres: string[];
};

export type AssistantContext = {
  site: Site;
  whatsapp: string;
  payments: PaymentOptions;
  catalog: AssistantCatalogItem[];
};

export type Intent = {
  id: string;
  site: Site | "both";
  /** Mots ou expressions (sans accents, minuscules) ; une expression de plusieurs mots compte double. */
  keywords: string[];
  /** Libellé du bouton de suggestion, s'il en a un. */
  chip?: (t: Translator) => string;
  /** q : la question normalisée (vide quand le visiteur clique sur une suggestion). */
  answer: (t: Translator, ctx: AssistantContext, lang: Lang, q?: string) => string;
  links?: (t: Translator) => AssistantLink[];
  /** Propose aussi d'écrire au support sous la réponse. */
  offerSupport?: boolean;
  /** Ne répond que si aucune autre réponse ne correspond mieux (score divisé par deux). */
  weak?: boolean;
};

export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[’']/g, " ")
    .replace(/[^a-z0-9+#\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const fromFaq = (items: FaqItem[], q: string) => {
  const item = items.find((i) => i.q === q);
  if (!item) throw new Error(`FAQ introuvable : ${q}`);
  return (t: Translator) => t(item.a, item.aEn ?? item.a);
};

const METHOD_NAMES: Record<PayMethod, { fr: string; en: string }> = {
  wave: { fr: "Wave", en: "Wave" },
  orange_money: { fr: "Orange Money", en: "Orange Money" },
  paypal: { fr: "PayPal", en: "PayPal" },
  wero: { fr: "Wero", en: "Wero" },
  transfer: { fr: "virement bancaire", en: "bank transfer" },
};
const METHODS: PayMethod[] = ["wave", "orange_money", "paypal", "wero", "transfer"];
// Comment le visiteur les écrit (texte déjà normalisé).
const METHOD_WORDS: Record<PayMethod, string[]> = {
  wave: ["wave"],
  orange_money: ["orange money", "orange", "om"],
  paypal: ["paypal"],
  wero: ["wero"],
  transfer: ["virement", "transfer", "iban"],
};

export const INTENTS: Intent[] = [
  // --- Boutique -------------------------------------------------------------------------------
  {
    id: "activate",
    site: "shop",
    keywords: ["activer", "activation", "active", "licence", "license", "cle", "key", "serial", "numero de serie", "debloquer", "unlock", "activate"],
    chip: (t) => t("Activer ma licence", "Activate my licence"),
    answer: fromFaq(shopFaq, "Comment j'active un plugin ?"),
    links: (t) => [{ label: t("Pas à pas : activer ta clé", "Step by step: activate your key"), href: "/boutique/aide#activer" }],
    offerSupport: true,
  },
  {
    id: "install",
    site: "shop",
    keywords: ["installer", "installation", "install", "installe", "apparait pas", "n apparait", "introuvable", "trouve pas", "scan", "scanner", "dossier", "folder", "plugin manager", "not showing", "can t find", "detecte", "show up"],
    chip: (t) => t("Installer un plugin", "Install a plugin"),
    answer: (t) =>
      t(
        "Le plus simple : Swell Audio Desktop installe tes plugins en un clic. Sinon, lance l'installateur Mac (.pkg) ou Windows (.exe) depuis ton espace, puis fais rescanner tes plugins dans ton logiciel de musique. La page d'aide montre où les trouver dans chaque logiciel.",
        "The easiest way: Swell Audio Desktop installs your plugins in one click. Otherwise, run the Mac (.pkg) or Windows (.exe) installer from your account, then rescan your plugins in your music software. The help page shows where to find them in each DAW.",
      ),
    links: (t) => [
      { label: t("Installer pas à pas", "Install step by step"), href: "/boutique/aide#installer" },
      { label: t("Le faire apparaître dans ton logiciel", "Get it showing in your DAW"), href: "/boutique/aide#daw" },
    ],
    offerSupport: true,
  },
  {
    id: "bug",
    site: "shop",
    // « Ma licence ne marche pas » : la réponse sur la licence passe devant.
    weak: true,
    keywords: ["crash", "crashe", "plante", "bug", "bugue", "erreur", "error", "freeze", "fige", "ne marche pas", "marche plus", "ne fonctionne pas", "fonctionne plus", "probleme", "souci", "broken", "not working", "doesn t work", "son coupe", "gresille", "latence"],
    answer: (t) =>
      t(
        "Désolé pour ça ! Vérifie d'abord que tu as la dernière version (Swell Audio Desktop te le dit). Si ça continue, écris-nous avec ton système (Mac ou Windows), ton logiciel de musique et ce qui se passe exactement : on corrige vite.",
        "Sorry about that! First check you have the latest version (Swell Audio Desktop tells you). If it keeps happening, write to us with your system (Mac or Windows), your music software and exactly what happens: we fix things fast.",
      ),
    links: (t) => [{ label: t("Problèmes courants", "Common issues"), href: "/boutique/aide#problemes" }],
    offerSupport: true,
  },
  {
    id: "computers",
    site: "shop",
    keywords: ["ordinateur", "ordinateurs", "ordi", "machine", "pc", "computer", "computers", "changer de", "nouvel ordinateur", "nouveau pc", "switch", "combien de postes", "activations"],
    answer: fromFaq(shopFaq, "Sur combien d'ordinateurs ?"),
    links: (t) => [{ label: t("Changer d'ordinateur", "Switch computers"), href: "/boutique/aide#ordinateurs" }],
  },
  {
    id: "daw",
    site: "shop",
    keywords: ["compatible", "compatibilite", "compatibility", "daw", "fl studio", "fl", "ableton", "logic", "cubase", "studio one", "reaper", "pro tools", "bitwig", "garageband", "vst", "vst3", "aax", "standalone", "mac", "windows", "macos", "m1", "apple silicon"],
    chip: (t) => t("Compatible avec mon logiciel ?", "Works with my DAW?"),
    answer: fromFaq(shopFaq, "Quels logiciels sont compatibles ?"),
  },
  {
    id: "trial",
    site: "shop",
    keywords: ["essai", "essayer", "tester", "test", "demo", "trial", "try", "avant d acheter", "before buying"],
    answer: fromFaq(shopFaq, "Je peux essayer avant d'acheter ?"),
    links: (t) => [{ label: t("Voir la boutique", "Browse the shop"), href: "/boutique" }],
  },
  {
    id: "desktop",
    site: "shop",
    keywords: ["app", "application", "desktop", "swell audio desktop", "mise a jour", "mises a jour", "update", "updates", "nouvelle version"],
    chip: (t) => t("L'app Swell Desktop", "The Swell Desktop app"),
    answer: fromFaq(shopFaq, "C'est quoi Swell Audio Desktop ?"),
    links: (t) => [{ label: t("Télécharger l'app", "Download the app"), href: "/app" }],
  },
  {
    id: "royalty",
    site: "shop",
    keywords: ["libre de droit", "libres de droits", "droits", "royalty", "royalty free", "commercial", "utiliser dans mes sons", "clearance"],
    answer: fromFaq(shopFaq, "Les sons sont-ils libres de droits ?"),
  },
  {
    id: "subscription",
    site: "shop",
    keywords: ["abonnement", "abonne", "pass", "formule", "formules", "subscription", "subscribe", "mensuel", "monthly", "renouveler", "renew", "preleve", "prelevement", "charged"],
    chip: (t) => t("Les abonnements", "Subscriptions"),
    answer: (t) => `${fromFaq(subscriptionFaq, "Est-ce que je suis prélevé tous les mois ?")(t)} ${fromFaq(subscriptionFaq, "Que se passe-t-il à la fin de mon pass ?")(t)}`,
    links: (t) => [{ label: t("Voir les formules", "See the plans"), href: "/abonnement" }],
  },
  {
    id: "payment",
    site: "both",
    keywords: ["payer", "paiement", "paiements", "payment", "pay", "paypal", "wero", "wave", "orange money", "orange", "om", "virement", "transfer", "iban", "carte", "card", "cb", "mobile money", "fcfa", "cfa", "moyen de paiement", "regler"],
    chip: (t) => t("Comment payer ?", "How do I pay?"),
    answer: (t, ctx, lang, q = "") => {
      const asked = METHODS.find((m) => !ctx.payments[m] && METHOD_WORDS[m].some((w) => ` ${q} `.includes(` ${w} `)));
      const closed = asked
        ? t(`${METHOD_NAMES[asked].fr} n'est pas proposé pour le moment. `, `${METHOD_NAMES[asked].en} isn't available right now. `)
        : "";
      const open = METHODS.filter((m) => ctx.payments[m]).map((m) => METHOD_NAMES[m][lang]);
      const list = open.length > 1 ? `${open.slice(0, -1).join(", ")} ${t("ou", "or")} ${open[open.length - 1]}` : (open[0] ?? "");
      return closed + (open.length
        ? t(
            `Tu peux payer par ${list}. Tu choisis au moment de valider ton panier ; tu reçois ensuite les instructions et la référence de ta commande (SW-…). Tu peux joindre une preuve de paiement pour accélérer la validation.`,
            `You can pay with ${list}. You pick one when you check out; you then get the instructions and your order reference (SW-…). You can attach a proof of payment to speed up the confirmation.`,
          )
        : t("Les paiements sont momentanément fermés. Écris-nous et on te dit comment commander.", "Payments are closed for now. Write to us and we'll tell you how to order."));
    },
    links: (t) => [{ label: t("Mon panier", "My cart"), href: "/panier" }],
  },
  {
    id: "order",
    site: "both",
    keywords: ["commande", "commandes", "order", "orders", "suivi", "suivre", "statut", "status", "pas recu", "toujours pas", "en attente", "valide", "validation", "preuve", "proof", "rembourse", "remboursement", "refund", "sw-"],
    chip: (t) => t("Suivre ma commande", "Track my order"),
    answer: (t) =>
      t(
        "Tes commandes et leur état sont dans ton espace (connecte-toi avec le compte utilisé pour l'achat). Une fois le paiement validé, la clé de licence et le téléchargement y apparaissent. Si quelque chose bloque, écris au support avec ta référence (SW-…).",
        "Your orders and their status are in your account (sign in with the account you bought with). Once the payment is confirmed, the licence key and the download show up there. If something's stuck, write to support with your reference (SW-…).",
      ),
    links: (t) => [{ label: t("Mes plugins et commandes", "My plugins and orders"), href: "/compte/plugins" }],
    offerSupport: true,
  },
  {
    id: "account",
    site: "both",
    keywords: ["mot de passe", "password", "connexion", "connecter", "login", "sign in", "compte", "account", "inscription", "s inscrire", "email de verification", "verification"],
    answer: (t) =>
      t(
        "Tu peux créer un compte ou te connecter (aussi avec Google) en haut à droite. Mot de passe oublié ? Utilise le lien « Mot de passe oublié » sur la page de connexion : tu reçois un email pour en choisir un nouveau.",
        "You can create an account or sign in (Google works too) at the top right. Forgot your password? Use the “Forgot password” link on the sign-in page: you'll get an email to pick a new one.",
      ),
    links: (t) => [
      { label: t("Se connecter", "Sign in"), href: "/connexion" },
      { label: t("Mot de passe oublié", "Forgot password"), href: "/mot-de-passe-oublie" },
    ],
  },

  // --- Services (mix.swell-audio.fr) -----------------------------------------------------------
  {
    id: "book",
    site: "mix",
    keywords: ["reserver", "reservation", "seance", "session", "creneau", "rendez vous", "rdv", "booking", "book", "disponibilite", "dispo"],
    chip: (t) => t("Réserver une séance", "Book a session"),
    answer: (t) =>
      t(
        "Tu choisis le service (mix, prod, reprod, prise de voix…) et un créneau libre sur la page de réservation. Tu suis ensuite ton projet et tes fichiers depuis ton espace.",
        "Pick the service (mix, production, remake, vocal recording…) and a free slot on the booking page. You then follow your project and files from your account.",
      ),
    links: (t) => [{ label: t("Réserver", "Book"), href: "/reserver" }],
  },
  {
    id: "prices",
    site: "mix",
    keywords: ["prix", "tarif", "tarifs", "combien", "cout", "coute", "price", "prices", "cost", "devis"],
    chip: (t) => t("Les tarifs", "Prices"),
    answer: (t) => t("Tous les tarifs sont sur la page d'accueil, service par service.", "All prices are on the home page, service by service."),
    links: (t) => [{ label: t("Voir les tarifs", "See prices"), href: "/#tarifs" }],
  },
  {
    id: "beats",
    site: "mix",
    keywords: ["instru", "instrumentale", "instrumentales", "beat", "beats", "prod", "prods", "type beat"],
    chip: (t) => t("Les instrumentales", "Beats"),
    answer: (t) => t("Les instrumentales sont à écouter et à acheter ici. Tape un style ou une ambiance pour que je cherche.", "Beats are here to listen to and buy. Type a style or a vibe and I'll search."),
    links: (t) => [{ label: t("Toutes les instrumentales", "All beats"), href: "/instrumentales" }],
  },
  {
    id: "remote-vocals",
    site: "mix",
    keywords: ["voix a distance", "prise de voix", "enregistrer", "enregistrement", "a distance", "visio", "remote", "record"],
    answer: fromFaq(mixFaq, "Comment se passe une prise de voix à distance ?"),
  },
  {
    id: "stems",
    site: "mix",
    keywords: ["fichiers", "stems", "pistes", "wav", "envoyer", "mix", "mixage", "mastering", "master"],
    answer: fromFaq(mixFaq, "Quels fichiers dois-je envoyer pour un mix ?"),
  },
  {
    id: "remote-install",
    site: "mix",
    keywords: ["anydesk", "installation a distance", "installer mes plugins", "prise en main"],
    answer: fromFaq(mixFaq, "Comment fonctionne l'installation de plugins à distance ?"),
  },

  // --- Partout ---------------------------------------------------------------------------------
  {
    id: "human",
    site: "both",
    keywords: ["humain", "quelqu un", "parler", "contact", "contacter", "joindre", "support", "whatsapp", "email", "mail", "human", "talk", "someone", "agent"],
    chip: (t) => t("Parler à Swell", "Talk to Swell"),
    answer: (t) => t("Pas de souci : écris-nous ici, on répond en général dans la journée.", "No problem: write to us here, we usually reply within the day."),
    offerSupport: true,
  },
];

const GREETING = ["bonjour", "salut", "hello", "hi", "hey", "bonsoir", "coucou", "yo", "cc", "slt"];
const THANKS = ["merci", "thanks", "thank", "thx", "top", "parfait", "super", "ok merci", "cool"];

// Mots trop courants pour la recherche dans le catalogue.
const STOP = new Set(
  "le la les un une des de du d l et ou a au aux en pour par sur avec sans dans je tu il on mon ma mes ton ta tes son sa ses ce cet cette qui que quoi est c ca pas plus tres bien veux voudrais cherche besoin faut avoir quel quelle quels quelles comment est-ce plugin plugins swell the a an and or for with of to in on my i is it do does what which how want need looking need something truc chose bon meilleur".split(
    " ",
  ),
);

// Synonymes : le visiteur écrit « voix », la fiche dit « vocal ».
const SYNONYMS: Record<string, string[]> = {
  voix: ["vocal", "vox", "voice"],
  voice: ["vocal", "vox"],
  vocals: ["vocal"],
  chant: ["vocal", "vox"],
  basse: ["bass", "808"],
  guitare: ["guitar"],
  reverbe: ["reverb"],
  reverberation: ["reverb"],
  echo: ["delay"],
  compresseur: ["comp", "compressor"],
  compression: ["comp", "compressor"],
  egaliseur: ["eq"],
  equaliseur: ["eq"],
  batterie: ["drum", "drums", "kick", "percussion"],
  kick: ["knock", "kick"],
  piano: ["keys"],
  clavier: ["keys"],
  synthe: ["synth", "synthetiseur"],
  cuivres: ["wind", "brass"],
  saxo: ["wind", "sax"],
  flute: ["wind"],
  tonalite: ["key", "scale"],
  gamme: ["scale"],
  tempo: ["bpm"],
};

export type Reply = {
  text: string;
  links?: AssistantLink[];
  products?: AssistantCatalogItem[];
  support?: boolean;
  /** Recherche à proposer dans la boutique (« voir tout »). */
  query?: string;
  /** Question reconnue (sert à pré-remplir le sujet du ticket). */
  intent?: string;
};

function intentScore(intent: Intent, q: string, words: Set<string>) {
  let score = 0;
  for (const k of intent.keywords) {
    if (k.includes(" ") || k.includes("-")) {
      if (q.includes(k)) score += 2;
    } else if (words.has(k)) score += 1;
  }
  return intent.weak ? score / 2 : score;
}

export function searchCatalog(catalog: AssistantCatalogItem[], q: string, typeLabel: (type: string) => string) {
  const terms = q.split(" ").filter((w) => w.length >= 2 && !STOP.has(w));
  if (!terms.length) return [];
  const groups = terms.map((w) => [w, ...(SYNONYMS[w] ?? [])]);
  return catalog
    .map((p) => {
      const name = normalize(p.name);
      const hay = normalize(`${p.name} ${p.shortDescription} ${p.genres.join(" ")} ${typeLabel(p.type)}`);
      const nameWords = new Set(name.split(" "));
      const hayWords = new Set(hay.split(" "));
      // Mots courts (« eq », « 808 ») : mot entier seulement, sinon « eq » trouverait « frequence ».
      const has = (text: string, set: Set<string>, w: string) => (w.length <= 3 ? set.has(w) : text.includes(w));
      let score = 0;
      for (const group of groups) {
        if (group.some((w) => has(name, nameWords, w))) score += 3;
        else if (group.some((w) => has(hay, hayWords, w))) score += 1;
      }
      return { p, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.p);
}

/** Réponse de l'assistant à une question libre. */
export function answer(input: string, ctx: AssistantContext, lang: Lang, t: Translator, typeLabel: (type: string) => string): Reply {
  const q = normalize(input);
  const words = new Set(q.split(" "));
  if (!q) return { text: t("Pose-moi ta question 🙂", "Ask me anything 🙂") };

  const intents = INTENTS.filter((i) => i.site === "both" || i.site === ctx.site);
  const ranked = intents.map((i) => ({ i, score: intentScore(i, q, words) })).filter((r) => r.score > 0).sort((a, b) => b.score - a.score);
  const products = searchCatalog(ctx.catalog, q, typeLabel);

  // « Bonjour », « merci » tout seuls.
  if (!ranked.length && !products.length) {
    if (q.split(" ").length <= 3 && GREETING.some((g) => words.has(g)))
      return { text: t("Salut ! Dis-moi ce que tu cherches : un plugin, une info sur le paiement, l'installation…", "Hi! Tell me what you're after: a plugin, payment info, installation…") };
    if (q.split(" ").length <= 4 && THANKS.some((g) => q.includes(g))) return { text: t("Avec plaisir ! Autre chose ?", "My pleasure! Anything else?") };
  }

  // Le nom d'un produit dans la question l'emporte (« swell bass compatible fl studio ? »).
  const named = products.filter((p) => q.includes(normalize(p.name).replace(/^swell\s+/, "")));

  if (ranked.length) {
    const best = ranked[0].i;
    return {
      text: best.answer(t, ctx, lang, q),
      links: best.links?.(t),
      products: (named.length ? named : best.id === "beats" ? products : []).slice(0, 3),
      support: best.offerSupport,
      intent: best.id,
    };
  }

  if (products.length) {
    return {
      text:
        ctx.site === "mix"
          ? t("Voici les instrumentales qui correspondent :", "Here are the matching beats:")
          : t("Voici ce que j'ai trouvé dans la boutique :", "Here's what I found in the shop:"),
      products: products.slice(0, 4),
      query: input.trim(),
    };
  }

  return {
    text: t(
      "Je n'ai pas la réponse à ça. Écris directement à Swell : on répond en général dans la journée.",
      "I don't have the answer to that. Write to Swell directly: we usually reply within the day.",
    ),
    support: true,
  };
}

/** Suggestions affichées à l'ouverture. */
export const startChips = (site: Site) => INTENTS.filter((i) => i.chip && (i.site === "both" || i.site === site));
