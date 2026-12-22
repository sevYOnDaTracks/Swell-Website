"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ArrowRight, Loader2, MessageCircle, Piano, RotateCcw, SendHorizontal, X } from "lucide-react";
import { getAssistantContext } from "@/app/actions/assistant";
import { submitSupportTicket } from "@/app/actions/support";
import { useLang, useMoney, useT } from "@/components/i18n/Prefs";
import { answer, startChips, type AssistantCatalogItem, type AssistantContext, type AssistantLink, type Intent } from "@/lib/assistant";
import { authClient } from "@/lib/auth-client";
import { mediaUrl, productPath, productTypeLabel } from "@/lib/shop-format";
import { SUPPORT_SUBJECTS } from "@/lib/support-format";
import type { ProductType, SupportSubject } from "@/db/schema";

// Bulle d'aide en bas à droite : questions fréquentes, recherche dans le catalogue et passage au support.
// Les réponses sont calculées dans le navigateur (src/lib/assistant.ts) : aucun service extérieur.

type Message = {
  id: number;
  from: "user" | "bot";
  text: string;
  links?: AssistantLink[];
  products?: AssistantCatalogItem[];
  support?: boolean;
  query?: string;
  /** Sujet de support deviné d'après la question, pour pré-remplir le formulaire. */
  intent?: string;
  /** Confirmation d'envoi d'un ticket. */
  ticketSent?: boolean;
};

const STORAGE = "swell-assistant-v1";
const HIDDEN_PATHS = ["/admin", "/desktop"];

// Sujet du ticket selon la question reconnue.
const SUBJECT_FOR: Record<string, SupportSubject> = {
  activate: "licence",
  computers: "licence",
  install: "plugin",
  bug: "plugin",
  daw: "avant-achat",
  trial: "avant-achat",
  payment: "paiement",
  order: "paiement",
  subscription: "abonnement",
};

const field =
  "block w-full rounded-lg border border-white/10 bg-background/60 px-3 py-2 text-sm outline-none transition-colors placeholder:text-muted focus:border-white/50 [color-scheme:dark]";

