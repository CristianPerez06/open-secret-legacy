/** Votes per option and the total. A message that is not a whole number from 1 to optionCount is ignored. */
export function tally(messages: number[], optionCount: number): { counts: number[]; total: number } {
  const counts = Array.from({ length: optionCount }, () => 0)
  for (const m of messages) {
    if (Number.isInteger(m) && m >= 1 && m <= optionCount) counts[m - 1]++
  }
  return { counts, total: counts.reduce((a, b) => a + b, 0) }
}

/** The mean option number, or null with no votes. */
export function average(counts: number[]): number | null {
  const total = counts.reduce((a, b) => a + b, 0)
  if (total === 0) return null
  return counts.reduce((sum, c, i) => sum + c * (i + 1), 0) / total
}

export const formatAverage = (value: number) => value.toFixed(1)

export const petitionProgress = (signed: number, members: number) => `${signed} of ${members} members signed`

/** Fetch the votes every this many ms, or null to rely on Realtime. Set to 3000 if Realtime fails on the day. */
export const RESULTS_POLL_MS: number | null = null
