import type { ReactNode } from "react";
import { ArrowRight, Cookie, Heart, Search, Sparkles, TrendingUp, Users, X, Zap } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import type { SiteSummary } from "../../shared/types";
import { api, host, shot, useLoad, winRate } from "../api";
import { HeroGlow } from "../components/Glow";
import { fmt, useI18n } from "../i18n";

const MEDALS = ["🥇", "🥈", "🥉"];

export default function Home() {
  const { t } = useI18n();
  const { data, error, loading } = useLoad(api.ranking, []);
  const [params] = useSearchParams();
  const q = (params.get("q") ?? "").trim().toLowerCase();

  return (
    <div className="space-y-16">
      {!q && <Hero contenders={data?.sites.length} votes={data?.totalVotes} />}

      {loading && <Skeleton />}
      {error && <p className="card p-4 text-pink-600 dark:text-pink-400">😵 {t.home.loadError}</p>}
      {data &&
        (q ? (
          <SearchResults sites={data.sites} q={q} />
        ) : (
          <Leaderboard sites={data.sites} totalVotes={data.totalVotes} />
        ))}
    </div>
  );
}

function Hero({ contenders, votes }: { contenders?: number; votes?: number }) {
  const { t } = useI18n();
  const [t1, tHi, t2] = t.home.title;
  const [s1, sQuote, s2] = t.home.subtitle;
  return (
    <section className="relative isolate -mx-4 -mt-8 px-4 pt-16 pb-6 text-center sm:pt-24">
      <HeroGlow />
      <Link
        to="/about"
        className="gradient-border group mx-auto mb-6 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm shadow-sm"
      >
        <span className="rounded-full bg-linear-to-r from-violet-600 to-fuchsia-500 px-2 py-0.5 text-xs font-semibold text-white">
          {t.home.badgeNew}
        </span>
        <span className="text-zinc-600 dark:text-zinc-300">{t.home.badgeText}</span>
        <ArrowRight className="size-3.5 text-zinc-400 transition group-hover:translate-x-0.5" />
      </Link>

      <h1 className="mx-auto max-w-4xl text-4xl font-extrabold tracking-tight sm:text-6xl lg:text-7xl">
        {t1}
        <span className="text-gradient-animated">{tHi}</span>
        {t2}
        {" "}
        <span className="inline-block">🫠</span>
      </h1>
      <p className="mx-auto mt-6 max-w-2xl text-lg text-zinc-600 dark:text-zinc-400">
        {s1}
        <i>{sQuote}</i>
        {s2}
      </p>

      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link to="/play" className="btn-primary px-7 py-3 text-base">
          <Zap className="size-4 fill-current" /> {t.home.start}
        </Link>
        <a href="#leaderboard" className="btn-secondary px-6 py-3 text-base">
          <TrendingUp className="size-4" /> {t.home.viewLeaderboard}
        </a>
      </div>

      <div className="mx-auto mt-12 grid max-w-2xl grid-cols-3 gap-3">
        <Stat icon={<Users className="size-4" />} value={contenders ?? "…"} label={t.home.statContenders} />
        <Stat icon={<Heart className="size-4" />} value={votes === undefined ? "…" : fmt(votes, t)} label={t.home.statVotes} />
        <Stat icon={<Cookie className="size-4" />} value={0} label={t.home.statCookies} />
      </div>
    </section>
  );
}

function Stat({ icon, value, label }: { icon: ReactNode; value: ReactNode; label: string }) {
  return (
    <div className="card bg-white/70 px-3 py-4 backdrop-blur dark:bg-zinc-900/50">
      <div className="mx-auto mb-1 flex size-8 items-center justify-center rounded-lg bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
        {icon}
      </div>
      <div className="text-2xl font-bold tabular-nums">{value}</div>
      <div className="text-xs text-zinc-500 dark:text-zinc-400">{label}</div>
    </div>
  );
}

function SectionTitle({ emoji, title, sub }: { emoji: string; title: string; sub?: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
      <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
        <span>{emoji}</span> {title}
      </h2>
      {sub && <p className="text-sm text-zinc-500 dark:text-zinc-400">{sub}</p>}
    </div>
  );
}

function Leaderboard({ sites, totalVotes }: { sites: SiteSummary[]; totalVotes: number }) {
  const { t } = useI18n();
  if (totalVotes === 0) {
    return (
      <section id="leaderboard" className="scroll-mt-20 space-y-6">
        <div className="card gradient-border flex flex-col items-center gap-3 p-8 text-center">
          <span className="text-4xl">🤖</span>
          <p className="text-xl font-bold">{t.home.noVotesTitle}</p>
          <p className="max-w-md text-zinc-500 dark:text-zinc-400">{t.home.noVotesText(sites.length)}</p>
          <Link to="/play" className="btn-primary mt-2">
            <Sparkles className="size-4" /> {t.home.castFirst}
          </Link>
        </div>
        <SectionTitle emoji="🧪" title={t.home.contendersTitle} sub={t.home.contendersSub(sites.length)} />
        <CompactGrid sites={sites} />
      </section>
    );
  }
  return (
    <section id="leaderboard" className="scroll-mt-20 space-y-14">
      <div>
        <SectionTitle emoji="🔥" title={t.home.hallTitle} sub={t.home.hallSub} />
        <div className="grid gap-5 md:grid-cols-3">
          {sites.slice(0, 3).map((s, i) => (
            <PodiumCard key={s.id} site={s} rank={i + 1} />
          ))}
        </div>
      </div>
      <div>
        <SectionTitle emoji="📈" title={t.home.trendingTitle} sub={t.home.trendingSub} />
        <RankList sites={sites.slice(3)} startRank={4} />
      </div>
    </section>
  );
}