export function Assistant() {
  const pathname = usePathname();
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [tucked, setTucked] = useState(false);
  const [ctx, setCtx] = useState<AssistantContext | null>(null);
  const [failed, setFailed] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [ticket, setTicket] = useState(false);
  const loading = useRef(false);
  const restored = useRef(false);
  const loadedLang = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const typeLabel = (type: string) => productTypeLabel(type as ProductType, lang) ?? type;

  // Conversation gardée le temps de l'onglet (rechargement, changement de page).
  useEffect(() => {
    if (!restored.current) return;
    try {
      sessionStorage.setItem(STORAGE, JSON.stringify(messages.slice(-40)));
    } catch {}
  }, [messages]);

  function toggle() {
    if (!open) {
      if (!restored.current) {
        restored.current = true;
        try {
          const saved = sessionStorage.getItem(STORAGE);
          if (saved) setMessages(JSON.parse(saved));
        } catch {}
      }
      // Catalogue et réglages : à la première ouverture, et à nouveau si la langue a changé.
      if ((!ctx || loadedLang.current !== lang) && !loading.current) {
        loading.current = true;
        setFailed(false);
        getAssistantContext()
          .then((c) => {
            loadedLang.current = lang;
            setCtx(c);
          })
          .catch(() => setFailed(true))
          .finally(() => (loading.current = false));
      }
    }
    setOpen(!open);
  }

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open, ticket]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, ticket, ctx]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Sur téléphone, la bulle s'efface quand on descend (elle couvrait les boutons) et revient dès qu'on remonte.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y < 80) setTucked(false);
      else if (Math.abs(y - last) < 8) return;
      else setTucked(y > last);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (HIDDEN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;

  const push = (...items: Omit<Message, "id">[]) =>
    setMessages((list) => [...list, ...items.map((m, i) => ({ ...m, id: Date.now() + i }))]);

  function ask(text: string) {
    const question = text.trim();
    if (!question || !ctx) return;
    setInput("");
    setTicket(false);
    push({ from: "user", text: question }, { from: "bot", ...answer(question, ctx, lang, t, typeLabel) });
  }

  function pick(intent: Intent) {
    if (!ctx) return;
    setTicket(false);
    push(
      { from: "user", text: intent.chip?.(t) ?? "" },
      { from: "bot", text: intent.answer(t, ctx, lang), links: intent.links?.(t), support: intent.offerSupport, intent: intent.id },
    );
  }

  function restart() {
    setMessages([]);
    setTicket(false);
    setInput("");
  }

  // Sur téléphone, la bulle couvre la page : on la ferme en suivant un lien.
  const followLink = () => {
    if (window.matchMedia("(max-width: 639px)").matches) setOpen(false);
  };

  // Le ticket reprend la dernière question (et son sujet, s'il a été reconnu).
  const lastBot = [...messages].reverse().find((m) => m.from === "bot" && !m.ticketSent);
  const lastIntent = lastBot?.intent;
  const userText = [...messages].reverse().find((m) => m.from === "user")?.text ?? "";

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label={t("Assistant Swell", "Swell assistant")}
          className="fixed inset-x-2 top-16 bottom-2 z-50 flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-surface shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] sm:inset-auto sm:right-6 sm:bottom-24 sm:h-[min(600px,calc(100dvh-8rem))] sm:w-[380px]"
        >
          <header className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-black">
              <Image src="/swell-mark.png" alt="" width={20} height={20} className="h-5 w-5 object-contain invert" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{t("Assistant Swell", "Swell assistant")}</span>
              <span className="block truncate text-xs text-muted">{t("Réponses instantanées · l'équipe prend le relais", "Instant answers · the team takes over")}</span>
            </span>
            {messages.length > 0 && (
              <button type="button" onClick={restart} aria-label={t("Recommencer", "Start over")} title={t("Recommencer", "Start over")} className="rounded-md p-1.5 text-muted hover:bg-white/10 hover:text-foreground">
                <RotateCcw size={16} />
              </button>
            )}
            <button type="button" onClick={() => setOpen(false)} aria-label={t("Fermer l'assistant", "Close the assistant")} className="rounded-md p-1.5 text-muted hover:bg-white/10 hover:text-foreground">
              <X size={18} />
            </button>
          </header>

          <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            <Bubble from="bot">
              {t(
                "Salut ! Je réponds tout de suite aux questions sur les plugins, l'installation, les licences et le paiement. Pour le reste, je transmets à l'équipe.",
                "Hi! I answer questions about plugins, installation, licences and payment right away. For anything else, I'll pass you to the team.",
              )}
            </Bubble>

            {!ctx && !failed && (
              <p className="flex items-center gap-2 text-sm text-muted">
                <Loader2 size={14} className="animate-spin" /> {t("Chargement", "Loading")}
              </p>
            )}
            {failed && (
              <p className="text-sm text-muted">
                {t("Impossible de charger l'assistant. ", "Couldn't load the assistant. ")}
                <Link href="/support" onClick={followLink} className="underline underline-offset-4 hover:text-foreground">
                  {t("Écrire au support", "Write to support")}
                </Link>
              </p>
            )}

            {ctx && messages.length === 0 && (
              <div className="flex flex-wrap gap-2">
                {startChips(ctx.site).map((intent) => (
                  <button
                    key={intent.id}
                    type="button"
                    onClick={() => pick(intent)}
                    className="rounded-full border border-white/15 px-3 py-1.5 text-xs transition-colors hover:border-white/40 hover:bg-white/[0.06]"
                  >
                    {intent.chip?.(t)}
                  </button>
                ))}
              </div>
            )}

            {messages.map((m) =>
              m.from === "user" ? (
                <Bubble key={m.id} from="user">
                  {m.text}
                </Bubble>
              ) : (
                <div key={m.id} className="space-y-2">
                  <Bubble from="bot">{m.text}</Bubble>
                  {m.products && m.products.length > 0 && (
                    <ul className="space-y-1.5">
                      {m.products.map((p) => (
                        <li key={p.id}>
                          <ProductRow p={p} typeLabel={typeLabel} onClick={followLink} />
                        </li>
                      ))}
                    </ul>
                  )}
                  {(m.links?.length || m.query) && (
                    <div className="flex flex-col items-start gap-1">
                      {m.links?.map((l) => (
                        <Link key={l.href} href={l.href} onClick={followLink} className="inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline">
                          {l.label} <ArrowRight size={14} />
                        </Link>
                      ))}
                      {m.query && ctx && (
                        <Link
                          href={`${ctx.site === "mix" ? "/instrumentales" : "/boutique"}?q=${encodeURIComponent(m.query)}`}
                          onClick={followLink}
                          className="inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"
                        >
                          {t("Voir tous les résultats", "See all results")} <ArrowRight size={14} />
                        </Link>
                      )}
                    </div>
                  )}
                  {m.support && <SupportButtons whatsapp={ctx?.whatsapp ?? ""} onTicket={() => setTicket(true)} />}
                </div>
              ),
            )}

            {ticket && (
              <TicketForm
                defaultSubject={(lastIntent && SUBJECT_FOR[lastIntent]) || "autre"}
                defaultBody={userText}
                onCancel={() => setTicket(false)}
                onSent={(reply) => {
                  setTicket(false);
                  push({ from: "bot", ...reply });
                }}
              />
            )}
          </div>

          {!ticket && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask(input);
              }}
              className="flex items-center gap-2 border-t border-white/10 p-3"
            >
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={300}
                disabled={!ctx}
                placeholder={t("Pose ta question…", "Ask your question…")}
                aria-label={t("Ta question", "Your question")}
                className="h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-background/60 px-3 text-sm outline-none placeholder:text-muted focus:border-white/40 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!ctx || !input.trim()}
                aria-label={t("Envoyer", "Send")}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-black transition-opacity disabled:opacity-30"
              >
                <SendHorizontal size={17} />
              </button>
            </form>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={toggle}
        aria-label={open ? t("Fermer l'assistant", "Close the assistant") : t("Besoin d'aide ? Ouvrir l'assistant", "Need help? Open the assistant")}
        aria-expanded={open}
        className={`fixed right-4 bottom-4 z-50 h-14 w-14 items-center justify-center rounded-full bg-white text-black shadow-[0_10px_40px_-10px_rgba(0,0,0,0.9)] ring-1 ring-black/10 transition-[transform,opacity,visibility] hover:scale-105 sm:right-6 sm:bottom-6 ${open ? "hidden sm:flex" : "flex"} ${tucked && !open ? "max-sm:invisible max-sm:translate-y-20 max-sm:opacity-0" : ""}`}
      >
        {open ? <X size={22} /> : <MessageCircle size={24} />}
      </button>
    </>
  );
}

