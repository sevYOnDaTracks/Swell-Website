// Textes fixes de la landing page. Les services et les tarifs se gèrent
// depuis /admin/offres, les produits depuis /admin/produits.

import type { Site } from "./sites";

// Menus des deux sites (voir src/lib/sites.ts). Aucun lien de l'un vers l'autre : seuls le compte et l'admin sont communs.
// labelEn / shortEn : textes anglais (le site mix reste en français, ses liens n'en ont pas).
export type NavLink = { label: string; short?: string; labelEn?: string; shortEn?: string; href: string };

export const navLinksBySite: Record<Site, NavLink[]> = {
  shop: [
    { label: "Plugins & sons", short: "Plugins", labelEn: "Plugins & sounds", shortEn: "Plugins", href: "/boutique" },
    { label: "Abonnements", labelEn: "Subscriptions", href: "/abonnement" },
    { label: "L'app Swell", short: "App", labelEn: "Swell app", shortEn: "App", href: "/app" },
    { label: "Support", labelEn: "Support", href: "/support" },
  ],
  mix: [
    { label: "Productions", href: "/#productions" },
    { label: "Services", href: "/#services" },
    { label: "Instrumentales", href: "/instrumentales" },
    { label: "Tarifs", href: "/#tarifs" },
    { label: "Support", href: "/support" },
    { label: "FAQ", href: "/#faq" },
  ],
};

// Pied de page : le menu, plus l'aide à l'installation et la FAQ (retirées du menu du haut de la boutique).
export const footerLinksBySite: Record<Site, NavLink[]> = {
  shop: [
    ...navLinksBySite.shop,
    { label: "Installer un plugin", labelEn: "Install a plugin", href: "/boutique/aide" },
    { label: "FAQ", labelEn: "FAQ", href: "/#faq" },
  ],
  mix: navLinksBySite.mix,
};

// Logiciels affichés sous l'accroche. "wordmark" : le logo contient déjà le nom ;
// "icon" : petit logo suivi du nom ; sans logo : nom seul.
// Les logos (public/daws) viennent de Wikimedia Commons et Simple Icons.
export const daws: { name: string; logo?: string; kind?: "wordmark" | "icon"; ratio?: number; image?: boolean }[] = [
  { name: "FL Studio", logo: "/daws/fl-studio-icon.png", kind: "icon", image: true },
  { name: "Ableton Live", logo: "/daws/ableton.svg", kind: "wordmark", ratio: 160 / 28 },
  { name: "Logic Pro", logo: "/daws/logic-pro.png", kind: "icon", image: true },
  { name: "Pro Tools", logo: "/daws/pro-tools.svg", kind: "icon" },
  { name: "Cubase", logo: "/daws/cubase.svg", kind: "wordmark", ratio: 1729 / 486 },
  { name: "Studio One" },
];

// Lecteur avant / après de l'accueil : la même voix brute puis mixée.
// Dépose les deux fichiers dans public/hero/ (MP3 conseillé, même durée et même début)
// puis renseigne-les ici. Tant que c'est null, l'accueil affiche l'onde animée.
export const heroDemo: { title: string; artist: string; before: string; after: string } | null = null;
// Exemple :
// export const heroDemo = { title: "Nom du titre", artist: "Artiste", before: "/hero/avant.mp3", after: "/hero/apres.mp3" };

export const steps = [
  { title: "Crée ton compte", description: "En 30 secondes, pour suivre tes projets et tes achats." },
  { title: "Réserve ton créneau", description: "Choisis le service et la date qui te conviennent." },
  { title: "Reçois ton son", description: "Fichiers livrés dans ton espace, révisions incluses." },
];

// FAQ du site des services (mix.swell-audio.fr).
export const faq = [
  {
    q: "Comment se passe une prise de voix à distance ?",
    a: "On se connecte en visio, tu enregistres chez toi pendant que je t'écoute et te guide en direct. Je récupère les pistes et je m'occupe du reste.",
  },
  {
    q: "Quels fichiers dois-je envoyer pour un mix ?",
    a: "Les pistes séparées (stems) en WAV, sans effets sur le master, et une référence si tu en as une.",
  },
  {
    q: "Comment fonctionne l'installation de plugins à distance ?",
    a: "On prend un créneau, tu installes AnyDesk (gratuit) et, avec ton accord, je me connecte à ton ordinateur pour installer et configurer tes plugins.",
  },
];

// FAQ de la page /abonnement (qEn / aEn : version anglaise).
export type FaqItem = { q: string; a: string; qEn?: string; aEn?: string };

