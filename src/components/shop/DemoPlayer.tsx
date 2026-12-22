"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Loader2, Pause, Play } from "lucide-react";
import { useT } from "@/components/i18n/Prefs";
import type { PlayerSound } from "@/lib/product-demo";
import { claimPlayback, releasePlayback } from "./PreviewButton";

// À la première écoute, le plugin s'active tout seul après quelques secondes.
const AUTO_SWITCH = 4;

type Mode = "raw" | "wet";
type Engine = {
  ctx: AudioContext;
  buffers?: Record<Mode, AudioBuffer>;
  sources: AudioBufferSourceNode[];
  gains?: Record<Mode, GainNode>;
  startedAt: number;
};

/** Regroupe les hauteurs quand la place manque (téléphone), en gardant la plus haute. */
function fit(peaks: number[], count: number) {
  if (count >= peaks.length) return peaks;
  return Array.from({ length: count }, (_, i) =>
    Math.max(...peaks.slice(Math.floor((i * peaks.length) / count), Math.max(Math.floor(((i + 1) * peaks.length) / count), Math.floor((i * peaks.length) / count) + 1))),
  );
}

/**
 * Le même passage sans puis avec un plugin. Les deux versions jouent ensemble et l'interrupteur ne
 * change que le volume : la bascule tombe exactement au même endroit de la phrase.
 * Les sons ne sont téléchargés qu'au premier clic sur lecture.
 */