function Bubble({ from, children }: { from: "user" | "bot"; children: React.ReactNode }) {
  return (
    <div className={`flex ${from === "user" ? "justify-end" : "justify-start"}`}>
      <p
        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
          from === "user" ? "rounded-br-md bg-white text-black" : "rounded-bl-md bg-surface-2 text-foreground"
        }`}
      >
        {children}
      </p>
    </div>
  );
}

function ProductRow({ p, typeLabel, onClick }: { p: AssistantCatalogItem; typeLabel: (type: string) => string; onClick: () => void }) {
  const money = useMoney();
  return (
    <Link href={productPath(p)} onClick={onClick} className="flex items-center gap-3 rounded-xl border border-white/10 p-2 transition-colors hover:border-white/30 hover:bg-white/[0.04]">
      <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-surface-2">
        {p.coverFile ? (
          <Image src={mediaUrl(p.coverFile)} alt="" fill sizes="44px" unoptimized className="object-cover" />
        ) : (
          <Piano size={16} className="absolute inset-0 m-auto text-white/50" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{p.name}</span>
        <span className="block truncate text-xs text-muted">{p.shortDescription || typeLabel(p.type)}</span>
      </span>
      <span className="shrink-0 text-right text-sm tabular-nums">
        <span className="block font-semibold">{p.priceCents ? money.format(p.priceCents) : "—"}</span>
        {p.compareAtCents && <s className="block text-xs text-muted">{money.format(p.compareAtCents)}</s>}
      </span>
    </Link>
  );
}

function SupportButtons({ whatsapp, onTicket }: { whatsapp: string; onTicket: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={onTicket} className="rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-black transition-opacity hover:opacity-90">
        {t("Écrire au support", "Write to support")}
      </button>
      {whatsapp && (
        <a
          href={`https://wa.me/${whatsapp}`}
          target="_blank"
          rel="noopener"
          className="rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-medium transition-colors hover:border-white/40"
        >
          WhatsApp
        </a>
      )}
    </div>
  );
}

