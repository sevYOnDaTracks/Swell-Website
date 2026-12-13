/**
 * Fond du premier écran : une boucle vidéo des plugins Swell en action (boutons tournés à la souris,
 * presets qui changent), montée à partir des vidéos de démo des plugins. Muette, en boucle,
 * assombrie pour que le texte reste lisible ; l'image fixe suffit si le visiteur réduit les animations.
 */
export function HeroMotion() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[url(/hero/plugins-loop.jpg)] bg-cover bg-center" aria-hidden>
      <video
        className="hero-video absolute inset-0 h-full w-full scale-105 object-cover opacity-90"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        poster="/hero/plugins-loop.jpg"
      >
        <source src="/hero/plugins-loop.webm" type="video/webm" />
        <source src="/hero/plugins-loop.mp4" type="video/mp4" />
      </video>
      {/* Lisibilité : noir sous le texte à gauche, la vidéo bien visible à droite. */}
      <div className="absolute inset-0 bg-[#050505]/60 lg:bg-transparent lg:bg-gradient-to-r lg:from-[#050505] lg:from-22% lg:via-[#050505]/55 lg:via-48% lg:to-[#050505]/0" />
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#050505] to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#050505] to-transparent" />
    </div>
  );
}
