export function squadQuorum(eligible: number, affirmative: number, totalVotes: number) {
  return [eligible, affirmative, totalVotes].every((value) => Number.isSafeInteger(value) && value >= 0)
    && eligible >= 12 && totalVotes >= 12 && totalVotes <= eligible && affirmative <= totalVotes
    && affirmative >= Math.ceil(2 * totalVotes / 3);
}
