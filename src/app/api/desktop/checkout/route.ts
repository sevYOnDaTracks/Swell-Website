import { placeOrder } from "@/lib/checkout";
import { desktopUser, getDesktopCheckout } from "@/lib/desktop";
import type { PayMethod } from "@/lib/payments";
import { hasConfirmedEmail } from "@/lib/session";

const METHODS: PayMethod[] = ["paypal", "wero", "transfer", "wave", "orange_money"];
const unauthorized = () => Response.json({ error: "unauthorized", message: "Reconnecte-toi dans l'app." }, { status: 401 });

// GET → { methods, orders } : moyens de paiement ouverts et commandes en attente du client.
export async function GET(request: Request) {
  const user = await desktopUser(request);
  if (!user) return unauthorized();
  return Response.json(await getDesktopCheckout(user.id), { headers: { "Cache-Control": "private, no-store" } });
}

// POST { productIds, method, promoCode?, waivedWithdrawal } → commande, mêmes règles que le panier du site.
export async function POST(request: Request) {
  const user = await desktopUser(request);
  if (!user) return unauthorized();
  if (!hasConfirmedEmail(user)) {
    return Response.json({ error: "email_unverified", message: "Confirme ton adresse email pour commander." }, { status: 403 });
  }
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "bad_request", message: "Requête invalide." }, { status: 400 });
  }
  const productIds = Array.isArray(body.productIds) ? body.productIds.filter((x): x is string => typeof x === "string") : [];
  // Sans moyen de paiement : seuls les gratuits (ou un code à 100 %) passent, placeOrder refuse le reste.
  const method = METHODS.find((m) => m === body.method);
  if (!method && typeof body.method === "string" && body.method !== "") {
    return Response.json({ error: "bad_request", message: "Choisis un moyen de paiement." }, { status: 400 });
  }

  const result = await placeOrder(
    user,
    {
      productIds,
      method: method ?? ("none" as PayMethod),
      waivedWithdrawal: body.waivedWithdrawal === true,
      promoCode: typeof body.promoCode === "string" ? body.promoCode.slice(0, 40) : undefined,
    },
    "fr",
    "/desktop",
  );
  if ("error" in result) return Response.json({ error: "checkout", message: result.error }, { status: 400 });
  if (!("ok" in result)) return Response.json({ error: "email_unverified", message: "Confirme ton adresse email pour commander." }, { status: 403 });
  return Response.json({ orderId: result.orderId ?? null, ...(await getDesktopCheckout(user.id)) });
}