export const subscriptionFaq: FaqItem[] = [
  {
    q: "Est-ce que je suis prélevé tous les mois ?",
    a: "Non. Chaque pass est payé une fois, comme une commande. À la fin, rien n'est prélevé : tu reçois un rappel par email et tu choisis de prolonger ou non.",
    qEn: "Do I get charged every month?",
    aEn: "No. Each pass is paid once, like an order. When it ends, nothing is charged: you get a reminder by email and decide whether to extend.",
  },
  {
    q: "Que se passe-t-il à la fin de mon pass ?",
    a: "Tu as quelques jours de marge pour renouveler. Si tu prends un nouveau pass, tes plugins se débloquent tout seuls au prochain lancement, sans rien réinstaller. Sinon, les plugins de l'abonnement s'arrêtent.",
    qEn: "What happens when my pass ends?",
    aEn: "You get a few days' grace to renew. If you take a new pass, your plugins unlock on their own next time you open them, nothing to reinstall. Otherwise, the subscription plugins stop working.",
  },
  {
    q: "Je peux renouveler avant la fin ?",
    a: "Oui. Le nouveau pass s'ajoute à la suite de ton accès en cours : tu ne perds aucun jour.",
    qEn: "Can I renew before it ends?",
    aEn: "Yes. The new pass is added after your current access: you don't lose a single day.",
  },
  {
    q: "Je peux avoir plusieurs formules ?",
    a: "Oui. Tu as accès aux plugins de toutes les formules que tu as en cours. Une nouvelle formule commence dès que son paiement est validé.",
    qEn: "Can I have several plans?",
    aEn: "Yes. You get the plugins of every plan you have running. A new plan starts as soon as its payment is confirmed.",
  },
  {
    q: "Et si j'achète un plugin à l'unité ?",
    a: "Il est à toi pour toujours, abonnement ou pas : sa clé devient définitive.",
    qEn: "What if I buy a plugin on its own?",
    aEn: "It's yours for good, subscription or not: its key becomes permanent.",
  },
  {
    q: "Sur combien d'ordinateurs ?",
    a: "Chaque plugin s'active sur 3 ordinateurs. Tu gères tes ordinateurs depuis ton espace.",
    qEn: "On how many computers?",
    aEn: "Each plugin activates on 3 computers. You manage your computers from your account.",
  },
];

// FAQ de la boutique (swell-audio.fr).
export const shopFaq: FaqItem[] = [
  {
    q: "C'est quoi Swell Audio Desktop ?",
    a: "L'app gratuite pour Mac et Windows qui installe tes plugins en un clic, te prévient quand une nouvelle version sort (avec ce qui change), gère tes licences et tes ordinateurs, et donne accès à la boutique et aux modes d'emploi. Télécharge-la sur swell-audio.fr/app.",
    qEn: "What is Swell Audio Desktop?",
    aEn: "The free app for Mac and Windows that installs your plugins in one click, tells you when a new version is out (and what changed), manages your licences and computers, and gives you the shop and the manuals. Download it at swell-audio.fr/app.",
  },
  {
    q: "Comment j'active un plugin ?",
    a: "Après l'achat, ta clé de licence est dans ton espace et dans l'email de confirmation. Colle-la dans le plugin au premier lancement : internet n'est nécessaire qu'une fois, ensuite il marche hors ligne.",
    qEn: "How do I activate a plugin?",
    aEn: "After buying, your licence key is in your account and in the confirmation email. Paste it into the plugin the first time you open it: you only need internet once, then it works offline.",
  },
  {
    q: "Sur combien d'ordinateurs ?",
    a: "Une licence s'active sur 3 ordinateurs. Pour changer de machine, retire l'ancienne depuis ton espace ou depuis l'onglet Licences de Swell Audio Desktop.",
    qEn: "On how many computers?",
    aEn: "A licence activates on 3 computers. To switch machines, remove the old one from your account or from the Licences tab of Swell Audio Desktop.",
  },
  {
    q: "Je peux essayer avant d'acheter ?",
    a: "Oui, quand le plugin le propose : bouton « Essayer » sur sa fiche, avec un compte gratuit. Si tu l'achètes ensuite, ta clé d'essai devient définitive.",
    qEn: "Can I try before buying?",
    aEn: "Yes, when the plugin offers it: hit “Try free” on its page, with a free account. If you buy it afterwards, your trial key becomes permanent.",
  },
  {
    q: "Quels logiciels sont compatibles ?",
    a: "VST3 sur Windows et Mac, AU sur Mac (Logic Pro), et une version Standalone pour les instruments. FL Studio, Ableton Live, Logic Pro, Studio One, Cubase, Reaper…",
    qEn: "Which DAWs are supported?",
    aEn: "VST3 on Windows and Mac, AU on Mac (Logic Pro), plus a Standalone version for the instruments. FL Studio, Ableton Live, Logic Pro, Studio One, Cubase, Reaper…",
  },
  {
    q: "Les sons sont-ils libres de droits ?",
    a: "Oui, tous les sons de la boutique sont utilisables dans tes productions commerciales.",
    qEn: "Are the sounds royalty-free?",
    aEn: "Yes, every sound in the shop can be used in your commercial productions.",
  },
];
