export type PollRow = {
  id: string
  kind: "mood" | "petition" | "poll"
  question: string
  options: string[]
  day: string | null
  created_at: string
}

/** Today's mood check first, other days' mood checks dropped, the rest newest first. */
export function orderPolls(polls: PollRow[], today: string): PollRow[] {
  const mood = polls.filter((p) => p.kind === "mood" && p.day === today)
  const rest = polls
    .filter((p) => p.kind !== "mood")
    .sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0))
  return [...mood, ...rest]
}
