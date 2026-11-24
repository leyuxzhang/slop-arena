import { ArrowLeft, ChevronRight, ExternalLink, Flag, Heart, Shield, Trophy, Zap } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import type { Matchup, ReportReason, SiteDetail } from "../../shared/types";
import { api, host, shot, useLoad, winRate } from "../api";
import BrowserFrame from "../components/BrowserFrame";
import { useI18n } from "../i18n";

export default function SitePage() {
  const { t } = useI18n();
  const { slug = "" } = useParams();
  const { data, error, loading } = useLoad(() => api.site(slug), [slug]);

  if (loading)
    return (
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="card h-[70vh] animate-pulse bg-zinc-100 dark:bg-zinc-800" />
        <div className="card h-80 animate-pulse bg-zinc-100 dark:bg-zinc-800" />
      </div>
    );
  if (error || !data)
    return (
      <div className="card mx-auto max-w-md space-y-4 p-10 text-center">
        <p className="text-4xl">🕵️</p>
        <p className="text-xl font-bold">{t.site.notFoundTitle}</p>
        <p className="text-zinc-500 dark:text-zinc-400">{t.site.notFoundText}</p>
        <Link to="/" className="btn-secondary">
          <ArrowLeft className="size-4" /> {t.common.backToLeaderboard}
        </Link>
      </div>
    );
  return <Detail site={data} />;
}

function Detail({ site }: { site: SiteDetail }) {
  const { t } = useI18n();
  const wr = winRate(site.wins, site.losses);
  const captured = site.capturedAt
    ? new Date(site.capturedAt).toLocaleDateString(t.locale, { dateStyle: "long" })
    : null;
  const medal = ["🥇", "🥈", "🥉"][site.rank - 1];

  return (
    <div className="space-y-8">
      <nav className="flex items-center gap-1 text-sm text-zinc-500 dark:text-zinc-400">
        <Link to="/" className="hover:text-violet-600 dark:hover:text-violet-400">
          {t.common.leaderboard}
        </Link>
        <ChevronRight className="size-4" />
        <span className="truncate text-zinc-900 dark:text-zinc-100">{host(site.origin)}</span>
      </nav>

      <header className="flex flex-wrap items-start gap-4">
        <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-violet-500 via-fuchsia-500 to-orange-400 text-2xl font-black text-white shadow-lg shadow-fuchsia-500/30">
          {medal ?? `#${site.rank}`}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <h1 className="break-all text-3xl font-extrabold tracking-tight">{host(site.origin)}</h1>
          <p className="text-zinc-500 dark:text-zinc-400">{site.name}</p>
          <div className="flex flex-wrap gap-1.5">
            <span className="pill-violet">
              <Trophy className="size-3" /> {t.site.rankPill(site.rank, site.totalSites)}
            </span>
            {site.rank <= 10 && <span className="pill-amber">{t.site.top10}</span>}
            {site.country && <span className="pill-zinc">🌍 {site.country.toUpperCase()}</span>}
            {site.aiScore !== null && <span className="pill-pink">{t.site.detector(site.aiScore)}</span>}
            {site.tags.map((t) => (
              <span key={t} className="pill-emerald">
                #{t}
              </span>
            ))}
          </div>
        </div>
        <a href={site.url} target="_blank" rel="noopener noreferrer nofollow" className="btn-primary">
          {t.site.visit} <ExternalLink className="size-4" />
        </a>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-3">
          <BrowserFrame address={site.url}>
            <div className="max-h-[78vh] overflow-y-auto">
              <img src={shot(site.slug, "full")} alt={t.site.screenshotAlt(host(site.origin))} className="block w-full" />
            </div>
          </BrowserFrame>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {t.site.captured(captured)}
            {t.site.capturedRest}
          </p>
        </div>

        <aside className="space-y-5">
          <div className="card space-y-5 p-5">
            <div className="grid grid-cols-2 gap-3">
              <StatTile icon={<Zap className="size-4" />} label={t.site.rating} value={Math.round(site.rating)} />
              <StatTile icon={<Trophy className="size-4" />} label={t.site.rank} value={`#${site.rank}`} />
              <StatTile icon={<Heart className="size-4" />} label={t.site.picked} value={site.wins} />
              <StatTile icon={<Shield className="size-4" />} label={t.site.spared} value={site.losses} />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="font-medium">{t.site.meter}</span>
                <span className="font-semibold tabular-nums">{wr === null ? t.site.noVotes : `${wr}${t.locale === "fr-FR" ? " " : ""}%`}</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full bg-linear-to-r from-violet-500 via-fuchsia-500 to-orange-400 transition-all duration-700"
                  style={{ width: `${wr ?? 0}%` }}
                />
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t.site.meterHelp}</p>
            </div>
          </div>

          <Matchups emoji="⚔️" title={t.site.beat} items={site.beatMost} />
          <Matchups emoji="🛡️" title={t.site.lost} items={site.lostMost} />
          <ReportForm slug={site.slug} />
        </aside>
      </div>
    </div>
  );
}

