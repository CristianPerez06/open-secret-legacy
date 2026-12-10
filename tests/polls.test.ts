import { expect, test } from "vitest"
import { orderPolls, type PollRow } from "@/lib/polls"

const poll = (id: string, kind: PollRow["kind"], created_at: string, day: string | null = null): PollRow =>
  ({ id, kind, question: id, options: [], day, created_at })

test("today's mood first, other days dropped, the rest newest first", () => {
  const polls = [
    poll("old-petition", "petition", "2026-12-01T10:00:00Z"),
    poll("yesterday", "mood", "2026-12-09T10:00:00Z", "2026-12-09"),
    poll("new-poll", "poll", "2026-12-10T12:00:00Z"),
    poll("today", "mood", "2026-12-10T09:00:00Z", "2026-12-10"),
  ]
  expect(orderPolls(polls, "2026-12-10").map((p) => p.id)).toEqual(["today", "new-poll", "old-petition"])
})
