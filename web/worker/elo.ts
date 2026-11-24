// Elo rating, the system used in chess.
// Every site starts at 1500. When A is picked over B, A gains points and B
// loses the same amount. Beating a higher-rated site gives more points than
// beating a lower-rated one, so a site only climbs by beating strong rivals.

export const K = 32; // max points exchanged in one vote

/** Probability that A is picked over B, given current ratings. */
export function expected(ratingA: number, ratingB: number): number {
  return 1 / (1 + 10 ** ((ratingB - ratingA) / 400));
}

/** Points the winner gains (and the loser loses). */
export function eloDelta(winnerRating: number, loserRating: number): number {
  return K * (1 - expected(winnerRating, loserRating));
}
