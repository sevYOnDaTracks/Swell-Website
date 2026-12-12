import { desktopUser, getDesktopLibrary } from "@/lib/desktop";

// GET → { account, plugins, sounds }. Sans jeton (ou jeton révoqué) : le catalogue seul, account = null.
export async function GET(request: Request) {
  const account = await desktopUser(request);
  const items = await getDesktopLibrary(account);
  // « plugins » ne contient que les VST (ce que lit l'app 0.1.0) ; les sons sont à part.
  const plugins = items.filter((p) => p.type === "vst");
  const sounds = items.filter((p) => p.type !== "vst");
  return Response.json(
    {
      account: account ? { name: account.name, email: account.email, emailVerified: account.emailVerified || account.role === "admin" } : null,
      plugins,
      sounds,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
