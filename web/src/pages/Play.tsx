import { Maximize2, RotateCcw, SkipForward, Trophy, Zap } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import type { PairResponse, PairSite, VoteResult } from "../../shared/types";
import { api, ApiError, host, shot } from "../api";
import FullPageModal from "../components/FullPageModal";
import { Burst } from "../components/Glow";
import { useI18n } from "../i18n";

type Side = "left" | "right";
const REVEAL_MS = 1400; // how long names and points stay visible after a vote
const ROUND_SIZE = 10; // pairs per round, then a pause
const RECENT_SITES = 8; // don't show a site again until 8 other sites have been shown
const PREFETCH_MAX_AGE_MS = 20 * 60 * 1000; // vote tickets expire after 30 min

interface Pick {
  site: PairSite;
  delta: number;
}

// errors are stored as a kind (not a message) so they follow the language switch
type ErrorKind = "errSlowDown" | "errExpired" | "errAlready" | "errGeneric";
function errorKind(e: unknown): ErrorKind {
  if (!(e instanceof ApiError)) return "errGeneric";
  if (e.status === 429) return "errSlowDown";
  if (e.status === 409) return "errAlready";
  if (e.status === 400 || e.status === 410) return "errExpired";
  return "errGeneric";
}

function preload(p: PairResponse) {
  for (const s of [p.left, p.right]) new Image().src = shot(s.slug, "hero");
}

export default function Play() {
  const { t } = useI18n();
  const [pair, setPair] = useState<PairResponse | null>(null);
  const [picked, setPicked] = useState<{ side: Side; result: VoteResult } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorKind | null>(null);
  const [zoom, setZoom] = useState<PairSite | null>(null);
  // round bookkeeping
  const [round, setRound] = useState(1);
  const [done, setDone] = useState(0); // pairs answered (voted or skipped) in this round
  const [picks, setPicks] = useState<Pick[]>([]); // sites voted "more AI-looking" this round
  const [totalVotes, setTotalVotes] = useState(0);
  const paused = done >= ROUND_SIZE;
  const next = useRef<{ p: Promise<PairResponse>; at: number } | null>(null);
  const recent = useRef<number[]>([]); // ids of the last sites shown, to avoid quick repeats

  const remember = (p: PairResponse) => {
    recent.current = [...recent.current, p.left.id, p.right.id].slice(-RECENT_SITES);
  };

  // fetch the following pair in the background so the next one shows instantly
  const prefetch = useCallback(() => {
    const p = api.pair(recent.current);
    p.then(preload, () => {});
    next.current = { p, at: Date.now() };
  }, []);

  const advance = useCallback(
    async () => {
      setError(null);
      try {
        const cached = next.current && Date.now() - next.current.at < PREFETCH_MAX_AGE_MS ? next.current.p : null;
        next.current = null;
        const fresh = await (cached ?? api.pair(recent.current));
        remember(fresh);
        setPair(fresh);
        setPicked(null);
        prefetch();
      } catch (e) {
        setError(errorKind(e));
      }
    },
    [prefetch],
  );

  useEffect(() => {
    advance();
  }, [advance]);

  /** One pair answered: move to the next pair, or pause at the end of the round. */
  const finishPair = useCallback(
    () => {
      const nowDone = done + 1;
      setDone(nowDone);
      if (nowDone < ROUND_SIZE) return advance();
      setPicked(null);
      return Promise.resolve();
    },
    [done, advance],
  );

  const vote = useCallback(
    async (side: Side) => {
      if (!pair || picked || busy || paused) return;
      setBusy(true);
      try {
        const result = await api.vote(pair.ticket, pair[side].id);
        setPicked({ side, result });
        setPicks((ps) => [...ps, { site: pair[side], delta: result.winner.delta }]);
        setTotalVotes((n) => n + 1);
        setTimeout(() => finishPair().finally(() => setBusy(false)), REVEAL_MS);
      } catch (e) {
        setBusy(false);
        setError(errorKind(e));
      }
    },
    [pair, picked, busy, paused, finishPair],
  );

  const skip = useCallback(() => {
    if (pair && !busy && !picked && !paused) finishPair();
  }, [busy, picked, paused, pair, finishPair]);

  const nextRound = useCallback(() => {
    setRound((r) => r + 1);
    setDone(0);
    setPicks([]);
    advance();
  }, [advance]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (zoom || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (paused) {
        // a focused button already reacts to Enter by itself
        if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)) nextRound();
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "1") vote("left");
      else if (e.key === "ArrowRight" || e.key === "2") vote("right");
      else if (e.key === "ArrowDown" || e.key.toLowerCase() === "s") skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [vote, skip, zoom, paused, nextRound]);

  if (paused)
    return <RoundSummary round={round} picks={picks} skips={ROUND_SIZE - picks.length} totalVotes={totalVotes} onContinue={nextRound} />;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <RoundProgress round={round} done={done} />
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            {t.play.question[0]}
            <span className="text-gradient">{t.play.question[1]}</span>
            {t.play.question[2]}
          </h1>
          <p className="text-zinc-500 dark:text-zinc-400">{t.play.sub}</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-secondary" onClick={skip} disabled={busy || !!picked || !pair}>
            <SkipForward className="size-4" /> {t.play.skip}
          </button>
          <Link to="/" className="btn-secondary">
            <Trophy className="size-4" /> {t.common.leaderboard}
          </Link>
        </div>
      </div>

      {error && (
        <div className="card flex items-center justify-between gap-4 border-pink-200 bg-pink-50 p-4 dark:border-pink-500/30 dark:bg-pink-500/10">
          <p className="text-pink-700 dark:text-pink-300">😵 {t.play[error]}</p>
          <button className="btn-secondary py-1.5" onClick={() => advance()}>
            {t.play.tryAnother}
          </button>
        </div>
      )}

      {!pair && !error && (
        <div className="grid gap-6 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="card aspect-[16/10] animate-pulse bg-zinc-100 dark:bg-zinc-800" />
          ))}
        </div>
      )}

      {pair && (
        <div className="relative grid gap-6 md:grid-cols-2 md:gap-10">
          {(["left", "right"] as const).map((side) => (
            <Contender
              key={pair[side].id}
              site={pair[side]}
              side={side}
              picked={picked ? (picked.side === side ? "won" : "lost") : null}
              delta={picked ? (picked.side === side ? picked.result.winner.delta : picked.result.loser.delta) : 0}
              disabled={busy || !!picked}
              onPick={() => vote(side)}
              onZoom={() => setZoom(pair[side])}
            />
          ))}
          <div className="pointer-events-none absolute left-1/2 top-[calc(50%-1.5rem)] z-10 hidden -translate-x-1/2 -translate-y-1/2 md:block">
            <span className="flex size-14 items-center justify-center rounded-full bg-linear-to-br from-violet-600 to-pink-500 text-lg font-black text-white shadow-xl shadow-fuchsia-500/40 ring-4 ring-white dark:ring-zinc-950">
              VS
            </span>
          </div>
        </div>
      )}

      <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-zinc-500 dark:text-zinc-400">
        <span className="hidden items-center gap-1.5 md:inline-flex">
          <span className="kbd">&larr;</span> <span className="kbd">&rarr;</span> {t.play.hintPick} · <span className="kbd">S</span>{" "}
          {t.play.hintSkip} ·
        </span>
        {t.play.hintJudge}
      </p>

      {zoom && <FullPageModal slug={zoom.slug} origin={zoom.origin} onClose={() => setZoom(null)} />}
    </div>
  );
}

