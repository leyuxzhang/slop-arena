// Data shapes shared by the API (worker/) and the website (src/).

export interface SiteSummary {
  id: number;
  slug: string;
  name: string;
  origin: string;
  rating: number;
  wins: number;
  losses: number;
}

export interface RankingResponse {
  sites: SiteSummary[];
  totalVotes: number;
}

export interface Matchup {
  slug: string;
  name: string;
  origin: string;
  count: number;
}

export interface SiteDetail extends SiteSummary {
  url: string;
  country: string | null;
  aiScore: number | null;
  tags: string[];
  capturedAt: string | null;
  rank: number;
  totalSites: number;
  beatMost: Matchup[];   // sites it was judged "more AI-looking" than
  lostMost: Matchup[];   // sites judged more AI-looking than it
}

export interface PairSite {
  id: number;
  slug: string;
  name: string;
  origin: string;
}

export interface PairResponse {
  ticket: string; // signed proof that the server showed this pair to this player
  left: PairSite;
  right: PairSite;
}

export interface VoteResult {
  winner: { id: number; rating: number; delta: number };
  loser: { id: number; rating: number; delta: number };
}

export const REPORT_REASONS = ["owner", "broken", "offensive", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
