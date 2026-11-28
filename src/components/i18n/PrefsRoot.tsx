import { getPrefs } from "@/lib/i18n-server";
import { PrefsProvider } from "./Prefs";

/** Lit la langue et la devise de la requête et les passe aux composants clients. */
export async function PrefsRoot({ children }: { children: React.ReactNode }) {
  return <PrefsProvider value={await getPrefs()}>{children}</PrefsProvider>;
}