/** "Round 2 · 3/10" with a segmented gradient progress bar. */
function RoundProgress({ round, done }: { round: number; done: number }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="pill-violet">⚔️ {t.play.round(round)}</span>
      <div className="flex gap-1" role="progressbar" aria-valuemin={0} aria-valuemax={ROUND_SIZE} aria-valuenow={done}>
        {Array.from({ length: ROUND_SIZE }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 w-5 rounded-full transition-colors duration-300 sm:w-7 ${
              i < done
                ? "bg-linear-to-r from-violet-500 to-fuchsia-500"
                : i === done
                  ? "bg-violet-300 dark:bg-violet-500/50"
                  : "bg-zinc-200 dark:bg-zinc-800"
            }`}
          />
        ))}
      </div>
      <span className="text-xs font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
        {Math.min(done + 1, ROUND_SIZE)}/{ROUND_SIZE}
      </span>
    </div>
  );
}

/** The pause between rounds: what you picked, then leaderboard or another round. */
function RoundSummary(props: { round: number; picks: Pick[]; skips: number; totalVotes: number; onContinue: () => void }) {
  const { round, picks, skips, totalVotes, onContinue } = props;
  const { t } = useI18n();
  const navigate = useNavigate();
  const best = picks.length ? picks.reduce((a, b) => (b.delta > a.delta ? b : a)) : null;
  // only worth mentioning when one pick clearly gained more than the others
  const standout = best && best.delta - Math.min(...picks.map((p) => p.delta)) >= 1 ? best : null;

  return (
    <div className="mx-auto max-w-4xl py-6">
      <div className="card gradient-border relative overflow-hidden p-6 text-center shadow-2xl shadow-fuchsia-500/10 sm:p-10">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full bg-fuchsia-400/20 blur-3xl" />
        <p className="text-5xl animate-pop">🎉</p>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
          {t.play.round(round)} <span className="text-gradient">{t.play.complete}</span>
        </h1>
        <p className="mt-2 text-zinc-500 dark:text-zinc-400">
          {t.play.judged(ROUND_SIZE, picks.length, skips)}
          {round > 1 && t.play.session(totalVotes)}
        </p>

        {picks.length > 0 && (
          <div className="mt-8 text-left">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">{t.play.picksTitle}</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {picks.map((p, i) => (
                <li key={`${p.site.id}-${i}`}>
                  <Link to={`/site/${p.site.slug}`} className="group card card-hover block overflow-hidden">
                    <img
                      src={shot(p.site.slug, "thumb")}
                      alt=""
                      className="aspect-[16/10] w-full object-cover object-top"
                    />
                    <span className="block space-y-0.5 px-2 py-1.5">
                      <span className="block truncate text-xs font-semibold group-hover:text-violet-600 dark:group-hover:text-violet-400">
                        {host(p.site.origin)}
                      </span>
                      <span className="block text-[11px] text-emerald-600 dark:text-emerald-400">
                        ▲ +{p.delta.toLocaleString(t.locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 })} {t.common.pts}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {standout && (
              <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
                {t.play.boostPre} <b className="text-zinc-900 dark:text-zinc-100">{host(standout.site.origin)}</b>{" "}
                {t.play.boostPost(standout.delta.toLocaleString(t.locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }))}
              </p>
            )}
          </div>
        )}

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button className="btn-primary px-7 py-3 text-base" onClick={onContinue} autoFocus>
            <Zap className="size-4 fill-current" /> {t.play.another}
          </button>
          <button className="btn-secondary px-6 py-3 text-base" onClick={() => navigate("/")}>
            <Trophy className="size-4" /> {t.play.seeLeaderboard}
          </button>
        </div>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-zinc-400">
          <RotateCcw className="size-3" /> {t.play.enterPre} <span className="kbd">Enter</span> {t.play.enterPost}
        </p>
      </div>
    </div>
  );
}

function Contender(props: {
  site: PairSite;
  side: Side;
  picked: "won" | "lost" | null;
  delta: number;
  disabled: boolean;
  onPick: () => void;
  onZoom: () => void;
}) {
  const { site, side, picked, delta, disabled, onPick, onZoom } = props;
  const { t } = useI18n();
  const label = side === "left" ? "A" : "B";
  return (
    <div className={`space-y-3 transition duration-300 ${picked === "lost" ? "scale-[0.98] opacity-40 grayscale" : ""}`}>
      <button
        className={`contender group relative block w-full overflow-hidden rounded-2xl border bg-white text-left shadow-sm transition duration-200 dark:bg-zinc-900 ${
          picked === "won"
            ? "border-fuchsia-500 shadow-2xl shadow-fuchsia-500/30 ring-4 ring-fuchsia-500/20"
            : "border-zinc-200 enabled:hover:-translate-y-1 enabled:hover:border-violet-400 enabled:hover:shadow-xl enabled:hover:shadow-violet-500/20 dark:border-zinc-800"
        }`}
        onClick={onPick}
        disabled={disabled}
        aria-label={t.play.pickAria(label)}
      >
        <img
          src={shot(site.slug, "hero")}
          alt={t.play.shotAlt(label)}
          className="block aspect-[16/10] w-full object-cover object-top"
        />
        {!picked && (
          <span className="absolute inset-x-0 bottom-0 flex justify-center bg-linear-to-t from-zinc-950/60 to-transparent pb-4 pt-12 opacity-0 transition group-hover:opacity-100">
            <span className="rounded-full bg-white/90 px-4 py-1.5 text-sm font-semibold text-zinc-900 shadow-lg backdrop-blur">
              {t.play.hover}
            </span>
          </span>
        )}
        {picked === "won" && (
          <>
            <Burst />
            <span className="absolute inset-0 grid place-items-center bg-fuchsia-500/10">
              <span className="animate-pop rounded-2xl bg-linear-to-r from-violet-600 via-fuchsia-600 to-pink-500 px-5 py-2.5 text-xl font-extrabold text-white shadow-2xl shadow-fuchsia-500/50 sm:text-2xl">
                {t.play.peak}
              </span>
            </span>
          </>
        )}
      </button>

      <div className="flex min-h-10 items-center justify-between gap-3">
        {picked ? (
          <p className="flex min-w-0 items-center gap-2">
            <span className="truncate font-semibold">{host(site.origin)}</span>
            <span className={delta > 0 ? "pill-emerald" : "pill-zinc"}>
              {delta > 0 ? "▲ +" : "▼ "}
              {Math.abs(delta).toLocaleString(t.locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 })} {t.common.pts}
            </span>
          </p>
        ) : (
          <button className="btn-secondary py-1.5 text-sm" onClick={onPick} disabled={disabled}>
            <span className="flex size-5 items-center justify-center rounded-md bg-violet-100 text-xs font-bold text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
              {label}
            </span>
            {t.play.thisOne}
          </button>
        )}
        <button
          className="inline-flex shrink-0 items-center gap-1.5 text-sm text-zinc-500 transition hover:text-violet-600 dark:text-zinc-400 dark:hover:text-violet-400"
          onClick={onZoom}
        >
          <Maximize2 className="size-3.5" /> {t.play.fullPage}
        </button>
      </div>
    </div>
  );
}
