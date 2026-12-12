import { desktopUser, getDesktopLibrary } from "@/lib/desktop";

// GET → { account, plugins }. Sans jeton (ou jeton révoqué) : le catalogue seul, account = null.
export async function GET(request: Request) {
  const account = await desktopUser(request);
  const plugins = await getDesktopLibrary(account);
  return Response.json(
    {
      account: account ? { name: account.name, email: account.email, emailVerified: account.emailVerified || account.role === "admin" } : null,
      plugins,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