function TicketForm({
  defaultSubject,
  defaultBody,
  onCancel,
  onSent,
}: {
  defaultSubject: SupportSubject;
  defaultBody: string;
  onCancel: () => void;
  onSent: (reply: Omit<Message, "id" | "from">) => void;
}) {
  const t = useT();
  const lang = useLang();
  const { data: session } = authClient.useSession();
  const viewer = session?.user ?? null;
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const subjects = useMemo(() => SUPPORT_SUBJECTS.map((s) => ({ value: s.value, label: lang === "en" ? s.labelEn : s.label })), [lang]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setError("");
        start(async () => {
          const res = await submitSupportTicket(form);
          if ("error" in res) return setError(res.error);
          onSent({
            ticketSent: true,
            text: viewer
              ? t(
                  `C'est envoyé ! Référence ${res.reference}. Tu recevras la réponse par email et dans ton espace.`,
                  `Sent! Reference ${res.reference}. You'll get the reply by email and in your account.`,
                )
              : t(`C'est envoyé ! Référence ${res.reference}. Tu recevras la réponse par email.`, `Sent! Reference ${res.reference}. You'll get the reply by email.`),
            links: [
              {
                label: t("Suivre ma demande", "Follow my request"),
                href: viewer ? "/compte/support" : `/support/suivi/${res.reference}?t=${res.token}`,
              },
            ],
          });
        });
      }}
      className="space-y-2.5 rounded-xl border border-white/10 bg-background/40 p-3"
    >
      <p className="text-sm font-medium">{t("Écrire à l'équipe Swell", "Write to the Swell team")}</p>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {viewer ? (
        <p className="text-xs text-muted">{t(`Réponse envoyée à ${viewer.email}`, `Reply sent to ${viewer.email}`)}</p>
      ) : (
        <>
          <input name="name" required maxLength={80} autoComplete="name" placeholder={t("Ton nom", "Your name")} aria-label={t("Ton nom", "Your name")} className={field} />
          <input name="email" type="email" required autoComplete="email" placeholder={t("Ton email (pour la réponse)", "Your email (for the reply)")} aria-label="Email" className={field} />
        </>
      )}
      <select name="subject" defaultValue={defaultSubject} aria-label={t("Sujet", "Topic")} className={field}>
        {subjects.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      <textarea
        name="body"
        required
        minLength={10}
        maxLength={5000}
        rows={4}
        defaultValue={defaultBody}
        placeholder={t("Ton message (système, logiciel, message d'erreur…)", "Your message (system, software, error message…)")}
        aria-label={t("Message", "Message")}
        className={`${field} resize-none`}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg px-3 py-2 text-xs text-muted hover:text-foreground">
          {t("Annuler", "Cancel")}
        </button>
        <button type="submit" disabled={pending} className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-medium text-black disabled:opacity-50">
          {pending && <Loader2 size={13} className="animate-spin" />}
          {t("Envoyer", "Send")}
        </button>
      </div>
    </form>
  );
}
