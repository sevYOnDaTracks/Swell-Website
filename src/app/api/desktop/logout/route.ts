import { desktopUser, revokeDesktopToken } from "@/lib/desktop";

// POST : l'app se déconnecte, son jeton ne sert plus.
export async function POST(request: Request) {
  const account = await desktopUser(request);
  if (account) await revokeDesktopToken(account.tokenId);
  return new Response(null, { status: 204 });
}
