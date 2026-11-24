// How the next pair is chosen ("active sampling").
// Showing two random sites every time wastes votes: a clear winner vs a
// clear loser teaches us little. So:
//   1. the first site is drawn among the sites with the fewest votes so far,
//      so every site gets enough matches;
//   2. the opponent is, 70% of the time, one of the sites with the closest
//      rating (those votes are the most informative), and 30% of the time a
//      fully random site (so a site can escape a wrong early rating).

export interface Candidate {
  id: number;
  rating: number;
  matches: number;
}

const CLOSE_SHARE = 0.7;
const CLOSE_POOL = 8;

const pick = <T>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];

export function choosePair(all: Candidate[], exclude: Set<number>): [Candidate, Candidate] | null {
  if (all.length < 2) return null;
  // avoid the sites from the previous pair, unless there are too few sites
  const pool = all.length - exclude.size >= 4 ? all.filter((c) => !exclude.has(c.id)) : all;

  const byMatches = [...pool].sort((x, y) => x.matches - y.matches);
  const first = pick(byMatches.slice(0, Math.max(2, Math.ceil(byMatches.length / 3))));

  const others = pool.filter((c) => c.id !== first.id);
  let second: Candidate;
  if (Math.random() < CLOSE_SHARE) {
    const closest = [...others].sort(
      (x, y) => Math.abs(x.rating - first.rating) - Math.abs(y.rating - first.rating),
    );
    second = pick(closest.slice(0, CLOSE_POOL));
  } else {
    second = pick(others);
  }
  // random left/right placement so position doesn't bias the result
  return Math.random() < 0.5 ? [first, second] : [second, first];
}
