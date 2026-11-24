import type { CSSProperties } from "react";

/** Blurry colour blobs + dotted grid behind a hero section. Peak 2024 landing page. */
export function HeroGlow() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden>
      <div className="bg-dots absolute inset-0" />
      <div className="absolute -top-24 left-1/2 h-80 w-[36rem] -translate-x-1/2 rounded-full bg-violet-400/30 blur-3xl animate-float dark:bg-violet-600/25" />
      <div className="absolute top-10 left-[15%] h-56 w-56 rounded-full bg-fuchsia-400/25 blur-3xl animate-float [animation-delay:-2s] dark:bg-fuchsia-600/20" />
      <div className="absolute top-16 right-[12%] h-56 w-56 rounded-full bg-orange-300/30 blur-3xl animate-float [animation-delay:-4s] dark:bg-orange-500/15" />
    </div>
  );
}

const BITS = ["✨", "🫠", "💜", "🔥", "✨", "🤖", "💅", "✨", "🫠", "⚡", "💜", "🚀"];

/** Emoji confetti burst, shown when a vote lands. */
export function Burst() {
  return (
    <span className="pointer-events-none absolute inset-0 z-10" aria-hidden>
      {BITS.map((b, i) => {
        const angle = (i / BITS.length) * Math.PI * 2;
        const dist = 110 + (i % 3) * 40;
        const style = {
          "--dx": `${Math.cos(angle) * dist}px`,
          "--dy": `${Math.sin(angle) * dist}px`,
          "--rot": `${(i % 2 ? 1 : -1) * 40}deg`,
          animationDelay: `${(i % 4) * 30}ms`,
        } as CSSProperties;
        return (
          <span key={i} className="absolute left-1/2 top-1/2 text-2xl animate-burst" style={style}>
            {b}
          </span>
        );
      })}
    </span>
  );
}
