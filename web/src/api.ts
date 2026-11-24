// Small helpers to talk to our API (worker/index.ts).
import { useEffect, useState } from "react";
import type { PairResponse, RankingResponse, ReportReason, SiteDetail, VoteResult } from "../shared/types";

const SESSION_KEY = "slop-arena-session";
let memorySession: string | null = null;

/** Random anonymous id for this browser, used only to rate-limit and to bind
 *  vote tickets. Stored in localStorage (not a cookie), never linked to a person. */
export function sessionId(): string {
  try {
    let s = localStorage.getItem(SESSION_KEY);
    if (!s) {
      s = crypto.randomUUID();
      localStorage.setItem(SESSION_KEY, s);
    }
    return s;
  } catch {
    return (memorySession ??= crypto.randomUUID());
  }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", "X-Session": sessionId(), ...init.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.error ?? `HTTP ${res.status}`);
  return body as T;
}

export const api = {
  ranking: () => call<RankingResponse>("/ranking"),
  site: (slug: string) => call<SiteDetail>(`/sites/${encodeURIComponent(slug)}`),
  pair: (exclude: number[] = []) => call<PairResponse>(`/pair?exclude=${exclude.join(",")}`),
  vote: (ticket: string, winner: number) =>
    call<VoteResult>("/vote", { method: "POST", body: JSON.stringify({ ticket, winner }) }),
  report: (slug: string, reason: ReportReason, note: string) =>
    call<{ ok: true }>("/reports", { method: "POST", body: JSON.stringify({ slug, reason, note }) }),
};

export const shot = (slug: string, kind: "thumb" | "hero" | "full") => `/shots/${slug}/${kind}.webp`;

/** "https://www.example.fr" -> "example.fr" */
export const host = (origin: string) => origin.replace(/^https?:\/\/(www\.)?/, "");

export const winRate = (wins: number, losses: number) =>
  wins + losses ? Math.round((100 * wins) / (wins + losses)) : null;

/** Tiny data-loading hook: { data, error, loading } for an async call. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  useEffect(() => {
    let alive = true;
    setState({ loading: true });
    fn().then(
      (data) => alive && setState({ data, loading: false }),
      (e) => alive && setState({ error: String(e?.message ?? e), loading: false }),
    );
    return () => {
      alive = false;
    };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}
