/**
 * Fond animé du premier écran (l'app Swell Audio Desktop), dans la charte noir et blanc :
 * ondes sonores qui défilent, halos qui dérivent lentement, grille discrète.
 * Tout en CSS/SVG (aucun JavaScript), coupé si le visiteur a demandé moins d'animations.
 */

const WIDTH = 2400; // deux fois la largeur d'un motif : on décale de la moitié pour boucler sans saut
const PERIOD = 300; // 1200 / 300 = 4 périodes par moitié : la boucle tombe juste

/** Onde sinusoïdale dont l'amplitude respire le long de la ligne (comme un signal audio). */
function wavePath(amp: number, phase: number, mid: number) {
  const pts: string[] = [];
  for (let x = 0; x <= WIDTH; x += 12) {
    const env = 0.55 + 0.45 * Math.sin((x / 1200) * Math.PI * 2 + phase);
    const y = mid + Math.sin((x / PERIOD) * Math.PI * 2 + phase) * amp * env;
    pts.push(`${x === 0 ? "M" : "L"}${x} ${y.toFixed(1)}`);
  }
  return pts.join(" ");
}

const WAVES = [
  { amp: 80, phase: 0, mid: 300, opacity: 0.45, width: 1.6, duration: 26 },
  { amp: 52, phase: 1.3, mid: 320, opacity: 0.28, width: 1.2, duration: 34 },
  { amp: 110, phase: 2.4, mid: 290, opacity: 0.18, width: 1.1, duration: 44 },
  { amp: 30, phase: 3.6, mid: 310, opacity: 0.35, width: 1, duration: 20 },
  { amp: 140, phase: 4.7, mid: 300, opacity: 0.1, width: 1, duration: 52 },
];

export function HeroMotion() {
  return (
    <div className="hero-motion pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden>
      {/* Grille discrète, effacée vers les bords */}
      <div className="hero-grid absolute inset-0" />

      {/* Halos blancs qui dérivent */}
      <div className="hero-orb hero-orb-a" />
      <div className="hero-orb hero-orb-b" />
      <div className="hero-orb hero-orb-c" />

      {/* Ondes sonores qui défilent */}
      <svg className="absolute top-1/2 left-0 h-[600px] w-[200%] -translate-y-1/2" viewBox={`0 0 ${WIDTH} 600`} preserveAspectRatio="none">
        <defs>
          <linearGradient id="hero-wave-fade" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0.2" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        {WAVES.map((w, i) => (
          <g key={i} className="hero-wave" style={{ animationDuration: `${w.duration}s`, animationDirection: i % 2 ? "reverse" : "normal" }}>
            <path
              d={wavePath(w.amp, w.phase, w.mid)}
              fill="none"
              stroke="url(#hero-wave-fade)"
              strokeOpacity={w.opacity}
              strokeWidth={w.width}
              vectorEffect="non-scaling-stroke"
            />
          </g>
        ))}
      </svg>

      {/* Fondu vers le noir en bas, pour enchaîner avec la section suivante */}
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[#050505]" />
    </div>
  );
}