function StatTile({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-800/40">
      <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
        <span className="text-violet-500">{icon}</span>
        {label}
      </div>
      <div className="mt-1 text-xl font-bold tabular-nums">{value}</div>
    </div>
  );
}

function Matchups({ emoji, title, items }: { emoji: string; title: string; items: Matchup[] }) {
  const { t } = useI18n();
  return (
    <div className="card p-5">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <span>{emoji}</span> {title}
      </h2>
      {items.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">{t.site.nobody}</p>
      ) : (
        <ul className="space-y-1">
          {items.map((m) => (
            <li key={m.slug}>
              <Link
                to={`/site/${m.slug}`}
                className="-mx-2 flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition hover:bg-zinc-50 dark:hover:bg-zinc-800"
              >
                <img src={shot(m.slug, "thumb")} alt="" className="aspect-[16/10] w-10 rounded object-cover object-top ring-1 ring-zinc-200 dark:ring-zinc-700" />
                <span className="truncate">{host(m.origin)}</span>
                <span className="ml-auto text-xs text-zinc-400 tabular-nums">{m.count}×</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const REASONS: ReportReason[] = ["owner", "broken", "offensive", "other"];

function ReportForm({ slug }: { slug: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("owner");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setStatus("sending");
    try {
      await api.report(slug, reason, note);
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  }

  if (!open)
    return (
      <button
        className="inline-flex items-center gap-1.5 text-sm text-zinc-500 transition hover:text-pink-600 dark:text-zinc-400 dark:hover:text-pink-400"
        onClick={() => setOpen(true)}
      >
        <Flag className="size-3.5" /> {t.site.reportOpen}
      </button>
    );
  if (status === "sent")
    return (
      <div className="card p-5 text-sm">
        <p className="font-semibold">{t.site.reportSentTitle}</p>
        <p className="mt-1 text-zinc-500 dark:text-zinc-400">{t.site.reportSentText}</p>
      </div>
    );

  return (
    <form onSubmit={submit} className="card space-y-3 p-5 text-sm">
      <p className="flex items-center gap-2 font-semibold">
        <Flag className="size-4 text-pink-500" /> {t.site.reportOpen}
      </p>
      {REASONS.map((r) => (
        <label
          key={r}
          className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 transition ${
            reason === r
              ? "border-violet-400 bg-violet-50 dark:border-violet-500/50 dark:bg-violet-500/10"
              : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800"
          }`}
        >
          <input
            type="radio"
            name="reason"
            value={r}
            checked={reason === r}
            onChange={() => setReason(r)}
            className="accent-violet-600"
          />
          {t.site.reasons[r]}
        </label>
      ))}
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={1000}
        rows={3}
        placeholder={t.site.notePlaceholder}
        className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10 dark:border-zinc-800 dark:bg-zinc-900"
      />
      <div className="flex items-center gap-3">
        <button className="btn-primary py-2 text-sm" disabled={status === "sending"}>
          {status === "sending" ? t.site.sending : t.site.send}
        </button>
        <button type="button" className="text-zinc-500 hover:text-zinc-900 dark:hover:text-white" onClick={() => setOpen(false)}>
          {t.site.cancel}
        </button>
      </div>
      {status === "error" && <p className="text-pink-600 dark:text-pink-400">{t.site.reportError}</p>}
    </form>
  );
}