function PodiumCard({ site, rank }: { site: SiteSummary; rank: number }) {
  const { t } = useI18n();
  return (
    <Link
      to={`/site/${site.slug}`}
      className={`group card card-hover overflow-hidden ${rank === 1 ? "gradient-border shadow-xl shadow-fuchsia-500/15" : ""}`}
    >
      <div className="relative overflow-hidden">
        <img
          src={shot(site.slug, "thumb")}
          alt=""
          loading="lazy"
          className="aspect-[16/10] w-full object-cover object-top transition duration-500 group-hover:scale-105"
        />
        <span className="absolute left-3 top-3 text-4xl drop-shadow-md">{MEDALS[rank - 1]}</span>
        {rank === 1 && (
          <span className="absolute right-3 top-3 rounded-full bg-linear-to-r from-violet-600 to-fuchsia-500 px-2.5 py-1 text-xs font-bold text-white shadow-lg">
            {t.home.peakSlop}
          </span>
        )}
      </div>
      <div className="space-y-2 p-4">
        <p className="truncate font-semibold group-hover:text-violet-600 dark:group-hover:text-violet-400">
          {host(site.origin)}
        </p>
        <p className="truncate text-sm text-zinc-500 dark:text-zinc-400">{site.name}</p>
        <Meta site={site} />
      </div>
    </Link>
  );
}

function Meta({ site }: { site: SiteSummary }) {
  const { t } = useI18n();
  const wr = winRate(site.wins, site.losses);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
      <span className="inline-flex items-center gap-1">
        <Zap className="size-3.5 text-violet-500" />
        <b className="font-semibold text-zinc-700 dark:text-zinc-200">{Math.round(site.rating)}</b> {t.common.pts}
      </span>
      <span className="inline-flex items-center gap-1">
        <Heart className="size-3.5 text-pink-500" />
        {t.home.picks(site.wins)}
      </span>
      {wr !== null && <span>· {t.home.slopRate(wr)}</span>}
    </div>
  );
}

function RankRow({ site, rank, showName }: { site: SiteSummary; rank: number; showName?: boolean }) {
  return (
    <Link to={`/site/${site.slug}`} className="group card card-hover flex items-center gap-3 p-2.5 pr-4">
      <span className="w-8 shrink-0 text-center text-sm font-bold text-zinc-400 tabular-nums">{rank}</span>
      <img
        src={shot(site.slug, "thumb")}
        alt=""
        loading="lazy"
        className="aspect-[16/10] w-20 shrink-0 rounded-lg object-cover object-top ring-1 ring-zinc-200 dark:ring-zinc-700"
      />
      <span className="min-w-0 flex-1 space-y-1">
        <span className="block truncate font-semibold group-hover:text-violet-600 dark:group-hover:text-violet-400">
          {host(site.origin)}
        </span>
        {showName ? (
          <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">{site.name}</span>
        ) : (
          <Meta site={site} />
        )}
      </span>
    </Link>
  );
}

function RankList({ sites, startRank }: { sites: SiteSummary[]; startRank: number }) {
  return (
    <ol className="grid gap-3 md:grid-cols-2">
      {sites.map((s, i) => (
        <li key={s.id}>
          <RankRow site={s} rank={startRank + i} />
        </li>
      ))}
    </ol>
  );
}

function CompactGrid({ sites }: { sites: SiteSummary[] }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {sites.map((s) => (
        <Link key={s.id} to={`/site/${s.slug}`} className="group card card-hover overflow-hidden">
          <img
            src={shot(s.slug, "thumb")}
            alt=""
            loading="lazy"
            className="aspect-[16/10] w-full object-cover object-top transition duration-500 group-hover:scale-105"
          />
          <p className="truncate border-t border-zinc-100 px-3 py-2 text-sm font-medium dark:border-zinc-800">
            {host(s.origin)}
          </p>
        </Link>
      ))}
    </div>
  );
}

function SearchResults({ sites, q }: { sites: SiteSummary[]; q: string }) {
  const { t } = useI18n();
  const hits = sites
    .map((s, i) => ({ s, rank: i + 1 }))
    .filter(({ s }) => host(s.origin).toLowerCase().includes(q) || s.name.toLowerCase().includes(q));
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Search className="size-5 text-violet-500" />
          {t.home.results(hits.length)} <span className="text-gradient">"{q}"</span>
        </h1>
        <Link to="/" className="btn-secondary py-1.5 text-sm">
          <X className="size-4" /> {t.home.clearSearch}
        </Link>
      </div>
      {hits.length === 0 ? (
        <div className="card p-10 text-center text-zinc-500 dark:text-zinc-400">
          <p className="text-3xl">🔍</p>
          <p className="mt-2">{t.home.noResults}</p>
        </div>
      ) : (
        <ol className="grid gap-3 md:grid-cols-2">
          {hits.map(({ s, rank }) => (
            <li key={s.id}>
              <RankRow site={s} rank={rank} showName />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Skeleton() {
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="card overflow-hidden">
          <div className="aspect-[16/10] animate-pulse bg-zinc-100 dark:bg-zinc-800" />
          <div className="space-y-2 p-4">
            <div className="h-4 w-2/3 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
          </div>
        </div>
      ))}
    </div>
  );
}
