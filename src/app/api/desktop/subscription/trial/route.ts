import { after } from "next/server";
import { desktopUser } from "@/lib/desktop";
import { hasConfirmedEmail } from "@/lib/session";
import { getSubscriptionSettings, startSubscriptionTrial } from "@/lib/subscriptions";
import { sendTrialStartedEmail } from "@/lib/trial-email";

// POST → lance l'essai gratuit de l'abonnement depuis l'app (mêmes règles et même email que /abonnement).
export async function POST(request: Request) {
  const user = await desktopUser(request);
  if (!user) return Response.json({ error: "unauthorized", message: "Reconnecte-toi dans l'app." }, { status: 401 });
  if (!hasConfirmedEmail(user)) return Response.json({ error: "email_unverified", message: "Confirme ton adresse email pour lancer l'essai." }, { status: 403 });
  const result = await startSubscriptionTrial(user.id);
  if ("error" in result) return Response.json({ error: "trial", message: result.error }, { status: 400 });
  const settings = await getSubscriptionSettings();
  after(() => sendTrialStartedEmail(user.email, result.formula, result.endsAt, settings.trialDays, "fr"));
  return Response.json({ ok: true, endsAt: result.endsAt.toISOString(), formula: result.formula.name });
}