export function DemoPlayer({
  raw,
  wet,
  duration,
  color,
  rawLabel,
  plugin,
  children,
}: {
  raw: PlayerSound;
  wet: PlayerSound;
  duration: number;
  color: string;
  rawLabel: string;
  plugin: string;
  children?: React.ReactNode;
}) {
  const t = useT();
  const [mode, setMode] = useState<Mode>("wet");
  const [status, setStatus] = useState<"idle" | "loading" | "playing" | "error">("idle");
  const group = useId();
  const canvas = useRef<HTMLCanvasElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const engine = useRef<Engine | null>(null);
  const modeRef = useRef<Mode>("wet");
  const position = useRef(0);
  const mix = useRef(1);
  const touched = useRef(false);
  const frame = useRef(0);
  const attempt = useRef(0);

  const draw = useCallback(() => {
    const el = canvas.current;
    const g = el?.getContext("2d");
    if (!el || !g) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (el.width !== Math.round(w * ratio) || el.height !== Math.round(h * ratio)) {
      el.width = Math.round(w * ratio);
      el.height = Math.round(h * ratio);
    }
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w, h);
    const count = Math.max(1, Math.min(raw.peaks.length, Math.floor(w / 5)));
    const before = fit(raw.peaks, count);
    const after = fit(wet.peaks, count);
    const top = Math.max(1, ...before, ...after);
    const step = w / count;
    const progress = position.current / duration;
    const bar = (i: number, peak: number, color: string, alpha: number) => {
      const size = Math.max(2, (peak / top) * h);
      g.globalAlpha = alpha;
      g.fillStyle = color;
      g.fillRect(i * step, (h - size) / 2, 3, size);
    };
    for (let i = 0; i < count; i++) {
      const lit = progress === 0 || i / count <= progress;
      bar(i, after[i], color, (lit ? 1 : 0.45) * (0.28 + 0.72 * mix.current));
      bar(i, before[i], "#fff", (lit ? 1 : 0.5) * (0.95 - 0.35 * mix.current));
    }
    g.globalAlpha = 1;
    if (progress > 0) {
      g.fillStyle = "#fff";
      g.fillRect(Math.min(progress * w, w - 2), 0, 2, h);
    }
  }, [raw, wet, color, duration]);

  const silence = useCallback(() => {
    attempt.current++;
    const e = engine.current;
    if (!e) return;
    for (const s of e.sources) s.stop();
    e.sources = [];
    e.gains = undefined;
  }, []);

  const stop = useCallback(() => {
    silence();
    setStatus("idle");
    releasePlayback(engine);
  }, [silence]);

  const apply = useCallback((next: Mode) => {
    modeRef.current = next;
    setMode(next);
    const e = engine.current;
    if (!e?.gains) return;
    // Fondu très court : pas de clic au moment de la bascule.
    e.gains.raw.gain.setTargetAtTime(next === "raw" ? 1 : 0, e.ctx.currentTime, 0.008);
    e.gains.wet.gain.setTargetAtTime(next === "wet" ? 1 : 0, e.ctx.currentTime, 0.008);
  }, []);

  const animate = useCallback(() => {
    cancelAnimationFrame(frame.current);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = () => {
      const e = engine.current;
      const playing = !!e?.gains;
      if (e && playing) {
        position.current = Math.max(0, e.ctx.currentTime - e.startedAt);
        if (!touched.current && position.current > Math.min(AUTO_SWITCH, duration / 3)) {
          touched.current = true;
          apply("wet");
        }
        if (position.current >= duration) {
          position.current = 0;
          stop();
        }
        if (range.current) range.current.value = String(position.current);
      }
      const target = modeRef.current === "wet" ? 1 : 0;
      mix.current = calm || Math.abs(target - mix.current) < 0.02 ? target : mix.current + (target - mix.current) * 0.2;
      draw();
      if (engine.current?.gains || mix.current !== target) frame.current = requestAnimationFrame(step);
    };
    step();
  }, [apply, draw, duration, stop]);

  async function play() {
    claimPlayback(engine, stop);
    const id = ++attempt.current;
    try {
      // Créé dans le clic : Safari refuse le son sinon.
      const e = (engine.current ??= { ctx: new AudioContext(), sources: [], startedAt: 0 });
      const resumed = e.ctx.resume();
      if (!e.buffers) {
        setStatus("loading");
        const load = async (url: string) => {
          const res = await fetch(url);
          if (!res.ok) throw new Error(String(res.status));
          return e.ctx.decodeAudioData(await res.arrayBuffer());
        };
        const first = load(raw.url);
        const [before, after] = await Promise.all([first, wet.url === raw.url ? first : load(wet.url)]);
        e.buffers = { raw: before, wet: after };
      }
      await resumed;
      // Mis en pause, ou page quittée, pendant le chargement.
      if (id !== attempt.current) return;
      const at = e.ctx.currentTime + 0.03;
      const buffers = e.buffers;
      const track = (m: Mode, offset: number) => {
        const source = e.ctx.createBufferSource();
        const gain = e.ctx.createGain();
        source.buffer = buffers[m];
        gain.gain.value = modeRef.current === m ? 1 : 0;
        source.connect(gain).connect(e.ctx.destination);
        source.start(at, offset + position.current, duration - position.current);
        e.sources.push(source);
        return gain;
      };
      e.gains = { raw: track("raw", raw.offset), wet: track("wet", wet.offset) };
      e.startedAt = at - position.current;
      setStatus("playing");
      animate();
    } catch {
      if (id !== attempt.current) return;
      releasePlayback(engine);
      setStatus("error");
    }
  }

  function toggle() {
    if (status === "playing" || status === "loading") return stop();
    if (!touched.current) apply("raw");
    void play();
  }

  function choose(next: Mode) {
    touched.current = true;
    apply(next);
    animate();
  }

  function seek(value: number) {
    const playing = !!engine.current?.gains;
    if (playing) silence();
    position.current = Math.min(value, duration - 0.1);
    if (playing) void play();
    else draw();
  }

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    return () => observer.disconnect();
  }, [draw]);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      silence();
      releasePlayback(engine);
      void engine.current?.ctx.close();
      engine.current = null;
    },
    [silence],
  );

  const active = status === "playing" || status === "loading";

  const modes: { value: Mode; label: string }[] = [
    { value: "raw", label: rawLabel },
    { value: "wet", label: t(`Avec ${plugin}`, `With ${plugin}`) },
  ];

  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3.5">
      <button
        type="button"
        onClick={toggle}
        aria-label={active ? t("Mettre en pause", "Pause") : t(`Écouter sans puis avec ${plugin}`, `Listen without, then with ${plugin}`)}
        className="flex h-14 w-14 items-center justify-center rounded-full text-black transition-transform hover:scale-105 active:scale-95 motion-reduce:transition-none"
        style={{ backgroundColor: color }}
      >
        {status === "loading" ? <Loader2 size={26} className="animate-spin" /> : status === "playing" ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" className="ml-1" />}
      </button>
      <div className="relative h-21 rounded-lg has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-white">
        <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
        <input
          ref={range}
          type="range"
          min={0}
          max={duration}
          step={0.1}
          defaultValue={0}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label={t("Position dans l'extrait, en secondes", "Position in the clip, in seconds")}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
      <fieldset className="col-span-2 flex rounded-xl bg-surface-2 p-1">
        <legend className="sr-only">{t("Comparer", "Compare")}</legend>
        {modes.map((m) => (
          <label key={m.value} className="relative flex-1 cursor-pointer">
            <input type="radio" name={group} value={m.value} checked={mode === m.value} onChange={() => choose(m.value)} className="peer absolute inset-0 cursor-pointer opacity-0" />
            <span
              className={`flex min-h-12 items-center justify-center rounded-lg px-2 text-center leading-tight font-medium transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white sm:px-4 ${
                mode !== m.value ? "text-foreground/80" : m.value === "wet" ? "text-black" : "bg-primary text-black"
              }`}
              style={mode === "wet" && m.value === "wet" ? { backgroundColor: color } : undefined}
            >
              {m.label}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="col-span-2 text-sm leading-relaxed text-muted empty:hidden">
        {status === "error" && (
          <p role="alert" className="text-foreground">
            {t("L'extrait n'a pas pu se charger. Réessaie.", "The clip could not load. Try again.")}
          </p>
        )}
        {children}
      </div>
    </div>
  );
}
