import { Zap } from "lucide-react";
import { Link } from "react-router";
import { HeroGlow } from "../components/Glow";
import { rich, useI18n } from "../i18n";

export default function About() {
  const { t } = useI18n();
  const a = t.about;
  return (
    <div className="space-y-14">
      <section className="relative isolate -mx-4 -mt-8 px-4 pt-16 pb-4 text-center">
        <HeroGlow />
        <span className="pill-violet mb-5">{a.badge}</span>
        <h1 className="mx-auto max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">
          {a.title[0]}
          <span className="text-gradient">{a.title[1]}</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-zinc-600 dark:text-zinc-400">{a.sub}</p>
      </section>

      <div className="mx-auto grid max-w-4xl gap-4 sm:grid-cols-3">
        {a.features.map((f) => (
          <div key={f.title} className="card card-hover p-5">
            <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-linear-to-br from-violet-100 to-fuchsia-100 text-xl dark:from-violet-500/20 dark:to-fuchsia-500/20">
              {f.emoji}
            </div>
            <p className="font-semibold">{f.title}</p>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{f.text}</p>
          </div>
        ))}
      </div>

      <div className="mx-auto max-w-3xl space-y-4">
        {a.blocks.map((b) => (
          <section key={b.title} className="card p-6">
            <h2 className="mb-2 flex items-center gap-2 text-lg font-bold">
              <span className="text-xl">{b.emoji}</span> {b.title}
            </h2>
            <p className="leading-relaxed text-zinc-600 dark:text-zinc-300">{rich(b.text)}</p>
          </section>
        ))}
      </div>

      <div className="card gradient-border mx-auto flex max-w-3xl flex-col items-center gap-4 p-8 text-center">
        <p className="text-2xl font-bold">{a.cta}</p>
        <Link to="/play" className="btn-primary px-7 py-3">
          <Zap className="size-4 fill-current" /> {t.home.start}
        </Link>
      </div>
    </div>
  );
}
