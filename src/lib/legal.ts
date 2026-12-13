// Informations légales affichées dans les mentions légales, les CGV et la
// politique de confidentialité. Une valeur vide n'est pas affichée.
// À faire valider par un comptable ou un juriste.

export const legal = {
  brand: "Swell Audio",
  site: "swell-audio.fr",
  owner: "Swell Audio",
  // Vide = ligne non affichée (activité en indépendant, sans statut ni SIRET pour l'instant).
  status: "",
  siret: "",
  address: "Paris, Île-de-France, France",
  email: "contact@swell-audio.fr",
  phone: "",
  vat: "",
  host: {
    name: "Hostinger International Ltd",
    address: "61 Lordou Vironos Street, 6023 Larnaca, Chypre",
    site: "www.hostinger.fr",
  },
  // Délai pour annuler une session sans frais.
  cancellationNotice: "24 heures",
  // Médiateur de la consommation (obligatoire pour vendre à des particuliers).
  mediator: "",
  lastUpdate: "6 novembre 2026",
};

export const isTodo = (value: string) => value.startsWith("TODO");
