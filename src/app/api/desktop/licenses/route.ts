import { desktopUser, getDesktopLicenses } from "@/lib/desktop";

// GET → { licenses, subscription } : clés, ordinateurs activés et abonnement du client.
export async function GET(request: Request) {
  const user = await desktopUser(request);
  if (!user) return Response.json({ error: "unauthorized", message: "Reconnecte-toi dans l'app." }, { status: 401 });
  return Response.json(await getDesktopLicenses(user.id), { headers: { "Cache-Control": "private, no-store" } });
}
