import { SHOP_URL } from "@/lib/sites";
import { LegalPage, Section } from "@/components/legal/LegalPage";
import { legal } from "@/lib/legal";
import { StatsOptOut } from "@/components/analytics/StatsOptOut";

export const metadata = { title: "Politique de confidentialité — Swell", alternates: { canonical: `${SHOP_URL}/confidentialite` } };

export default function ConfidentialitePage() {
  return (
    <LegalPage title="Politique de confidentialité">
      <Section title="Responsable du traitement">
        <p>
          {legal.owner}, {legal.address} — {legal.email}.
        </p>
      </Section>

      <Section title="Données collectées">
        <ul className="list-disc space-y-1 pl-5">
          <li>Compte : nom ou nom d&apos;artiste, adresse email, mot de passe (stocké chiffré, jamais lisible).</li>
          <li>Connexion avec Google : nom, email et photo de profil transmis par Google.</li>
          <li>Profil (facultatif) : numéro de téléphone, date de naissance et photo de profil, modifiables ou supprimables à tout moment depuis « Mon profil ».</li>
          <li>Réservations : service, date, créneau et message laissé lors de la réservation.</li>
          <li>Achats et abonnements : produits achetés, formules, essais, clés de licence et historique de téléchargement.</li>
          <li>
            Licences : nom et identifiant technique des ordinateurs où un plugin est activé (pour respecter le nombre d&apos;ordinateurs
            autorisés et l&apos;essai gratuit unique).
          </li>
          <li>
            Swell Audio Desktop : nom de l&apos;ordinateur connecté, date de dernière utilisation, et un jeton de connexion dont seule
            l&apos;empreinte est gardée. Tu peux déconnecter l&apos;app depuis l&apos;app ; changer ton mot de passe la déconnecte partout.
          </li>
          <li>Données techniques : adresse IP et navigateur, utilisés pour la sécurité des connexions.</li>
        </ul>
      </Section>

      <Section title="Pourquoi et sur quelle base">
        <ul className="list-disc space-y-1 pl-5">
          <li>Gérer ton compte, tes réservations et tes achats (exécution du contrat).</li>
          <li>T&apos;envoyer les emails liés à ton compte : confirmations, rappels, mot de passe (exécution du contrat).</li>
          <li>
            T&apos;envoyer les nouveautés et les promos Swell : si tu l&apos;as accepté (inscription ou profil), ou si tu es déjà client pour des
            produits similaires (intérêt légitime). Chaque email contient un lien de désinscription en un clic, et tu peux changer ton choix dans
            ton profil à tout moment.
          </li>
          <li>Sécuriser le site et prévenir les abus (intérêt légitime).</li>
          <li>Mesurer l&apos;audience du site de façon anonyme, pour l&apos;améliorer (intérêt légitime, voir « Mesure d&apos;audience »).</li>
          <li>Respecter nos obligations comptables et fiscales (obligation légale).</li>
        </ul>
        <p>Aucune donnée n&apos;est vendue ni utilisée à des fins publicitaires.</p>
      </Section>

      <Section title="Durée de conservation">
        <p>
          Les données du compte sont conservées tant que le compte est actif, puis supprimées après 3 ans sans connexion.
          Les données de facturation sont conservées 10 ans, comme l&apos;exige la loi.
        </p>
      </Section>

      <Section title="Qui y a accès">
        <p>Seul {legal.brand} accède à tes données, ainsi que les prestataires techniques nécessaires au service :</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>{legal.host.name} : hébergement du site et des données (serveur situé en France).</li>
          <li>Resend : envoi des emails (peut impliquer un transfert hors UE, encadré par des clauses contractuelles types).</li>
          <li>Google : uniquement si tu choisis la connexion avec Google.</li>
          <li>YouTube : uniquement si tu lances une vidéo YouTube sur une fiche produit. Rien n&apos;est chargé depuis YouTube avant ce clic.</li>
          <li>Prestataires de paiement (PayPal et autres moyens proposés à la commande) : paiement sécurisé, sans accès de {legal.brand} à tes données bancaires.</li>
        </ul>
      </Section>

      <Section title="Cookies">
        <p>
          Le site n&apos;utilise qu&apos;un cookie strictement nécessaire : celui qui te garde connecté à ton compte. Aucun
          cookie publicitaire ou de mesure d&apos;audience n&apos;est déposé, c&apos;est pourquoi aucun bandeau de
          consentement n&apos;est affiché.
        </p>
      </Section>

      <Section title="Mesure d'audience">
        <p>
          Pour savoir combien de personnes visitent le site, d&apos;où elles arrivent et quelles pages elles regardent,
          {" "}{legal.brand} utilise sa propre mesure d&apos;audience, hébergée sur son serveur. Elle ne dépose aucun cookie
          et n&apos;enregistre pas ton adresse IP : une visite est reconnue seulement le temps d&apos;une journée, par une
          empreinte brouillée qui ne permet pas de t&apos;identifier ni de te suivre sur d&apos;autres sites. Les données
          servent uniquement à des statistiques, ne sont transmises à personne et sont effacées au bout de 13 mois.
        </p>
        <p className="mt-3">
          Tu peux refuser d&apos;être compté. Ton choix est gardé dans ce navigateur. Si ton navigateur envoie le signal
          « Global Privacy Control » ou « Ne pas me pister », tes visites ne sont jamais comptées.
        </p>
        <StatsOptOut />
      </Section>

      <Section title="Tes droits">
        <p>
          Tu peux accéder à tes données, les rectifier, les supprimer, t&apos;opposer à leur traitement ou demander leur
          portabilité en écrivant à {legal.email}. Tu peux aussi introduire une réclamation auprès de la CNIL (www.cnil.fr).
        </p>
      </Section>
    </LegalPage>
  );
}
