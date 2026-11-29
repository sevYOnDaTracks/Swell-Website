import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { CURRENCY_COOKIE, detectPrefs, LANG_COOKIE, PREFS_MAX_AGE } from "@/lib/i18n";
import { isMixHost, matchesPath, MIX_ONLY_PATHS, MIX_URL, SHOP_ONLY_PATHS, SHOP_URL } from "@/lib/sites";

const PROTECTED = ["/compte", "/admin", "/reserver"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const mix = isMixHost(request.headers.get("host"));

  // 1. Le bon site selon l'adresse. Les redirections utilisent les adresses publiques :
  //    derrière Nginx, request.url pointe vers le serveur interne.
  if (mix) {
    if (matchesPath(pathname, SHOP_ONLY_PATHS)) return NextResponse.redirect(`${SHOP_URL}${pathname}${search}`);
  } else {
    if (pathname === "/mix") return NextResponse.redirect(`${MIX_URL}/${search}`); // ancienne adresse
    if (matchesPath(pathname, MIX_ONLY_PATHS)) return NextResponse.redirect(`${MIX_URL}${pathname}${search}`);
  }

  // 2. Vérification rapide (présence du cookie) : la vraie vérification de session
  //    et du rôle se fait côté serveur dans src/lib/session.ts.
  if (matchesPath(pathname, PROTECTED) && !getSessionCookie(request)) {
    // Qui réserve sans session est le plus souvent un nouveau visiteur : on l'envoie
    // vers l'inscription, qui propose aussi la connexion et garde la destination.
    const entry = pathname.startsWith("/reserver") ? "/inscription" : "/connexion";
    const url = new URL(entry, mix ? MIX_URL : SHOP_URL);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return rememberPrefs(request, migrateSessionCookie(request, NextResponse.next()));
}

// Première visite : langue et devise devinées à partir du navigateur (src/lib/i18n.ts), gardées en cookie
// pour que la page et le navigateur voient les mêmes. Un cookie déjà là (choix du visiteur) n'est jamais remplacé.
function rememberPrefs(request: NextRequest, response: NextResponse) {
  if (request.cookies.has(LANG_COOKIE) && request.cookies.has(CURRENCY_COOKIE)) return response;
  const guess = detectPrefs({
    acceptLanguage: request.headers.get("accept-language"),
    userAgent: request.headers.get("user-agent"),
    country: request.headers.get("cf-ipcountry") ?? request.headers.get("x-country-code"),
  });
  const host = request.headers.get("host") ?? "";
  const domain = host.endsWith("swell-audio.fr") ? "; Domain=swell-audio.fr" : "";
  const attrs = `Path=/; Max-Age=${PREFS_MAX_AGE}; SameSite=Lax${domain}`;
  if (!request.cookies.has(LANG_COOKIE)) response.headers.append("Set-Cookie", `${LANG_COOKIE}=${guess.lang}; ${attrs}`);
  if (!request.cookies.has(CURRENCY_COOKIE)) response.headers.append("Set-Cookie", `${CURRENCY_COOKIE}=${guess.currency}; ${attrs}`);
  return response;
}

// Connexions ouvertes avant le passage à deux adresses : leur cookie ne vaut que pour swell-audio.fr,
// donc mix.swell-audio.fr les voit déconnectées. À la première visite sur swell-audio.fr, le cookie est
// reposé pour tout le domaine (et l'ancien effacé, sinon la déconnexion ne le retirerait pas).
const SESSION_COOKIE = "__Secure-better-auth.session_token";
const MIGRATED = "swell_sso";

function migrateSessionCookie(request: NextRequest, response: NextResponse) {
  const host = request.headers.get("host") ?? "";
  if (host !== "swell-audio.fr" || request.cookies.has(MIGRATED)) return response;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return response;
  const shared = "Domain=swell-audio.fr; Path=/; Secure; SameSite=Lax";
  response.headers.append("Set-Cookie", `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
  response.headers.append("Set-Cookie", `${SESSION_COOKIE}=${encodeURIComponent(token)}; Max-Age=604800; HttpOnly; ${shared}`);
  response.headers.append("Set-Cookie", `${MIGRATED}=1; Max-Age=31536000; ${shared}`);
  return response;
}

export const config = {
  // Toutes les pages, sauf l'API, les fichiers de Next, les médias et les fichiers statiques.
  matcher: ["/((?!api|_next|media|.*\\..*).*)"],
};
