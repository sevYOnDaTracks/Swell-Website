import { Navbar } from "@/components/landing/Navbar";
import { Faq } from "@/components/landing/Faq";
import { Footer } from "@/components/landing/Footer";
import { T } from "@/components/i18n/Prefs";
import { shopFaq } from "@/lib/content";
import { AnnouncementBar } from "./AnnouncementBar";
import { CampaignHero } from "./CampaignHero";
import { HomeDesktopApp } from "./HomeDesktopApp";
import { HomeFacts } from "./HomeFacts";
import { HomeHero } from "./HomeHero";
import { HomePlugins } from "./HomePlugins";
import { HomeSubscriptions } from "./HomeSubscriptions";
import { VoiceHero } from "./VoiceHero";

/**
 * Accueil de swell-audio.fr : une voix à écouter sans puis avec Swell Lead, les annonces (Admin → Accueil), les faits en bref, la bannière promo,
 * les plugins à écouter, les abonnements, l'app Swell Audio Desktop, puis la FAQ.
 */
export function ShopHome() {
  return (
    <>
      <AnnouncementBar />
      <Navbar site="shop" />
      <main className="flex-1">
        <h1 className="sr-only">
          <T fr="Swell Audio — plugins VST3 et AU pour beatmakers" en="Swell Audio — VST3 and AU plugins for beatmakers" />
        </h1>
        <VoiceHero />
        <HomeHero />
        <HomeFacts />
        <CampaignHero />
        <HomePlugins />
        <HomeSubscriptions />
        <HomeDesktopApp />
        <Faq items={shopFaq} />
      </main>
      <Footer site="shop" />
    </>
  );
}
